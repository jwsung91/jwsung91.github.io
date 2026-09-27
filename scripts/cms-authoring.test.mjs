import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import { writingTemplates } from '../public/admin/writing-templates.js';
import { load } from 'js-yaml';
import {
  citationMarkdown,
  nextSourceId,
  normalizeTags,
  validateBlogEntry,
} from '../public/admin/content-rules.js';

const taxonomy = JSON.parse(fs.readFileSync('src/data/taxonomy.json', 'utf8'));
const valid = {
  title: '검증 예시',
  body: '검증할 본문입니다.',
  date: '2026-09-26',
  kind: 'note',
  description:
    '작성 중 입력하는 선택 항목과 출처의 유효성을 저장 전에 확인하는 예제입니다.',
};
const source = {
  id: 3,
  title: '자료 제목',
  url: 'https://example.org/paper',
  publisher: '작성자',
  note: '본문의 설명을 뒷받침하는 자료입니다.',
};
const validate = (data = {}, body = valid.body) =>
  validateBlogEntry({ ...valid, ...data }, body, taxonomy);

test('optional tags can be omitted; malformed types still fail', () => {
  assert.deepEqual(validate(), []);
  assert.deepEqual(validate({ tags: [] }), []);
  assert.ok(validate({ tags: 'cpp' }).length);
  assert.ok(validate({ tags: null }).length);
});

test('CMS tag normalization preserves unique meaningful tags', () => {
  assert.deepEqual(normalizeTags([' C++ ', 'ROS2', 'ros2', '', '  ', '로봇']), [
    'c++',
    'ros2',
    '로봇',
  ]);
  assert.equal(normalizeTags(undefined), undefined);
  assert.ok(validate({ tags: normalizeTags([123]) }).length);
});

test('series requires a positive order and the matching project', () => {
  assert.deepEqual(validate({ seriesOrder: '' }), []);
  assert.deepEqual(validate({ seriesOrder: null }), []);
  assert.ok(validate({ series: 'wirestead-design' }).length);
  assert.ok(validate({ seriesOrder: 1 }).length);
  assert.ok(
    validate({
      series: 'wirestead-design',
      seriesOrder: 0,
      project: 'wirestead',
    }).length,
  );
  assert.ok(validate({ series: 'wirestead-design', seriesOrder: 1 }).length);
  assert.deepEqual(
    validate({
      series: 'wirestead-design',
      seriesOrder: 1,
      project: 'wirestead',
    }),
    [],
  );
});

test('source validation rejects missing metadata, duplicates and unsafe URLs', () => {
  assert.deepEqual(validate({ sources: [source] }, '[3](#source-3)'), []);
  assert.ok(
    validate({ sources: [source, source] }).some((error) =>
      error.includes('중복'),
    ),
  );
  assert.ok(
    validate({ sources: [{ ...source, url: 'javascript:alert(1)' }] }).length,
  );
  assert.ok(validate({ sources: [{ ...source, note: ' ' }] }).length);
  assert.ok(validate({ sources: [{ ...source, id: 0 }] }).length);
  assert.ok(validate({ sources: [source] }, '[4](#source-4)').length);
});

test('citation examples inside code do not require registered sources', () => {
  assert.deepEqual(
    validate(
      {},
      '`[1](#source-1)`\n```md\n[2](#source-2)\n```\n~~~md\n[3](#source-3)\n~~~',
    ),
    [],
  );
  assert.ok(validate({}, '```md\n[1](#source-1)\n```\n[2](#source-2)').length);
});

test('new source numbers do not renumber existing references', () => {
  const sources = [{ id: 8 }, { id: 2 }];
  assert.equal(nextSourceId(sources), 9);
  assert.deepEqual(sources, [{ id: 8 }, { id: 2 }]);
  assert.equal(nextSourceId(), 1);
  assert.equal(citationMarkdown(8), '[8](#source-8)');
});

test('new entries default to draft and use the complete slug for previews', () => {
  const config = load(fs.readFileSync('public/admin/config.yml', 'utf8'));
  const blog = config.collections.find(({ name }) => name === 'blog');
  assert.equal(blog.fields.find(({ name }) => name === 'draft').default, true);
  assert.equal(blog.preview_path, 'blog/{{slug}}/');
});

// Exercise the actual registered hook without contacting GitHub or saving a file.
async function getCmsExtensions() {
  let hook;
  let sourcesControl;
  const code = fs
    .readFileSync('public/admin/authoring.js', 'utf8')
    .replace(/^import[\s\S]*?from '[^']+';/gm, '');
  const context = {
    installDeploymentStatus() {},
    writingTemplates,
    citationMarkdown,
    nextSourceId,
    normalizeTags,
    validateBlogEntry,
    fetch: async () => ({ ok: true, json: async () => taxonomy }),
    location: { hostname: 'localhost', origin: 'http://localhost:4321' },
    console,
    window: {
      createClass: (definition) => definition,
      createElement: () => {},
      alert: () => {},
      CMS: {
        registerFieldType(name, control) {
          if (name === 'sources') sourcesControl = control;
        },
        registerPreviewStyle() {},
        registerPreviewTemplate() {},
        registerEventListener({ handler }) {
          hook = handler;
        },
        init() {},
      },
    },
  };
  vm.runInNewContext(code, context);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(typeof hook, 'function');
  return { hook, sourcesControl };
}

function entry(data, { collection = 'blog', newRecord = false } = {}) {
  return {
    get(key) {
      return {
        data: { toJS: () => data },
        collection,
        newRecord,
        path: 'src/content/blog/2026-09-26-example.md',
      }[key];
    },
    deleteIn(path) {
      delete data[path.at(-1)];
      return this;
    },
    setIn(path, value) {
      return { ...data, [path.at(-1)]: value };
    },
  };
}

test('preSave rejects invalid references before persistence and normalizes tags', async () => {
  const { hook } = await getCmsExtensions();
  assert.throws(
    () => hook({ entry: entry({ ...valid, body: '[1](#source-1)' }) }),
    /해당하는 sources/,
  );
  const result = hook({ entry: entry({ ...valid, tags: [' ROS2 ', 'ros2'] }) });
  assert.deepEqual(result.tags, ['ros2']);
});

test('preSave protects existing dated URLs and leaves other collections alone', async () => {
  const { hook } = await getCmsExtensions();
  assert.throws(
    () => hook({ entry: entry({ ...valid, date: '2026-09-27' }) }),
    /글 주소/,
  );
  assert.doesNotThrow(() =>
    hook({
      entry: entry({ ...valid, date: '2026-09-27' }, { newRecord: true }),
    }),
  );
  const about = entry({}, { collection: 'about' });
  assert.equal(hook({ entry: about }), about);
});

test('source control reads the full entry when Sveltia passes an empty array placeholder', async () => {
  const { sourcesControl } = await getCmsExtensions();
  const instance = {
    props: { value: [], entry: { getIn: () => ({ toJS: () => [source] }) } },
  };
  assert.deepEqual(sourcesControl.sources.call(instance), [source]);
  assert.equal(sourcesControl.sources.call({ props: { value: '' } }).length, 0);
});

test('a minimal draft can be saved but cannot be published unchanged', () => {
  const draft = { title: '메모', date: '2026-09-26', draft: true };
  assert.deepEqual(validateBlogEntry(draft, '생각을 적는 중', taxonomy), []);
  const errors = validateBlogEntry(draft, '생각을 적는 중', taxonomy, {
    publishing: true,
  });
  assert.ok(errors.some((error) => error.includes('요약')));
  assert.ok(errors.some((error) => error.includes('글의 성격')));
  assert.ok(validate({ draft: false }, '').length);
});

test('unfinished draft sources and series can be completed later', () => {
  const draft = {
    draft: true,
    sources: [{ id: 1, url: 'https://' }],
    series: 'llm-core',
    seriesOrder: '',
  };
  assert.deepEqual(validate(draft, '[2](#source-2)'), []);
  assert.ok(validate({ ...draft, draft: false }, '[2](#source-2)').length);
  assert.ok(validate({ draft: true, title: '   ' }).length);
  assert.ok(validate({ draft: true, date: 'invalid' }).length);
});

test('major update descriptions require a date when publishing', () => {
  assert.ok(
    validate({ updateNote: '설명 보완' }).some((error) =>
      error.includes('수정일'),
    ),
  );
  assert.deepEqual(validate({ draft: true, updateNote: '보완 예정' }), []);
  assert.deepEqual(
    validate({ updateNote: '설명 보완', updatedAt: '2026-09-26' }),
    [],
  );
});

test('templates provide distinct optional outlines without invented results', () => {
  assert.equal(new Set(writingTemplates.map(({ id }) => id)).size, 4);
  assert.ok(
    writingTemplates.every(
      ({ body }) => body.startsWith('## ') && body.includes('<!--'),
    ),
  );
});

test('preSave strips the writing helper and enforces publishing checks on transition', async () => {
  const { hook } = await getCmsExtensions();
  const data = {
    title: '메모',
    date: '2026-09-26',
    draft: true,
    writingGuide: '',
  };
  assert.doesNotThrow(() => hook({ entry: entry(data) }));
  assert.equal('writingGuide' in data, false);
  assert.throws(
    () => hook({ entry: entry({ ...data, draft: false }) }),
    /요약/,
  );
});

test('unsupported prose is rejected before publishing but code examples and drafts are allowed', () => {
  assert.ok(
    validate({}, '설명\n{: .prompt-info }').some((e) => e.includes('Jekyll')),
  );
  assert.deepEqual(validate({ draft: true }, '설명\n{: .prompt-info }'), []);
  assert.deepEqual(validate({}, '```md\n{: .prompt-info }\n```'), []);
  assert.ok(
    validate({ updatedAt: 'not-a-date' }).some((e) => e.includes('수정일')),
  );
});
