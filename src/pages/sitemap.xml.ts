export const prerender = false;

import type { APIRoute } from 'astro';
import { getSitemapEntries } from '~/lib/content';
import { canonicalSiteOrigin, isIndexableHost, sitemapOriginForHost } from '~/lib/indexing';
import { getMovedPublicationPaths } from '~/lib/massic-publishing';

function escapeXml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const emptySitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
</urlset>
`;

export const GET: APIRoute = async ({ request }) => {
  const isDev = import.meta.env.DEV;
  const host = new URL(request.url).host;
  const origin = sitemapOriginForHost(host) ?? (isDev ? canonicalSiteOrigin() : null);
  if (!origin) {
    return new Response(emptySitemap, {
      status: 200,
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'public, max-age=0, must-revalidate',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    });
  }

  const [entries, moved] = await Promise.all([getSitemapEntries(), getMovedPublicationPaths().catch(() => [])]);
  const movedPaths = new Set(moved);
  const urls = entries
    .filter(({ path }) => !movedPaths.has(path.replace(/\/$/, '')))
    .map((entry) => {
      const loc = `${origin}${entry.path === '/' ? '/' : entry.path}`;
      const lastmodTag = entry.lastmod ? `\n    <lastmod>${entry.lastmod}</lastmod>` : '';
      return `  <url>\n    <loc>${escapeXml(loc)}</loc>${lastmodTag}\n  </url>`;
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;

  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=0, must-revalidate',
      ...(!isDev && !isIndexableHost(host) ? { 'X-Robots-Tag': 'noindex, nofollow' } : {}),
    },
  });
};
