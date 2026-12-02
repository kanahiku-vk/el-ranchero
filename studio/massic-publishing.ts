import { useState } from 'react';
import { type DocumentActionComponent, useClient, defineField, defineType } from 'sanity';

const routeFields = [
  'path',
  'documentId',
  'documentType',
  'kind',
  'destinationPath',
  'operationId',
  'baseRevision',
] as const;

export const massicPublishingRoute = defineType({
  name: 'massicPublishingRoute',
  title: 'Massic publishing route',
  type: 'document',
  readOnly: true,
  fields: routeFields.map((name) => defineField({ name, type: 'string' })),
});

export const publicationSourceFields = [
  defineField({ name: 'publicationId', type: 'string' }),
  defineField({ name: 'publicationPath', type: 'string' }),
];

type Source = { publicationId?: string; publicationPath?: string };

async function routeId(path: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(path));
  const hash = Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `massic-publishing-route-${hash}`;
}

function guardedPublish(Publish: DocumentActionComponent): DocumentActionComponent {
  const MassicPublish: DocumentActionComponent = function MassicPublish(props) {
    const original = Publish(props);
    const client = useClient({ apiVersion: '2025-02-19' }).withConfig({ useCdn: false, perspective: 'raw' });
    const [pending, setPending] = useState(false);
    const [issue, setIssue] = useState('');
    const draft = props.draft;
    const source = (draft?.massicSource || props.published?.massicSource) as Source | undefined;
    if (!original || !source?.publicationId) return original;
    return {
      ...original,
      disabled: original.disabled || pending || !draft,
      label: pending ? 'Publishing…' : 'Publish',
      dialog: issue
        ? { type: 'dialog', header: 'Could not publish', content: issue, onClose: () => setIssue('') }
        : original.dialog,
      onHandle: async () => {
        if (!draft || pending || !source.publicationPath) return;
        setPending(true);
        try {
          const path =
            props.type === 'blogPost' ? `/blog/${(draft.slug as { current?: string })?.current}/` : draft.path;
          if (path !== source.publicationPath) throw new Error('Change the published URL from Massic.');
          const [route, current] = await Promise.all([
            client.getDocument(await routeId(path)),
            client.getDocument(props.id),
          ]);
          if (route?.documentId !== props.id || !['page', 'replacement'].includes(String(route?.kind))) {
            throw new Error('Massic no longer owns this URL. Reopen the publishing review in Massic.');
          }
          const base = route.baseRevision === 'none' ? undefined : route.baseRevision || props.published?._rev;
          if (current?._rev !== base)
            throw new Error('The published page changed after this draft was created. Review the changes in Studio.');
          const bare = path.slice(0, -1);
          const collision = await client.fetch<boolean>(
            `defined(*[
            (_type == "sitePage" && path in $paths) ||
            (_type == "blogPost" && slug.current == $blogSlug && defined(slug.current)) ||
            (_type == "redirect" && from in $paths) ||
            (_type == "massicPage" && routePath in $legacy)
          ][!(_id in $ids)][0]._id)`,
            {
              paths: [path, bare],
              blogSlug: props.type === 'blogPost' ? bare.split('/')[2] : null,
              legacy: [path, bare, bare.slice(1)],
              ids: [props.id, draft._id],
            }
          );
          if (collision) throw new Error('Another document uses this URL. Resolve the conflict in Studio or Massic.');
          const fields = Object.fromEntries(Object.entries(draft).filter(([key]) => !key.startsWith('_')));
          const unset = Object.keys(current || {}).filter((key) => !key.startsWith('_') && !Object.hasOwn(fields, key));
          const mutations = [
            current
              ? { patch: { id: props.id, ifRevisionID: current._rev, set: fields, unset } }
              : { create: { _id: props.id, _type: props.type, ...fields } },
            { delete: { id: draft._id, ifRevisionID: draft._rev } },
            { patch: { id: route._id, ifRevisionID: route._rev, set: { baseRevision: '' } } },
          ];
          await client.request({
            method: 'POST',
            uri: `/data/mutate/${client.config().dataset}`,
            query: { visibility: 'sync' },
            body: { mutations },
          });
          props.onComplete();
        } catch (error) {
          const conflict = typeof error === 'object' && error && 'statusCode' in error && error.statusCode === 409;
          setIssue(
            conflict
              ? 'The page changed in Studio. Refresh this document and review the changes.'
              : error instanceof Error
                ? error.message
                : 'The draft could not be published.'
          );
        } finally {
          setPending(false);
        }
      },
    };
  };
  MassicPublish.action = 'publish';
  return MassicPublish;
}

export function massicDocumentActions(actions: DocumentActionComponent[], schemaType: string) {
  if (schemaType !== 'sitePage' && schemaType !== 'blogPost') return actions;
  return actions.map((action) => (action.action === 'publish' ? guardedPublish(action) : action));
}
