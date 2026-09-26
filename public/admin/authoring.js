import {
  citationMarkdown,
  nextSourceId,
  normalizeTags,
  validateBlogEntry,
} from './content-rules.js';

const { CMS, createClass, createElement: h } = window;
const plain = (value) => value?.toJS?.() ?? value;

async function start() {
  const response = await fetch('/admin/taxonomy.json');
  if (!response.ok) throw new Error('글 분류 정보를 불러오지 못했습니다.');
  const taxonomy = await response.json();

  CMS.registerFieldType(
    'sources',
    createClass({
      getInitialState() {
        return { message: '' };
      },
      sources() {
        // Sveltia 0.221 can pass an empty array placeholder as `value` for
        // nested custom data. The documented entry prop has the full subtree.
        const sources =
          plain(this.props.entry?.getIn(['data', 'sources'])) ??
          plain(this.props.value);
        return Array.isArray(sources) ? sources : [];
      },
      update(index, key, value) {
        this.props.onChange(
          this.sources().map((source, i) =>
            i === index ? { ...source, [key]: value } : source,
          ),
        );
      },
      async copy(id) {
        const citation = citationMarkdown(id);
        try {
          await navigator.clipboard.writeText(citation);
          this.setState({
            message: `${citation} 복사됨 — 본문에 붙여 넣으세요.`,
          });
        } catch {
          this.setState({ message: `직접 복사하세요: ${citation}` });
        }
      },
      render() {
        const sources = this.sources();
        return h(
          'div',
          { className: 'cms-sources', id: this.props.forID },
          ...sources.map((source, index) =>
            h(
              'fieldset',
              { key: index },
              h('legend', {}, `출처 ${source.id || index + 1}`),
              ...[
                ['id', '번호', 'number'],
                ['title', '제목', 'text'],
                ['url', '원문 URL', 'url'],
                ['publisher', '저자 / 발행처', 'text'],
                ['note', '이 자료가 뒷받침하는 내용', 'textarea'],
              ].map(([key, label, type]) =>
                h(
                  'label',
                  { key },
                  label,
                  h(type === 'textarea' ? 'textarea' : 'input', {
                    type: type === 'textarea' ? undefined : type,
                    min: type === 'number' ? 1 : undefined,
                    step: type === 'number' ? 1 : undefined,
                    value: source[key] ?? '',
                    onChange: (event) =>
                      this.update(
                        index,
                        key,
                        type === 'number'
                          ? event.target.value === ''
                            ? ''
                            : Number(event.target.value)
                          : event.target.value,
                      ),
                  }),
                ),
              ),
              h('code', {}, citationMarkdown(source.id)),
              h(
                'button',
                {
                  type: 'button',
                  disabled: !Number.isInteger(source.id) || source.id < 1,
                  onClick: () => this.copy(source.id),
                },
                '인용 문법 복사',
              ),
              h(
                'button',
                {
                  type: 'button',
                  onClick: () => {
                    this.props.onChange(sources.filter((_, i) => i !== index));
                    this.setState({
                      message: `출처 ${source.id} 삭제됨 — 본문의 해당 인용도 확인하세요.`,
                    });
                  },
                },
                '이 출처 삭제',
              ),
            ),
          ),
          h(
            'button',
            {
              type: 'button',
              onClick: () =>
                this.props.onChange([
                  ...sources,
                  {
                    id: nextSourceId(sources),
                    title: '',
                    url: '',
                    publisher: '',
                    note: '',
                  },
                ]),
            },
            `출처 추가 (다음 번호: ${nextSourceId(sources)})`,
          ),
          h('p', { role: 'status' }, this.state.message),
        );
      },
    }),
  );

  CMS.registerPreviewStyle('/admin/authoring.css');
  CMS.registerPreviewTemplate(
    'blog',
    createClass({
      render() {
        const data = plain(this.props.entry.get('data'));
        const errors = validateBlogEntry(
          { ...data, tags: normalizeTags(data.tags) },
          data.body,
          taxonomy,
        );
        return h(
          'article',
          { className: 'cms-blog-preview' },
          h(
            'p',
            { className: 'cms-preview-status' },
            data.draft
              ? '초안 · 사이트에 표시되지 않습니다.'
              : '공개 글 · 저장 후 검증과 배포가 완료되면 반영됩니다.',
          ),
          h(
            'p',
            {},
            '이 화면은 본문 확인용입니다. 수식·도표·출처 툴팁은 실제 페이지에서 확인하세요.',
          ),
          errors.length
            ? h(
                'aside',
                { 'aria-label': '저장 전 확인' },
                h('strong', {}, '저장 전 확인'),
                h(
                  'ul',
                  {},
                  ...errors.map((message) =>
                    h('li', { key: message }, message),
                  ),
                ),
              )
            : null,
          h('h1', {}, data.title),
          h('p', {}, data.description),
          this.props.widgetFor('body'),
          (data.sources?.length ?? 0) > 0
            ? h(
                'section',
                { 'aria-label': '출처' },
                h('h2', {}, '출처'),
                ...data.sources.map((source, index) =>
                  h(
                    'p',
                    { key: index, id: `source-${source.id}` },
                    h('strong', {}, `[${source.id}] ${source.title}`),
                    h('br'),
                    `${source.publisher} — ${source.note}`,
                    /^https?:\/\//i.test(source.url ?? '')
                      ? h(
                          'a',
                          {
                            href: source.url,
                            target: '_blank',
                            rel: 'noopener noreferrer',
                          },
                          ' 원문 보기',
                        )
                      : null,
                  ),
                ),
              )
            : null,
        );
      },
    }),
  );

  CMS.registerEventListener({
    name: 'preSave',
    handler: ({ entry }) => {
      if (entry.get('collection') !== 'blog') return entry;
      const data = plain(entry.get('data'));
      const tags = normalizeTags(data.tags);
      const errors = validateBlogEntry({ ...data, tags }, data.body, taxonomy);
      // Existing file dates form part of the public URL; don't silently rename them.
      const fileDate = entry
        .get('path')
        ?.split('/')
        .pop()
        ?.match(/^(\d{4}-\d{2}-\d{2})-/)?.[1];
      const date =
        data.date instanceof Date
          ? data.date.toISOString().slice(0, 10)
          : String(data.date ?? '').slice(0, 10);
      if (!entry.get('newRecord') && fileDate && date !== fileDate) {
        errors.push(
          '작성일을 바꾸면 글 주소가 변경됩니다. 내용 수정에는 수정일을 사용하세요.',
        );
      }
      if (errors.length) {
        const message = `저장하지 않았습니다. 다음 항목을 확인하세요.\n\n${errors.join('\n')}`;
        window.alert(message);
        throw new Error(message);
      }
      return tags === undefined ? entry : entry.setIn(['data', 'tags'], tags);
    },
  });

  const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  CMS.init({
    config: local
      ? { site_url: location.origin, display_url: location.origin }
      : {},
  });
}

start().catch((error) => {
  const message = document.createElement('p');
  message.setAttribute('role', 'alert');
  message.textContent = `작성 도구를 시작하지 못했습니다. 새로고침해 주세요. ${error.message}`;
  document.body.append(message);
  console.error(error);
});
