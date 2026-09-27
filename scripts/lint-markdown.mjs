import { lint } from 'markdownlint-cli2/markdownlint/promise';
import fg from 'fast-glob';
import settings from '../.markdownlint-cli2.mjs';

// Article style is advisory; schemas, references and the Astro build stay strict.
const files = await fg(settings.globs, { ignore: settings.ignores });
const results = await lint({ files, config: settings.config });
let errors = 0;
for (const [file, issues] of Object.entries(results)) {
  const advisory = file.startsWith('src/content/blog/');
  for (const issue of issues) {
    console[advisory ? 'warn' : 'error'](
      `${advisory ? '⚠' : '✖'} ${file}:${issue.lineNumber} ${issue.ruleNames[0]} ${issue.ruleDescription}${issue.errorDetail ? ` (${issue.errorDetail})` : ''}`,
    );
    if (!advisory) errors++;
  }
}
if (errors) process.exitCode = 1;
else console.log('✓ Markdown checked (blog style issues are advisory)');
