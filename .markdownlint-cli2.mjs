import fs from 'node:fs';
import fg from 'fast-glob';
import matter from 'gray-matter';

// Unfinished draft prose is checked when it becomes public.
const drafts = fg
  .sync('src/content/blog/**/*.md')
  .filter((file) => matter(fs.readFileSync(file, 'utf8')).data.draft === true);

export default {
  config: {
    default: true,
    MD013: false,
    MD033: false,
    MD041: false,
    MD025: false,
    MD024: {
      siblings_only: true,
    },
    MD060: false,
    MD051: {
      ignored_pattern: '^source-[1-9][0-9]*$',
    },
  },
  globs: ['src/content/**/*.md', 'README.md', 'docs/**/*.md'],
  ignores: ['node_modules/**', 'dist/**', '.astro/**', ...drafts],
};
