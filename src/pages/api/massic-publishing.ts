import type { APIRoute } from 'astro';
import { capability, enabled } from '~/lib/massic-publishing';

export const prerender = false;

export const GET: APIRoute = async ({ url }) => {
  const headers = { 'Cache-Control': 'no-store' };
  if (!enabled) return new Response(null, { status: 404, headers });
  try {
    const result = await capability(url.searchParams.get('path'));
    return result ? Response.json(result, { headers }) : new Response(null, { status: 400, headers });
  } catch {
    return new Response(null, { status: 503, headers });
  }
};
