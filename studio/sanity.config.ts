import { defineConfig, type SanityDocument, type SchemaTypeDefinition } from 'sanity';
import { structureTool } from 'sanity/structure';
import { visionTool } from '@sanity/vision';

import { schemaTypes } from './schemas';
import { structure, singletonTypes } from './structure';

import { withMassicSchema } from '@massic/sections/sanity';
import { massicDocumentActions, massicPublishingRoute, publicationSourceFields } from './massic-publishing';
/** Fixed-URL documents: edited in place, never created from the "+" menu. */
const fixedTypes = new Set([
  ...singletonTypes,
  'menuCategoryPage',
  'cateringSubPage',
  'eventsSubPage',
  'locationsSubPage',
  'legalPage',
  'massicPublishingRoute',
]);

export default defineConfig({
  name: 'el-ranchero',
  title: 'El Ranchero',

  projectId: process.env.SANITY_STUDIO_PROJECT_ID ?? '6xvqkuxm',
  dataset: process.env.SANITY_STUDIO_DATASET ?? 'test',

  plugins: [structureTool({ structure }), visionTool()],

  document: {
    newDocumentOptions: (prev) => prev.filter((option) => !fixedTypes.has(option.templateId)),
    actions: (prev, context) => massicDocumentActions(prev, context.schemaType),
  },

  schema: {
    types: [
      ...(withMassicSchema(schemaTypes) as SchemaTypeDefinition[]).map((type) => {
        if (type.name === 'massicSource' && 'fields' in type) {
          return { ...type, fields: [...(type.fields || []), ...publicationSourceFields] };
        }
        if ((type.name === 'sitePage' || type.name === 'blogPost') && 'fields' in type) {
          const routingField = type.name === 'sitePage' ? 'path' : 'slug';
          return {
            ...type,
            fields: (type.fields || []).map((field) =>
              field.name === routingField
                ? {
                    ...field,
                    readOnly: ({ document }: { document?: SanityDocument }) =>
                      Boolean((document?.massicSource as { publicationId?: string } | undefined)?.publicationId),
                  }
                : field
            ),
          };
        }
        return type;
      }),
      massicPublishingRoute,
    ],
  },
});
