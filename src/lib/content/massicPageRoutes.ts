const hostRoutes = new Set([
  '404',
  'about',
  'accessibility',
  'api',
  'blog',
  'catering',
  'contact',
  'events',
  'locations',
  'menu',
  'order-online',
  'our-locations',
  'privacy-policy',
  'reviews',
  'terms',
  'terms-of-service',
]);

export function isMassicPagePathReserved(path: string): boolean {
  const [, root] = path.split('/');
  return !root || hostRoutes.has(root);
}
