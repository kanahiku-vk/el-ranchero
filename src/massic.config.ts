import { PRIMARY_CTA_HREF, PRIMARY_CTA_LABEL } from './config/cta.ts';
import { isMassicPagePathReserved } from './lib/content/massicPageRoutes.ts';
import { createRenderOptions } from './massic-sections/astro/options.ts';
import { defineMassicConfig } from './massic-sections/core/config.ts';

const env = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env ?? process.env;

const massicConfig = defineMassicConfig({
  sanity: { projectId: env.SANITY_PROJECT_ID ?? '', dataset: env.SANITY_DATASET || 'test' },
  isReservedPath: isMassicPagePathReserved,
  render: { formFallback: { label: PRIMARY_CTA_LABEL, href: PRIMARY_CTA_HREF } },
});

export default massicConfig;
export const massicOptions = createRenderOptions(massicConfig);
