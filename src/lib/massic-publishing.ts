import { createHash } from 'node:crypto';
import { isMassicSection, registryVersion, type Section } from '@massic/sections/core';
import sectionsPackage from '@massic/sections/package.json';
import { SITE } from 'astrowind:config';
import { sanityClient } from '~/lib/sanity/client';
import { siteRedirects } from '~/config/massic-publishing';

export const enabled = import.meta.env.MASSIC_PUBLISHING_ENABLED === 'true';
const routeType = 'massicPublishingRoute';
const routeReader = sanityClient.withConfig({ maxRetries: 0, timeout: 2500 });

const pageFiles = import.meta.glob('../pages/**/*.astro');
const nativePaths = new Set(
  Object.keys(pageFiles)
    .filter((file) => !file.includes('['))
    .map(
      (file) =>
        file
          .replace('../pages', '')
          .replace(/\/index\.astro$/, '')
          .replace(/\.astro$/, '') + '/'
    )
);
const redirectPaths = new Set(Object.keys(siteRedirects).map((path) => `${path}/`));

export function normalizedPath(value: string) {
  if (value === '/') return value;
  if (!/^\/(?:[a-z0-9]+(?:-[a-z0-9]+)*\/)*[a-z0-9]+(?:-[a-z0-9]+)*\/?$/.test(value)) return null;
  return value.endsWith('/') ? value : `${value}/`;
}

// Native templates opt in by resolving the Massic publication before loading native content.
const supportedNativeReplacements = new Set(['/about/']);
const replacementPaths = new Set(
  (import.meta.env.MASSIC_PUBLISHING_REPLACEMENT_PATHS || '').split(',').flatMap((value: string) => {
    const path = normalizedPath(value.trim());
    return path && supportedNativeReplacements.has(path) ? [path] : [];
  })
);

const blogSlug = (path: string) => /^\/blog\/([a-z0-9]+(?:-[a-z0-9]+)*)\/$/.exec(path)?.[1];

function protectedPath(path: string) {
  return path === '/' || /^\/(?:api|internal-massic-render|massic-guide|studio|404)(?:\/|$)/.test(path);
}

function routeId(path: string) {
  return `massic-publishing-route-${createHash('sha256').update(path).digest('hex')}`;
}

type RouteDocument = {
  _type: typeof routeType;
  path: string;
  documentId: string;
  documentType: string;
  kind: 'page' | 'replacement' | 'redirect' | 'released';
};

export type PublicationPage = {
  _id: string;
  _rev: string;
  _type: 'sitePage' | 'blogPost';
  title: string;
  path?: string;
  slug?: { current?: string };
  seoTitle?: string;
  seoDescription?: string;
  massicHero?: Section[];
  sections?: Section[];
};

function validPage(document: PublicationPage) {
  const hero = document.massicHero || [];
  const body = document.sections || [];
  return Boolean(
    document.title?.trim() &&
    Array.isArray(hero) &&
    Array.isArray(body) &&
    hero.length <= 1 &&
    hero.length + body.length > 0 &&
    [...hero, ...body].every(isMassicSection)
  );
}

function documentPath(document: PublicationPage) {
  return document._type === 'sitePage'
    ? document.path && normalizedPath(document.path)
    : document.slug?.current && normalizedPath(`/blog/${document.slug.current}/`);
}

export async function getPublication(pathname: string) {
  const path = normalizedPath(pathname);
  if (!enabled || !path || protectedPath(path) || redirectPaths.has(path)) return null;
  if (nativePaths.has(path) && !replacementPaths.has(path)) return null;
  const route = await routeReader.getDocument<RouteDocument>(routeId(path));
  if (
    route?._type !== routeType ||
    route.path !== path ||
    !route.documentId ||
    /^(?:drafts\.|versions\.|_\.)/.test(route.documentId) ||
    !['page', 'replacement', 'redirect'].includes(route.kind) ||
    !['sitePage', 'blogPost'].includes(route.documentType)
  )
    return null;
  const doc = await routeReader.getDocument<PublicationPage>(route.documentId);
  if (!doc || doc._type !== route.documentType) return null;
  const canonical = documentPath(doc);
  if (route.kind === 'redirect' && canonical && canonical !== path && !protectedPath(canonical)) {
    const target = await routeReader.getDocument<RouteDocument>(routeId(canonical));
    if (target?.documentId === doc._id && (target.kind === 'page' || target.kind === 'replacement'))
      return { redirect: canonical };
    return null;
  }
  if (canonical !== path || (route.kind === 'replacement' && !replacementPaths.has(path))) return null;
  if (doc._type === 'blogPost') return { blogDocumentId: doc._id };
  if (route.kind === 'page' && nativePaths.has(path)) return null;
  return validPage(doc) ? { page: doc } : null;
}

export function movedResponse(path: string) {
  const location = SITE.trailingSlash ? path : path.replace(/\/$/, '') || '/';
  return new Response(null, { status: 301, headers: { Location: location, 'Cache-Control': 'no-store' } });
}

export async function capability(pathname: string | null) {
  const { projectId, dataset } = sanityClient.config();
  const info = {
    protocol: 1,
    projectId,
    dataset,
    rendererVersion: sectionsPackage.version,
    registryVersion,
    workspace: 'el-ranchero',
    profile: 'el-ranchero',
    delivery: 'server',
    trailingSlash: SITE.trailingSlash ? 'always' : 'never',
  };
  if (pathname === null) return info;
  const path = normalizedPath(pathname);
  if (!path || path !== pathname) return null;

  const slug = blogSlug(path);
  const nativeFile = nativePaths.has(path);
  const replaceable = replacementPaths.has(path) && !protectedPath(path);
  const [blog, redirect] = await Promise.all([
    slug
      ? sanityClient.fetch<boolean>('defined(*[_type == "blogPost" && slug.current == $slug][0]._id)', { slug })
      : false,
    !protectedPath(path) && !redirectPaths.has(path)
      ? sanityClient.fetch<boolean>('defined(*[_type == "redirect" && from in $paths][0]._id)', {
          paths: [path, path.slice(0, -1)],
        })
      : false,
  ]);
  const reserved =
    protectedPath(path) || redirectPaths.has(path) || redirect || (path.startsWith('/blog/') && !slug && !nativeFile);
  return {
    ...info,
    path,
    reserved,
    native: nativeFile || blog,
    nativeDocumentType: blog ? 'blogPost' : null,
    nativeDocumentTypes: blog ? ['blogPost'] : [],
    available: !reserved && !nativeFile && !blog,
    replaceable,
    redirectCapable: !reserved && (!nativeFile || replaceable),
  };
}

export async function getMovedPublicationPaths(): Promise<string[]> {
  if (!enabled) return [];
  const redirects = await sanityClient.fetch<Array<{ path: string; target?: PublicationPage }>>(
    `*[_type == $type && kind == "redirect"]{
      path, "target": *[_id == ^.documentId][0]{_type, title, path, slug, massicHero[]{_type, _key}, sections[]{_type, _key}}
    }`,
    { type: routeType }
  );
  return redirects
    .filter(
      (route) =>
        route.path &&
        route.target?.title &&
        documentPath(route.target) &&
        (!nativePaths.has(route.path) || replacementPaths.has(route.path))
    )
    .map(({ path }) => path.replace(/\/$/, ''));
}

export async function getLegacyMassicPage(pathname: string) {
  const path = normalizedPath(pathname);
  if (!path || protectedPath(path) || redirectPaths.has(path)) return null;
  return sanityClient.fetch<PublicationPage | null>(
    '*[_type == "sitePage" && path == $path && !string::startsWith(_id, "massic-web-v2-")][0]',
    { path }
  );
}
