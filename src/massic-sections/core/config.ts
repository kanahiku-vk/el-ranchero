import type { AstroComponentFactory } from 'astro/runtime/server/index.js';

export type DocumentNames = {
  /** Page document type, its full-path field and its section array. */
  page: string;
  pagePath: string;
  pageSections: string;
  /** Blog document type, its slug field and its body array. */
  blog: string;
  blogSlug: string;
  blogBody: string;
  /** Array field (max 1) on both documents that holds the generated hero or header. */
  hero: string;
};

export type EmbedProviders = Readonly<Record<string, (url: URL) => string | undefined>>;

export type MassicConfig = {
  sanity: { projectId: string; dataset: string };
  documents: DocumentNames;
  /** Site-specific fields written on every generated draft, e.g. `{ blog: { showSiteCta: false } }`. */
  defaults: { page?: Record<string, unknown>; blog?: Record<string, unknown> };
  /** Paths the site already serves. Drafts for these are rejected before they reach Sanity. */
  isReservedPath: (path: string) => boolean;
  render: {
    /** `alternate` gives every other section the `--ms-subtle` background. */
    surfaces: 'alternate' | 'none';
    formComponent?: AstroComponentFactory;
    formFallback?: { label: string; href: string };
    /** Hostname → resolver returning an approved embed URL. Only list providers allowed by the site's CSP. */
    embedProviders?: EmbedProviders;
  };
};

export type MassicConfigInput = Partial<Omit<MassicConfig, 'documents' | 'render'>> & {
  documents?: Partial<DocumentNames>;
  render?: Partial<MassicConfig['render']>;
};

export const defaultDocuments: DocumentNames = {
  page: 'sitePage',
  pagePath: 'path',
  pageSections: 'sections',
  blog: 'blogPost',
  blogSlug: 'slug',
  blogBody: 'body',
  hero: 'massicHero',
};

export function defineMassicConfig(input: MassicConfigInput = {}): MassicConfig {
  return {
    sanity: input.sanity ?? { projectId: '', dataset: '' },
    documents: { ...defaultDocuments, ...input.documents },
    defaults: input.defaults ?? {},
    isReservedPath: input.isReservedPath ?? (() => false),
    render: { surfaces: 'alternate', ...input.render },
  };
}
