import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';
import { kindIds, projectIds, seriesIds } from './lib/taxonomy';
import taxonomy from './data/taxonomy.json';
import { validateBlogEntry } from '../public/admin/content-rules.js';

const emptyToUndefined = (value: unknown) =>
  value === '' || value === null ? undefined : value;

const optionalDate = z.preprocess(emptyToUndefined, z.coerce.date().optional());

const optionalPositiveInt = z.preprocess((value) => {
  if (value === '' || value === null || value === undefined) {
    return undefined;
  }

  return Number(value);
}, z.number().int().positive().optional());

const projects = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    status: z.enum(['active', 'archived', 'wip']),
    repo: z.string().url().optional(),
    url: z.string().url().optional(),
    tags: z.array(z.string()).default([]),
    order: z.number().default(99),
  }),
});

const sourceSchema = z.object({
  id: z.number().int().positive(),
  title: z.string().trim().min(1),
  url: z
    .string()
    .url()
    .refine((value) => /^https?:\/\//i.test(value)),
  publisher: z.string().trim().min(1),
  note: z.string().trim().min(1),
});

// Incomplete draft metadata stays in Markdown. Only the rendered draft gets
// fallbacks and complete, safe sources; publishing still requires every field.
const blog = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/blog' }),
  schema: z
    .object({
      title: z.string().trim().min(1),
      date: z.coerce.date(),
      updatedAt: optionalDate,
      updateNote: z.preprocess(emptyToUndefined, z.string().optional()),
      sources: z
        .array(
          z.object({
            id: optionalPositiveInt,
            title: z.string().default(''),
            url: z.string().default(''),
            publisher: z.string().default(''),
            note: z.string().default(''),
          }),
        )
        .default([]),
      project: z.preprocess(emptyToUndefined, z.enum(projectIds).optional()),
      kind: z.preprocess(emptyToUndefined, z.enum(kindIds).optional()),
      tags: z.array(z.string()).default([]),
      description: z.string().default(''),
      series: z.preprocess(emptyToUndefined, z.enum(seriesIds).optional()),
      seriesOrder: optionalPositiveInt,
      draft: z.boolean().default(false),
    })
    .superRefine((data, ctx) => {
      for (const message of validateBlogEntry(data, '', taxonomy, {
        checkBody: false,
      })) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message });
      }
    })
    .transform((data) => ({
      ...data,
      kind: data.kind ?? 'note',
      sources: data.sources.filter(
        (source): source is z.infer<typeof sourceSchema> =>
          sourceSchema.safeParse(source).success,
      ),
    })),
});

const about = defineCollection({
  loader: glob({ pattern: 'about.md', base: './src/content' }),
  schema: z.object({
    title: z.string().default('About'),
  }),
});

const experience = defineCollection({
  loader: glob({ pattern: 'experience.md', base: './src/content' }),
  schema: z.object({
    title: z.string().default('Experience'),
  }),
});

export const collections = { projects, blog, about, experience };
