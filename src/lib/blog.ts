import { getCollection, type CollectionEntry } from 'astro:content';
import {
  getSeriesMeta,
  kindLabels,
  projectIds,
  projectLabels,
  seriesList,
  type SeriesMeta,
} from './taxonomy';

export type BlogPost = CollectionEntry<'blog'>;
export type BlogProject = (typeof projectIds)[number];
export type BlogKind = string;

export type BlogTagSummary = {
  tag: string;
  slug: string;
  count: number;
};

export { projectLabels, kindLabels };

const tagDisplayLabels: Record<string, string> = {
  'ai-curator': 'AI Curator',
  llm: 'LLM',
  ai: 'AI',
  stl: 'STL',
  'c-plus-plus': 'C++',
  rlhf: 'RLHF',
};

export const sortBlogPosts = (posts: BlogPost[]) =>
  [...posts].sort((a, b) => b.data.date.getTime() - a.data.date.getTime());

export const getPublishedBlogPosts = async () =>
  sortBlogPosts(await getCollection('blog', ({ data }) => !data.draft));

export const getSeriesPath = (series: SeriesMeta) =>
  series.project
    ? `/projects/${series.project}/#series`
    : `/blog/series/${series.id}/`;

export const sortBlogSeriesPosts = (posts: BlogPost[]) =>
  [...posts].sort((a, b) => {
    const orderA = a.data.seriesOrder ?? Number.MAX_SAFE_INTEGER;
    const orderB = b.data.seriesOrder ?? Number.MAX_SAFE_INTEGER;

    if (orderA !== orderB) {
      return orderA - orderB;
    }

    return a.data.date.getTime() - b.data.date.getTime();
  });

export const slugifyBlogFilterValue = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replaceAll('&', ' and ')
    .replaceAll('+', ' plus ')
    .replace(/[^a-z0-9가-힣]+/gi, '-')
    .replace(/^-+|-+$/g, '');

export const getTagPath = (tag: string) =>
  `/blog/tags/${slugifyBlogFilterValue(tag)}/`;

export const getBlogTagSummaries = (posts: BlogPost[]) => {
  const tags = new Map<string, BlogTagSummary>();

  posts.forEach((post) => {
    post.data.tags.forEach((tag) => {
      const slug = slugifyBlogFilterValue(tag);

      if (!slug) {
        return;
      }

      const existing = tags.get(slug);
      const displayTag = tagDisplayLabels[slug] ?? tag;

      tags.set(slug, {
        tag: existing?.tag ?? displayTag,
        slug,
        count: (existing?.count ?? 0) + 1,
      });
    });
  });

  return [...tags.values()].sort((a, b) => {
    if (a.count !== b.count) {
      return b.count - a.count;
    }

    return a.tag.localeCompare(b.tag);
  });
};

export const filterPostsByTagSlug = (posts: BlogPost[], tagSlug: string) =>
  posts.filter((post) =>
    post.data.tags.some((tag) => slugifyBlogFilterValue(tag) === tagSlug),
  );

export const getStudyPosts = (posts: BlogPost[]) =>
  posts.filter((post) => post.data.kind === 'study' && !post.data.series);

export const getProjectPosts = (posts: BlogPost[], project: BlogProject) =>
  posts.filter((post) => post.data.project === project);

export const getSitePosts = (posts: BlogPost[]) =>
  posts.filter((post) => post.data.project === 'site');

export type BlogSeriesGroup = {
  series: SeriesMeta;
  posts: BlogPost[];
};

const getLatestDate = (posts: BlogPost[]) =>
  Math.max(...posts.map((post) => post.data.date.getTime()));

export const getSeriesGroups = (posts: BlogPost[]): BlogSeriesGroup[] =>
  seriesList
    .map((series) => ({
      series,
      posts: sortBlogSeriesPosts(
        posts.filter((post) => post.data.series === series.id),
      ),
    }))
    .filter((group) => group.posts.length > 0)
    .sort((a, b) => getLatestDate(b.posts) - getLatestDate(a.posts));

export const formatSeriesTitle = (series: string) =>
  series
    .split('-')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

export const getBlogSeriesNav = (
  post: CollectionEntry<'blog'>,
  posts: CollectionEntry<'blog'>[],
) => {
  const series = post.data.series;

  const meta = series ? getSeriesMeta(series) : undefined;
  if (!series || !meta) {
    return null;
  }

  const seriesPosts = sortBlogSeriesPosts(
    posts.filter((candidate) => candidate.data.series === series),
  );

  if (seriesPosts.length < 2) {
    return null;
  }

  const currentIndex = seriesPosts.findIndex(
    (candidate) => candidate.id === post.id,
  );

  if (currentIndex === -1) {
    return null;
  }

  return {
    title: meta.title,
    href: getSeriesPath(meta),
    current: currentIndex + 1,
    total: seriesPosts.length,
    previousPost: seriesPosts[currentIndex - 1] ?? null,
    nextPost: seriesPosts[currentIndex + 1] ?? null,
  };
};

export const formatDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}.${month}.${day}`;
};

export const getBlogPath = (post: CollectionEntry<'blog'>) =>
  `/blog/${post.id.replace(/\.md$/, '')}/`;
