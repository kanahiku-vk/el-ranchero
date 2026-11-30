import { defineArrayMember, defineField, defineType } from 'sanity';
import { ComposeIcon } from '@sanity/icons';
import { relatedPageOptions } from '../objects/relatedPageOptions';
import { requiredSlug, slugChangeWarning } from '../../lib/validation';
import { massicHeroField, massicSectionMembers, massicSourceField } from '../../../src/massic-sections/sanity/schemas';

export const blogPost = defineType({
  name: 'blogPost',
  title: 'Blog',
  type: 'document',
  icon: ComposeIcon,
  groups: [
    { name: 'content', title: 'Content' },
    { name: 'related', title: 'Related pages' },
  ],
  fields: [
    massicHeroField,
    massicSourceField,
    defineField({
      name: 'seoTitle',
      title: 'Generated title tag',
      type: 'string',
      group: 'content',
      hidden: ({ document, value }) => !document?.massicSource && !value,
    }),
    defineField({
      name: 'seoDescription',
      title: 'Generated meta description',
      type: 'text',
      group: 'content',
      hidden: ({ document, value }) => !document?.massicSource && !value,
    }),
    defineField({
      name: 'title',
      title: 'Title',
      type: 'string',
      group: 'content',
      validation: (r) => r.required(),
    }),
    defineField({
      name: 'slug',
      title: 'Slug',
      type: 'slug',
      group: 'content',
      description: 'Used in the URL: /blog/your-slug. Publish to make the article live — no code deploy needed.',
      options: { source: 'title' },
      validation: (r) => [requiredSlug(r), slugChangeWarning('/blog')(r)],
    }),
    defineField({
      name: 'excerpt',
      title: 'Excerpt',
      type: 'text',
      rows: 3,
      group: 'content',
      description: 'Short summary shown on listing cards and related-blog sections.',
      validation: (r) => r.required().max(280),
    }),
    defineField({
      name: 'metaTitle',
      title: 'Meta Title',
      type: 'string',
      group: 'content',
      description: 'SEO title tag for browser tabs and search engines. Falls back to the post title.',
      validation: (r) => r.max(70),
    }),
    defineField({
      name: 'metaDescription',
      title: 'Meta Description',
      type: 'text',
      rows: 3,
      group: 'content',
      description: 'SEO description for search results. Falls back to the excerpt.',
      validation: (r) => r.max(170),
    }),
    defineField({
      name: 'publishDate',
      title: 'Publish date',
      type: 'datetime',
      group: 'content',
      validation: (r) => r.required(),
    }),
    defineField({
      name: 'author',
      title: 'Author',
      type: 'string',
      group: 'content',
      initialValue: 'El Ranchero',
    }),
    defineField({
      name: 'image',
      title: 'Cover image (upload)',
      type: 'image',
      group: 'content',
      description: 'Listing card and the photo at the top of the article. Extra photos go in the article body below.',
      options: { hotspot: true },
      fields: [
        defineField({ name: 'alt', title: 'Alt text', type: 'string' }),
        defineField({ name: 'caption', title: 'Caption', type: 'string' }),
      ],
    }),
    defineField({
      name: 'imageUrl',
      title: 'Cover image URL',
      type: 'url',
      group: 'content',
      description: 'Used if no image is uploaded. Leave empty to show the placeholder.',
    }),
    defineField({
      name: 'imageAlt',
      title: 'Image alt text (when using a URL)',
      type: 'string',
      group: 'content',
    }),
    defineField({
      name: 'body',
      title: 'Article body',
      type: 'array',
      group: 'content',
      description:
        'Write the article in order. Use the image button in the toolbar to insert photos anywhere — as many as the story needs. Each image can have alt text and an optional caption.',
      of: [
        ...massicSectionMembers,
        defineArrayMember({
          type: 'block',
          styles: [
            { title: 'Paragraph', value: 'normal' },
            { title: 'Heading 2', value: 'h2' },
            { title: 'Heading 3', value: 'h3' },
            { title: 'Heading 4', value: 'h4' },
            { title: 'Quote', value: 'blockquote' },
          ],
          lists: [
            { title: 'Bullet list', value: 'bullet' },
            { title: 'Numbered list', value: 'number' },
          ],
          marks: {
            decorators: [
              { title: 'Bold', value: 'strong' },
              { title: 'Italic', value: 'em' },
              { title: 'Underline', value: 'underline' },
              { title: 'Code', value: 'code' },
            ],
            annotations: [
              {
                name: 'link',
                type: 'object',
                title: 'Link',
                fields: [
                  defineField({
                    name: 'href',
                    title: 'URL',
                    type: 'string',
                    validation: (r) => r.uri({ scheme: ['http', 'https', 'mailto', 'tel'], allowRelative: true }),
                  }),
                  defineField({
                    name: 'blank',
                    title: 'Open in new tab',
                    type: 'boolean',
                    initialValue: true,
                  }),
                ],
              },
            ],
          },
        }),
        defineArrayMember({
          type: 'image',
          options: { hotspot: true },
          fields: [
            defineField({
              name: 'alt',
              title: 'Alt text',
              type: 'string',
              validation: (r) =>
                r.required().error('Alt text is required: describe the photo for accessibility and SEO.'),
            }),
            defineField({
              name: 'caption',
              title: 'Caption',
              type: 'string',
            }),
          ],
        }),
        defineArrayMember({
          type: 'object',
          name: 'table',
          title: 'Table',
          fields: [
            defineField({
              name: 'caption',
              title: 'Caption (optional)',
              type: 'string',
            }),
            defineField({
              name: 'headerRow',
              title: 'Column headers',
              type: 'array',
              of: [{ type: 'string' }],
              description: 'Add 2–6 column headers. The first column is typically the row label.',
              validation: (r) => r.min(2).max(6),
            }),
            defineField({
              name: 'rows',
              title: 'Rows',
              type: 'array',
              of: [
                {
                  type: 'object',
                  name: 'tableRow',
                  title: 'Row',
                  fields: [
                    defineField({
                      name: 'cells',
                      title: 'Cells (one per column)',
                      type: 'array',
                      of: [{ type: 'string' }],
                    }),
                  ],
                  preview: {
                    select: { cells: 'cells' },
                    prepare({ cells }: { cells?: string[] }) {
                      return { title: (cells ?? []).join(' · ') || 'Empty row' };
                    },
                  },
                },
              ],
            }),
          ],
          preview: {
            select: { caption: 'caption', headerRow: 'headerRow' },
            prepare({ caption, headerRow }: { caption?: string; headerRow?: string[] }) {
              const cols = Array.isArray(headerRow) ? headerRow.join(', ') : '';
              return { title: caption || 'Table', subtitle: cols || 'Add column headers above' };
            },
          },
        }),
        defineArrayMember({
          type: 'object',
          name: 'callout',
          title: 'Callout box',
          fields: [
            defineField({
              name: 'type',
              title: 'Type',
              type: 'string',
              options: {
                list: [
                  { title: '💡 Tip', value: 'tip' },
                  { title: 'ℹ️ Info', value: 'info' },
                  { title: '⚠️ Warning', value: 'warning' },
                  { title: '📝 Note', value: 'note' },
                ],
                layout: 'radio',
              },
              initialValue: 'tip',
              validation: (r) => r.required(),
            }),
            defineField({
              name: 'text',
              title: 'Content',
              type: 'text',
              rows: 3,
              validation: (r) => r.required(),
            }),
          ],
          preview: {
            select: { type: 'type', text: 'text' },
            prepare({ type, text }: { type?: string; text?: string }) {
              const emoji: Record<string, string> = { tip: '💡', info: 'ℹ️', warning: '⚠️', note: '📝' };
              return { title: `${emoji[type ?? ''] ?? '📝'} ${text?.substring(0, 60) ?? 'Empty callout'}` };
            },
          },
        }),
        defineArrayMember({
          type: 'object',
          name: 'ctaButton',
          title: 'CTA button',
          fields: [
            defineField({
              name: 'text',
              title: 'Button text',
              type: 'string',
              validation: (r) => r.required(),
            }),
            defineField({
              name: 'href',
              title: 'Link',
              type: 'string',
              description: 'Internal path such as /menu or a full URL.',
              validation: (r) => r.required().uri({ scheme: ['http', 'https', 'mailto', 'tel'], allowRelative: true }),
            }),
            defineField({
              name: 'variant',
              title: 'Style',
              type: 'string',
              options: {
                list: [
                  { title: 'Primary', value: 'primary' },
                  { title: 'Outline', value: 'ghost-light' },
                ],
                layout: 'radio',
              },
              initialValue: 'primary',
            }),
          ],
          preview: {
            select: { title: 'text', subtitle: 'href' },
            prepare({ title, subtitle }: { title?: string; subtitle?: string }) {
              return { title: title || 'CTA button', subtitle };
            },
          },
        }),
        defineArrayMember({
          type: 'object',
          name: 'instagramEmbed',
          title: 'Instagram post',
          fields: [
            defineField({
              name: 'permalink',
              title: 'Permalink',
              type: 'url',
              validation: (r) => r.required(),
            }),
            defineField({
              name: 'caption',
              title: 'Caption',
              type: 'string',
              description: 'Visible fallback, for example “A post shared by …”.',
              validation: (r) => r.required(),
            }),
          ],
          preview: {
            select: { title: 'caption', subtitle: 'permalink' },
            prepare({ title, subtitle }: { title?: string; subtitle?: string }) {
              return { title: title || 'Instagram post', subtitle };
            },
          },
        }),
        defineArrayMember({
          type: 'object',
          name: 'yelpEmbed',
          title: 'Yelp review',
          fields: [
            defineField({ name: 'reviewId', title: 'Review ID', type: 'string', validation: (r) => r.required() }),
            defineField({ name: 'reviewerName', title: 'Reviewer', type: 'string', validation: (r) => r.required() }),
            defineField({ name: 'reviewerUrl', title: 'Reviewer URL', type: 'url' }),
            defineField({ name: 'reviewUrl', title: 'Review URL', type: 'url', validation: (r) => r.required() }),
            defineField({ name: 'businessName', title: 'Business', type: 'string' }),
            defineField({ name: 'businessUrl', title: 'Business URL', type: 'url' }),
          ],
          preview: {
            select: { title: 'reviewerName', subtitle: 'businessName' },
            prepare({ title, subtitle }: { title?: string; subtitle?: string }) {
              return { title: title ? `${title} on Yelp` : 'Yelp review', subtitle };
            },
          },
        }),
        defineArrayMember({
          type: 'object',
          name: 'faq',
          title: 'FAQ section',
          fields: [
            defineField({
              name: 'title',
              title: 'Section title',
              type: 'string',
              initialValue: 'Frequently Asked Questions',
            }),
            defineField({
              name: 'items',
              title: 'Questions and answers',
              type: 'array',
              validation: (r) => r.required().min(1),
              of: [
                {
                  type: 'object',
                  name: 'blogFaqItem',
                  fields: [
                    defineField({
                      name: 'question',
                      title: 'Question',
                      type: 'string',
                      validation: (r) => r.required(),
                    }),
                    defineField({
                      name: 'answer',
                      title: 'Answer',
                      type: 'text',
                      rows: 4,
                      validation: (r) => r.required(),
                    }),
                  ],
                  preview: { select: { title: 'question' } },
                },
              ],
            }),
          ],
          preview: {
            select: { title: 'title', items: 'items' },
            prepare({ title, items }: { title?: string; items?: unknown[] }) {
              const count = Array.isArray(items) ? items.length : 0;
              return {
                title: title || 'Frequently Asked Questions',
                subtitle: `${count} question${count === 1 ? '' : 's'}`,
              };
            },
          },
        }),
      ],
    }),
    defineField({
      name: 'relatedPages',
      title: 'Related pages',
      type: 'array',
      group: 'related',
      description: 'Pages and services where this article should appear in Related blogs. Pick as many as you need.',
      of: [
        {
          type: 'string',
          options: {
            list: relatedPageOptions,
            layout: 'dropdown',
          },
        },
      ],
      validation: (r) => r.unique(),
    }),
  ],
  orderings: [
    {
      title: 'Publish date, newest',
      name: 'publishDateDesc',
      by: [{ field: 'publishDate', direction: 'desc' }],
    },
  ],
  preview: {
    select: { title: 'title', subtitle: 'slug.current', media: 'image', date: 'publishDate' },
    prepare({ title, subtitle, media, date }) {
      const when = date ? new Date(date).toLocaleDateString('en-US', { dateStyle: 'medium' }) : 'No date';
      return {
        title: title || 'Untitled post',
        subtitle: [subtitle ? `/blog/${subtitle}` : 'No slug', when].join(' · '),
        media,
      };
    },
  },
});
