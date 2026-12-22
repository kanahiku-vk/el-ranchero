// Connects this site to @massic/sections. Loaded by Astro and by the `massic` CLI (plain Node),
// so keep imports to plain .ts/.js files (no .astro, no ~ aliases).
import { defineMassicConfig } from '@massic/sections/core';
import { PRIMARY_CTA_HREF, PRIMARY_CTA_LABEL } from './config/cta.ts';

const env: Record<string, string | undefined> =
  (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env ?? process.env;

export default defineMassicConfig({
  sanity: {
    projectId: env.SANITY_PROJECT_ID ?? env.PUBLIC_SANITY_PROJECT_ID ?? '',
    dataset: env.SANITY_DATASET || 'test',
    token: env.SANITY_API_TOKEN || undefined,
  },
  render: {
    widgetResolvers: {
      location_map: () => {
        const googleMapsEmbedKey = env.PUBLIC_GOOGLE_MAPS_EMBED_KEY?.trim();
        return googleMapsEmbedKey ? { googleMapsEmbedKey } : undefined;
      },
    },
    formFallback: { label: PRIMARY_CTA_LABEL, href: PRIMARY_CTA_HREF },
    band: 'full',
    aligns: { 'contact:cta': 'center' },
    classes: { bandButtonSecondary: 'btn-ghost-dark' },
  },
});
