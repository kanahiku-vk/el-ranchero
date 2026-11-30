import type { AstroComponentFactory } from 'astro/runtime/server/index.js';
import { catalog, sectionIdForType, type LayoutName } from '../core/catalog.ts';
import Cards from './layouts/Cards.astro';
import Contact from './layouts/Contact.astro';
import Disclosure from './layouts/Disclosure.astro';
import Gallery from './layouts/Gallery.astro';
import Hero from './layouts/Hero.astro';
import List from './layouts/List.astro';
import Metrics from './layouts/Metrics.astro';
import Paired from './layouts/Paired.astro';
import Pricing from './layouts/Pricing.astro';
import Prose from './layouts/Prose.astro';
import Split from './layouts/Split.astro';
import Table from './layouts/Table.astro';
import Testimonials from './layouts/Testimonials.astro';

export const layouts = {
  hero: Hero,
  prose: Prose,
  split: Split,
  cards: Cards,
  list: List,
  table: Table,
  paired: Paired,
  metrics: Metrics,
  testimonials: Testimonials,
  pricing: Pricing,
  disclosure: Disclosure,
  gallery: Gallery,
  contact: Contact,
} satisfies Record<LayoutName, AstroComponentFactory>;

/** The layout component and mode for a Sanity section type, from the catalog's `render` entry. */
export function resolveSectionRenderer(type: string) {
  const id = sectionIdForType(type);
  if (!id) return;
  const [layout, mode] = catalog[id].render;
  // Each layout's own Props check its modes; the catalog's `Render` type keeps layout and mode paired.
  return { Layout: layouts[layout] as AstroComponentFactory, mode };
}
