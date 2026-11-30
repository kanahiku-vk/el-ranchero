import { sanityClient } from '../../sanity/client';
import { pagePath } from '../../../massic-sections/core/links';
import { isMassicPagePathReserved } from '../massicPageRoutes';

interface MassicPage {
  title: string;
  seoTitle?: string;
  seoDescription?: string;
  massicHero?: unknown[];
  sections?: unknown[];
}

export async function getMassicPage(pathname: string): Promise<MassicPage | null> {
  const path = pagePath(pathname);
  if (!path || isMassicPagePathReserved(path)) return null;

  return sanityClient.fetch<MassicPage | null>(
    `*[_type == "sitePage" && path == $path][0]{
      title, seoTitle, seoDescription, massicHero[] {...}, sections[] {...}
    }`,
    { path }
  );
}

export async function getMassicSitemapContent(): Promise<Array<{ path: string; lastmod: string }>> {
  const pages = await sanityClient.fetch<Array<{ path: string; _updatedAt: string }>>(
    `*[_type == "sitePage" && defined(path)]{path, _updatedAt}`
  );
  return pages.flatMap(({ path: storedPath, _updatedAt }) => {
    const path = pagePath(storedPath);
    return path && !isMassicPagePathReserved(path)
      ? [{ path: path.slice(0, -1), lastmod: _updatedAt.slice(0, 10) }]
      : [];
  });
}
