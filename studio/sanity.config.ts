import { defineConfig } from 'sanity';
import { structureTool } from 'sanity/structure';
import { visionTool } from '@sanity/vision';

import { schemaTypes } from './schemas';
import { structure, singletonTypes } from './structure';

import { withMassicSchema } from '@massic/sections/sanity';
import { massicPublishingPlugin } from '@massic/sections/sanity/publishing';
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

  plugins: [structureTool({ structure }), visionTool(), massicPublishingPlugin()],

  document: {
    newDocumentOptions: (prev) => prev.filter((option) => !fixedTypes.has(option.templateId)),
  },

  schema: {
    types: withMassicSchema(schemaTypes, { publishing: true }),
  },
});
