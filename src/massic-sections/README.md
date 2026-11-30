# Massic Web V2 sections for Astro and Sanity

This folder turns a Massic Web V2 page or blog artifact (JSON) into an editable Sanity draft, and renders it
with the host site's own fonts, colours and spacing. It is self-contained: copy the folder into any Astro +
Sanity site built from the same template, wire five things (below), and every one of the 71 Massic registry
sections works.

```
massic-sections/
  core/       Runtime-neutral: catalog, artifact contract, converter, markdown, headings, config
  astro/      MassicSection / MassicSections / MassicBody, 13 layouts, 6 primitives, asset resolver
  sanity/     Studio schema types generated from the catalog
  cli/        `check` and `publish` commands (Node only, never bundled into the site)
  styles/     massic.css (all section styling) + theme.example.css (token contract)
  fixtures/   Real Massic artifacts + all-sections.json (one of every section)
  verify.ts   Self-check: conversion, catalog ↔ Studio ↔ layouts, rendering
```

Nothing in `core/` or `astro/` reads Kuroda files. Everything site-specific lives in the host's
`src/massic.config.ts`.

## Install in a site

1. **Copy** this folder to `src/massic-sections/`. The library uses `mdast-util-from-markdown` and
   `@sanity/client` (both already in the template).
2. **Config.** Create `src/massic.config.ts`:

   ```ts
   import { createRenderOptions } from './massic-sections/astro/options.ts';
   import { defineMassicConfig } from './massic-sections/core/config.ts';
   import { isSitePagePathReserved } from './lib/content/sitePageRoutes.ts';

   const env = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env ?? process.env;
   const massicConfig = defineMassicConfig({
     sanity: { projectId: env.SANITY_PROJECT_ID ?? '', dataset: env.SANITY_DATASET || 'production' },
     isReservedPath: isSitePagePathReserved, // paths the site already serves
     defaults: { blog: { showSiteCta: false } }, // extra fields written on every draft
     render: { formFallback: { label: 'Request an estimate', href: '/online-estimate/' } },
   });
   export default massicConfig;
   export const massicOptions = createRenderOptions(massicConfig);
   ```

   `documents` renames the Sanity types and fields if the site differs from the template
   (`sitePage.path/sections`, `blogPost.slug/body`, `massicHero`). `render.surfaces: 'none'` turns off the
   alternating section background. `render.formComponent` renders the site's own form inside `conversion.lead_form`.
   `render.embedProviders` lists the booking/map hosts the site's CSP allows.

3. **Styles.** In the main stylesheet, `@import '../../massic-sections/styles/massic.css';`, then copy the
   `:root` block from `styles/theme.example.css` and point every `--ms-*` token at the site's own token.
4. **Studio.** In `studio/schemas/index.ts` add `...massicSchemaTypes`. On the page and blog documents add
   `massicHeroField` and `massicSourceField`, and add `...massicSectionMembers` to the section/body array's
   `of`. (A new site without a page document can use `createMassicSitePageSchema()`.)
5. **Routes.** Fetch `massicHero` and the section array with plain `...` projections, then render:

   ```astro
   ---
   import { MassicBody, MassicSection, isMassicSection } from '~/massic-sections/astro';
   import { massicOptions } from '~/massic.config';
   const hero = page.massicHero?.find(isMassicSection);
   ---

   {hero && <MassicSection section={hero} options={massicOptions} headingLevel={1} />}
   <MassicBody blocks={page.sections ?? []} fallback={SiteSections} options={massicOptions} />
   ```

   `MassicBody` renders Massic sections itself and hands runs of the site's own blocks to `fallback`, in
   document order. For blog bodies pass `article` so sections use the reading width and article spacing.

Add these scripts to `package.json`:

```json
"massic": "node --env-file-if-exists=.env --experimental-strip-types --no-warnings src/massic-sections/cli/index.ts",
"massic:verify": "node --experimental-strip-types --no-warnings src/massic-sections/verify.ts"
```

## Commands

```bash
# Validate an artifact and show where each section will land. Writes nothing.
npm run massic -- check artifact.json --page /service-areas/honolulu/
npm run massic -- check artifact.json --blog vertaccount-1099-nec --date 2026-11-26 [--json]

# Print the Sanity draft as NDJSON (no token needed), e.g. for `sanity dataset import`.
npm run massic -- publish artifact.json --page /x/ --dataset test --dry-run

# Upload media and write the draft through the Sanity API.
SANITY_API_WRITE_TOKEN=… npm run massic -- publish artifact.json --page /x/ --dataset test [--force]

# Library self-check (fixtures, catalog coverage, rendering of every section).
npm run massic:verify
```

`publish` needs `SANITY_PROJECT_ID` and an **Editor** token in `SANITY_API_WRITE_TOKEN`. Keep it in
1Password / your shell only; never commit it and never set it on Vercel. Test on the `test` dataset.
It only ever writes the **draft**: an editor reviews it in Studio and presses Publish. It refuses when:

- the draft or published document was edited in Studio since the last import, or was not made by Massic
  (re-run with `--force` after reviewing);
- the path or slug belongs to another document;
- the path is one the site already serves (`isReservedPath`).

The source argument is a file today. `cli/source.ts` is the seam for the Massic API
(`GET /content/website-architecture?business_id&page_id`); a `massic:` source will plug in there.

## Add a section

1. Add the entry to `core/catalog.ts`: title, `[layout, mode]`, fields, config. If it needs a new mode,
   add it to `layoutModes` and handle it in that layout; a genuinely new shape gets a new layout in
   `astro/layouts/` registered in `astro/render.ts`.
2. Studio schemas and the converter are generated from the catalog; nothing else to register.
3. Add an instance to `fixtures/all-sections.json` and run `npm run massic:verify` and `npm run check`.

## How it works, end to end

### 1. The artifact

Massic produces one JSON document per page. The library reads only:

- `page_id`, `request_status: 'success'`, `schema_version: 2`
- `inputs.page.page_type` (`editorial` means blog) and `inputs.business.site_url`
- `assembly.meta.title_tag` / `meta_description` (SEO)
- `assembly.sections[]`: each `{ instance_id, registry_id, entry_version, config, fields }`

`core/contract.ts` checks the envelope; anything else is rejected before conversion starts.

### 2. The catalog is the single source of truth

`core/catalog.ts` lists the 71 registry IDs. Each entry declares its fields (`string`, `text`, `rich`,
`link`, `image`, `video`, `items`, `choice`…), its layout config, and the `[layout, mode]` it renders with.
From that one table:

- the converter knows how to validate and transform every field;
- `sanity/schemas.ts` builds a Studio object type per section, named `massic_<family>_<variant>`
  (e.g. `grid.cards` → `massic_grid_cards`), with matching field types and validation;
- `astro/render.ts` picks the layout component and mode.

TypeScript ties layouts and modes together: a `['cards', 'kpi']` pair does not compile.

### 3. Conversion: JSON → Sanity draft (`core/convert.ts`)

For every section the converter:

- checks the registry ID exists and the fields match the catalog (unknown fields, wrong types and
  missing required values are collected, and **all** problems are reported together);
- turns markdown (`rich`) into Portable Text blocks via `core/markdown.ts`, with links as `link` marks;
- turns Massic CTAs `{text, url}` and links `{page_id, final_url}` into `{ label, href }` objects,
  passing every URL through `safeHref` (no `javascript:`; Massic's own site URLs become relative paths);
- turns media into Sanity image/file references. Placeholder media (`placeholder: true`) is a warning,
  and the field is left empty for an editor to fill in. A real URL not uploaded yet is listed in `pendingMedia`;
- gives every object a stable `_key` (sha256 of the instance and path), so re-imports don't churn.

The first hero/header section goes into `massicHero`; the rest go into `sections` (pages) or `body` (blog), in
order. The draft ID is deterministic (`drafts.<type>-<hash(page_id:route)>`), so re-importing the same page
updates the same draft. The draft is stamped with `massicSource { pageId, registryVersion, contentHash,
importedAt }`. The `contentHash` is a hash of the document's content, which is how the CLI later detects editor changes.

### 4. Publishing to Sanity (`cli/`)

`publish` converts once, downloads each pending media URL (HTTPS only, type and size checked), uploads it as
a Sanity asset tagged `source.name = 'massic'` (re-used on later imports), converts again with the asset
references, runs the overwrite guards above, and calls `createOrReplace` on the draft. In Studio the page
shows up as a draft with every section as a normal editable object. Editors change copy, swap images or
reorder sections, then publish.

### 5. Rendering in Astro (`astro/`)

The route fetches the document and passes the arrays to `MassicSection` / `MassicBody`:

- `MassicSection` looks the `_type` up in the catalog, gets `[Layout, mode]`, and wraps the layout in
  `<section class="ms-block" data-massic-section="…">` with an inner `.ms-frame` container.
- `MassicBody` walks the array in order. Massic sections render here, and runs of the site's own blocks
  go to the host's renderer, so mixed documents keep their order.
- Every other Massic section gets `data-surface="subtle"` (counted over Massic sections only), which gives
  the alternating background. The hero (`headingLevel={1}`) and article blocks are never tinted.
- Headings: the hero renders the page's only `h1`; section headings are `h2` and item titles `h3`.
  `core/headings.ts` gives each `h2` a stable id, which the blog's table of contents uses.
- Images resolve through `createSanityAssetResolver` to the Sanity CDN with crop, hotspot and
  `auto=format`. Empty media fields simply don't render.

The 13 layouts and what they cover:

| Layout       | Modes                                                              | Sections                                       |
| ------------ | ------------------------------------------------------------------ | ---------------------------------------------- |
| Hero         | centered, split, compact, editorial, overlay, minimal, showcase    | hero.\*, header.\*                             |
| Prose        | rich, highlight, wide, columns, split                              | text.\*, split.text_text                       |
| Split        | image, video, list                                                 | split.\* (not text_text), conversion.split_cta |
| Cards        | grid, scroll, rows, bento, filter, links                           | grid.\*, bento.\*, navigation, people, proof   |
| List         | check, detail, number, timeline, horizontal, illustrated, coverage | list.\*, process.\*, location.coverage         |
| Table        | comparison, pricing, specifications                                | data tables, pricing.comparison                |
| Paired       | included, pros, text, media                                        | included/excluded, pros/cons, before/after     |
| Metrics      | kpi, result, chart                                                 | proof.kpi_strip, results, data.chart           |
| Testimonials | featured, cards, scroll, case                                      | testimonial.\*                                 |
| Pricing      | cards, list, featured, options                                     | pricing.\*, data.option_cards                  |
| Disclosure   | accordion, expand, tabs                                            | interaction.\*                                 |
| Gallery      | grid, scroll, bento, video                                         | media.\*                                       |
| Contact      | location, map, cta, booking, form, categories, options             | location.\*, conversion.\*                     |

Layouts are composed from six primitives (`Panel`, `Title`, `RichText`, `Card`, `Link`, `Media`), so a fix in
one place applies to every section.

### 6. Matching the site's design

The markup mirrors Massic's preview renderer (massic-shadcn `architecture-sections.tsx`): same section
order, same grids, the same treatment for cards, steps, tables, quotes and CTA bands. The _look_ comes from
the site. `massic.css` only uses `--ms-*` custom properties, and the host maps them to its tokens (Kuroda maps
`--ms-heading-font` to the display font, `--ms-action` to the brand accent, and `--ms-width` / gutters to
`brand.layout`). Change a site token and every Massic section follows; no section file has a hardcoded colour.
Accordions and expandables are native `<details>`. Tabs and the filterable grid add a small inline script;
without it every panel and card stays visible.

## Registry 1.0 coverage

| Massic ID                  | Sanity type                       | Layout · mode           | Fields                                                               | Config                    |
| -------------------------- | --------------------------------- | ----------------------- | -------------------------------------------------------------------- | ------------------------- |
| hero.centered              | massic_hero_centered              | hero · centered         | heading, description, primary_cta, secondary_cta                     | —                         |
| hero.split                 | massic_hero_split                 | hero · split            | heading, description, image_ref, cta_ref, primary_cta, secondary_cta | image_position=left/right |
| header.compact             | massic_header_compact             | hero · compact          | heading, description                                                 | —                         |
| header.editorial           | massic_header_editorial           | hero · editorial        | heading, summary, author, date, media_ref                            | —                         |
| text.rich                  | massic_text_rich                  | prose · rich            | heading, body                                                        | —                         |
| text.highlight             | massic_text_highlight             | prose · highlight       | heading, statement                                                   | —                         |
| split.image_text           | massic_split_image_text           | split · image           | heading, description, cta_ref, image_ref                             | image_position=left/right |
| grid.cards                 | massic_grid_cards                 | cards · grid            | heading, description, cta_ref, items                                 | columns=2/3/4             |
| grid.image_cards           | massic_grid_image_cards           | cards · grid            | heading, description, cta_ref, items                                 | columns=2/3/4             |
| grid.icon_cards            | massic_grid_icon_cards            | cards · grid            | heading, items                                                       | columns=2/3/4             |
| list.checklist             | massic_list_checklist             | list · check            | heading, description, cta_ref, items                                 | —                         |
| list.detailed              | massic_list_detailed              | list · detail           | heading, items                                                       | —                         |
| process.steps              | massic_process_steps              | list · number           | heading, items                                                       | —                         |
| data.comparison_table      | massic_data_comparison_table      | table · comparison      | heading, columns, rows                                               | —                         |
| data.pros_cons             | massic_data_pros_cons             | paired · pros           | heading, pros, cons                                                  | —                         |
| proof.kpi_strip            | massic_proof_kpi_strip            | metrics · kpi           | heading, items                                                       | —                         |
| testimonial.featured       | massic_testimonial_featured       | testimonials · featured | quote, attribution, role                                             | —                         |
| testimonial.cards          | massic_testimonial_cards          | testimonials · cards    | heading, items                                                       | —                         |
| pricing.cards              | massic_pricing_cards              | pricing · cards         | heading, items                                                       | —                         |
| interaction.accordion      | massic_interaction_accordion      | disclosure · accordion  | heading, items                                                       | —                         |
| media.gallery              | massic_media_gallery              | gallery · grid          | heading, items                                                       | columns=2/3/4             |
| navigation.related_cards   | massic_navigation_related_cards   | cards · grid            | heading, description, cta_ref, items                                 | columns=2/3/4             |
| location.map_details       | massic_location_map_details       | contact · map           | heading, address, hours, map_ref                                     | —                         |
| conversion.cta_band        | massic_conversion_cta_band        | contact · cta           | heading, description, cta_ref                                        | —                         |
| conversion.lead_form       | massic_conversion_lead_form       | contact · form          | heading, description, cta_ref, submit_label                          | —                         |
| hero.full_media            | massic_hero_full_media            | hero · overlay          | heading, description, media_ref, cta_ref                             | —                         |
| hero.minimal               | massic_hero_minimal               | hero · minimal          | heading, description, cta_ref                                        | —                         |
| hero.media_showcase        | massic_hero_media_showcase        | hero · showcase         | heading, description, media_ref, cta_ref                             | —                         |
| text.two_column            | massic_text_two_column            | prose · columns         | heading, left, right                                                 | —                         |
| text.editorial_wide        | massic_text_editorial_wide        | prose · wide            | heading, body                                                        | —                         |
| split.video_text           | massic_split_video_text           | split · video           | heading, description, cta_ref, video_ref                             | video_position=left/right |
| split.text_text            | massic_split_text_text            | prose · split           | heading, left_heading, left, right_heading, right                    | —                         |
| split.feature_list         | massic_split_feature_list         | split · list            | heading, description, cta_ref, items                                 | list_position=left/right  |
| grid.scrolling             | massic_grid_scrolling             | cards · scroll          | heading, items                                                       | —                         |
| grid.feature_rows          | massic_grid_feature_rows          | cards · rows            | heading, items                                                       | —                         |
| grid.link_tiles            | massic_grid_link_tiles            | cards · links           | heading, items                                                       | columns=2/3/4             |
| bento.features             | massic_bento_features             | cards · bento           | heading, items                                                       | —                         |
| bento.media                | massic_bento_media                | gallery · bento         | heading, items                                                       | —                         |
| list.numbered              | massic_list_numbered              | list · number           | heading, items                                                       | —                         |
| list.included_excluded     | massic_list_included_excluded     | paired · included       | heading, included, excluded                                          | —                         |
| people.profile_grid        | massic_people_profile_grid        | cards · grid            | heading, items                                                       | columns=2/3/4             |
| people.featured            | massic_people_featured            | cards · rows            | heading, name, role, biography, photo_ref                            | —                         |
| people.profile_list        | massic_people_profile_list        | cards · rows            | heading, items                                                       | —                         |
| process.vertical_timeline  | massic_process_vertical_timeline  | list · timeline         | heading, items                                                       | —                         |
| process.horizontal         | massic_process_horizontal         | list · horizontal       | heading, items                                                       | —                         |
| process.illustrated        | massic_process_illustrated        | list · illustrated      | heading, items                                                       | —                         |
| data.specifications        | massic_data_specifications        | table · specifications  | heading, rows                                                        | —                         |
| data.option_cards          | massic_data_option_cards          | pricing · options       | heading, items                                                       | —                         |
| data.chart                 | massic_data_chart                 | metrics · chart         | heading, points, caption                                             | —                         |
| proof.credential_grid      | massic_proof_credential_grid      | cards · grid            | heading, items                                                       | —                         |
| proof.before_after         | massic_proof_before_after         | paired · text           | heading, before, after, caption                                      | —                         |
| proof.results_highlight    | massic_proof_results_highlight    | metrics · result        | heading, result, detail                                              | —                         |
| testimonial.carousel       | massic_testimonial_carousel       | testimonials · scroll   | heading, items                                                       | —                         |
| testimonial.case_study     | massic_testimonial_case_study     | testimonials · case     | heading, problem, solution, result, attribution                      | —                         |
| media.video                | massic_media_video                | gallery · video         | heading, video_ref, caption                                          | —                         |
| media.carousel             | massic_media_carousel             | gallery · scroll        | heading, items                                                       | —                         |
| media.before_after         | massic_media_before_after         | paired · media          | heading, before_ref, after_ref, caption                              | —                         |
| pricing.comparison         | massic_pricing_comparison         | table · pricing         | heading, packages, rows                                              | —                         |
| pricing.simple_list        | massic_pricing_simple_list        | pricing · list          | heading, items                                                       | —                         |
| pricing.featured           | massic_pricing_featured           | pricing · featured      | heading, name, price, description, inclusions, cta_ref               | —                         |
| interaction.tabs           | massic_interaction_tabs           | disclosure · tabs       | heading, items                                                       | —                         |
| interaction.expandable     | massic_interaction_expandable     | disclosure · expand     | heading, summary, detail                                             | —                         |
| navigation.category_list   | massic_navigation_category_list   | contact · categories    | heading, categories                                                  | —                         |
| navigation.filterable_grid | massic_navigation_filterable_grid | cards · filter          | heading, items                                                       | —                         |
| navigation.featured_links  | massic_navigation_featured_links  | cards · grid            | heading, description, cta_ref, items                                 | columns=2/3/4             |
| location.cards             | massic_location_cards             | cards · grid            | heading, items                                                       | columns=2/3/4             |
| location.coverage          | massic_location_coverage          | list · coverage         | heading, items                                                       | —                         |
| location.contact_details   | massic_location_contact_details   | contact · location      | heading, address, phone, hours, directions, map_ref                  | —                         |
| conversion.split_cta       | massic_conversion_split_cta       | split · image           | heading, description, cta_ref, image_ref                             | image_position=left/right |
| conversion.booking_embed   | massic_conversion_booking_embed   | contact · booking       | heading, description, cta_ref, embed_ref                             | —                         |
| conversion.contact_options | massic_conversion_contact_options | contact · options       | heading, items                                                       | —                         |
