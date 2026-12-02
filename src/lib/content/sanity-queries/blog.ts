import { PRIMARY_CTA_HREF, PRIMARY_CTA_LABEL } from '../../../config/cta';
import { sanityClient } from '../../sanity/client';
import { resolveContentImage } from '../../sanity/image';
import type { BlogPost } from '../types';
import { isMassicSection, massicBlogFields } from '@massic/sections/core';
import { type FetchedImage } from './shared';
import {
  type SanityBlogPost,
  isCaptionBlock,
  portableTextToContentBlocks,
  portableTextToParagraphs,
} from './portableText';

function normalizeBlogPost(post: SanityBlogPost): BlogPost {
  let contentBlocks = portableTextToContentBlocks(post.body);
  let body = portableTextToParagraphs(post.body);
  const image = resolveContentImage(post.image as FetchedImage | undefined);

  if (image && !image.caption && Array.isArray(post.body) && post.body.length > 0) {
    const heroCaption = isCaptionBlock(post.body[0]);
    if (heroCaption) {
      image.caption = heroCaption;
      if (contentBlocks[0]?._type === 'paragraph' && contentBlocks[0].text === heroCaption) {
        contentBlocks = contentBlocks.slice(1);
      }
      if (body[0] === heroCaption) {
        body = body.slice(1);
      }
    }
  }

  const excerpt = post.excerpt || body[0] || '';
  const metaTitle = post.metaTitle || post.meta?.title || post.title;
  const metaDescription = post.metaDescription || post.meta?.description || excerpt;
  return {
    sanityRevision: post.sanityRevision,
    title: post.title,
    slug: post.slug,
    excerpt,
    publishDate: post.publishDate,
    author: post.author,
    image,
    massicHero: post.massicHero?.filter(isMassicSection),
    relatedPages: (post.relatedPages ?? []).map((key) => key.replace(/^\/+/, '')).filter(Boolean),
    meta: {
      title: metaTitle,
      description: metaDescription,
    },
    heroParagraphs: body.slice(0, 2),
    sections:
      body.length > 2
        ? [
            {
              _type: 'editorialSection',
              heading: post.title,
              paragraphs: body.slice(2),
            },
          ]
        : [],
    ctaBanner: {
      title: 'Hungry? Order From El Ranchero',
      subtitle: 'Explore our menu, then order for pickup from Wahiawa or Kapolei.',
      ctaText: PRIMARY_CTA_LABEL,
      ctaHref: PRIMARY_CTA_HREF,
    },
    body,
    contentBlocks,
  };
}

const BLOG_POST_CARD_PROJECTION = /* groq */ `
  title,
  "slug": slug.current,
  "metaTitle": coalesce(metaTitle, seoTitle, meta.title, title, ""),
  "metaDescription": coalesce(metaDescription, seoDescription, meta.description, excerpt, ""),
  excerpt,
  publishDate,
  author,
  "image": {
    "src": coalesce(image.asset->url, imageUrl, ""),
    "alt": coalesce(image.alt, imageAlt, title),
    "caption": image.caption,
    "crop": image.crop,
    "hotspot": image.hotspot,
    "asset": image.asset
  },
  relatedPages
`;

const BLOG_POST_PROJECTION = /* groq */ `
  "sanityRevision": _rev,
  ${BLOG_POST_CARD_PROJECTION},
  ${massicBlogFields},
  body[] {
    ...,
    _type == "image" => {
      ...,
      "src": asset->url,
      "alt": coalesce(alt, ""),
      caption,
      crop,
      hotspot,
      asset
    },
    _type == "callout" => {
      _type,
      _key,
      "calloutType": type,
      text
    },
    _type == "table" => {
      _type,
      _key,
      caption,
      headerRow,
      "rows": rows[] { _key, cells }
    },
    _type == "ctaButton" => {
      _type,
      _key,
      text,
      href,
      variant
    },
    _type == "faq" => {
      _type,
      _key,
      title,
      "items": items[] { _key, question, answer }
    },
    _type == "instagramEmbed" => {
      _type,
      _key,
      permalink,
      caption
    },
    _type == "yelpEmbed" => {
      _type,
      _key,
      reviewId,
      reviewerName,
      reviewerUrl,
      reviewUrl,
      businessName,
      businessUrl
    }
  }
`;

const BLOG_POSTS_QUERY = /* groq */ `
  *[_type == "blogPost" && defined(slug.current)] | order(publishDate desc) {
    ${BLOG_POST_CARD_PROJECTION}
  }
`;

const BLOG_POST_BY_SLUG_QUERY = /* groq */ `
  *[_type == "blogPost" && slug.current == $slug &&
    select(defined($documentId) => _id == $documentId, !string::startsWith(_id, "massic-web-v2-"))][0] {
    ${BLOG_POST_PROJECTION}
  }
`;

const BLOG_POSTS_RELATED_TO_QUERY = /* groq */ `
  *[_type == "blogPost" && defined(slug.current) && $pageSlug in relatedPages] | order(publishDate desc) [0...3] {
    ${BLOG_POST_CARD_PROJECTION}
  }
`;

export async function getSanityBlogPosts(): Promise<BlogPost[]> {
  const posts = await sanityClient.fetch<SanityBlogPost[]>(BLOG_POSTS_QUERY);
  return (posts ?? []).filter((post) => post?.slug && post?.title).map(normalizeBlogPost);
}

export async function getSanityBlogPost(slug: string, documentId?: string): Promise<BlogPost | null> {
  const post = await sanityClient.fetch<SanityBlogPost | null>(BLOG_POST_BY_SLUG_QUERY, {
    slug,
    documentId: documentId ?? null,
  });
  if (!post?.slug || !post.title) return null;
  return normalizeBlogPost(post);
}

export async function getSanityBlogPostsRelatedTo(pageSlug: string): Promise<BlogPost[]> {
  const posts = await sanityClient.fetch<SanityBlogPost[]>(BLOG_POSTS_RELATED_TO_QUERY, { pageSlug });
  return (posts ?? []).filter((post) => post?.slug && post?.title).map(normalizeBlogPost);
}

const BLOG_POST_SLUGS_QUERY = /* groq */ `
  *[_type == "blogPost" && !(_id in path("drafts.**")) && defined(slug.current)].slug.current
`;

export interface SitemapContentEntry {
  path: string;
  lastmod?: string;
}

const SITEMAP_BLOG_POSTS_QUERY = /* groq */ `
  *[_type == "blogPost" && !(_id in path("drafts.**")) && defined(slug.current)]{
    "slug": slug.current,
    _updatedAt,
    publishDate
  }
`;

/** Published blog URLs for the sitemap. Drafts stay out; lastmod follows the latest publish edit. */
export async function getSanitySitemapContent(): Promise<SitemapContentEntry[]> {
  const blogs =
    await sanityClient.fetch<Array<{ slug: string; _updatedAt?: string; publishDate?: string }>>(
      SITEMAP_BLOG_POSTS_QUERY
    );

  const entries: SitemapContentEntry[] = [];
  for (const post of blogs ?? []) {
    if (!post?.slug) continue;
    const cleanSlug = post.slug.replace(/^\/+/, '');
    const dateStr = post._updatedAt || post.publishDate;
    entries.push({
      path: `/blog/${cleanSlug}`,
      lastmod: dateStr ? dateStr.slice(0, 10) : undefined,
    });
  }
  return entries;
}

export async function getSanityBlogPostSlugs(): Promise<string[]> {
  const slugs = await sanityClient.fetch<string[]>(BLOG_POST_SLUGS_QUERY);
  return (slugs ?? []).filter((slug): slug is string => typeof slug === 'string' && slug.length > 0);
}
