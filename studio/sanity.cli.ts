import { defineCliConfig } from 'sanity/cli';

export default defineCliConfig({
  api: {
    projectId: process.env.SANITY_STUDIO_PROJECT_ID ?? '6xvqkuxm',
    dataset: process.env.SANITY_STUDIO_DATASET ?? 'test',
  },
  studioHost: process.env.SANITY_STUDIO_HOSTNAME ?? 'el-ranchero-massic-pilot',
});
