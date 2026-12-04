export const prerender = false;

import type { APIRoute } from 'astro';
import { isIndexableHost, sitemapOriginForHost } from '~/lib/indexing';

export const GET: APIRoute = ({ request }) => {
  const host = new URL(request.url).host;
  const indexable = isIndexableHost(host);
  const origin = sitemapOriginForHost(host);

  const body = origin
    ? [
        'User-agent: *',
        'Allow: /',
        '',
        `Sitemap: ${origin}/sitemap.xml`,
        ...(indexable ? [`Sitemap: ${origin}/sitemap-index.xml`] : []),
        '',
      ].join('\n')
    : ['User-agent: *', 'Disallow: /', ''].join('\n');

  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=0, must-revalidate',
      ...(indexable ? {} : { 'X-Robots-Tag': 'noindex, nofollow' }),
    },
  });
};
