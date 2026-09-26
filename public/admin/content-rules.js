// Shared by the CMS pre-save hook and the repository content check.
export const normalizeTags = (tags) =>
  Array.isArray(tags)
    ? [
        ...new Set(
          tags
            .map((tag) =>
              typeof tag === 'string' ? tag.trim().toLowerCase() : tag,
            )
            .filter((tag) => tag !== ''),
        ),
      ]
    : tags;

export const nextSourceId = (sources = []) =>
  Math.max(
    0,
    ...sources.map((source) =>
      Number.isInteger(source?.id) && source.id > 0 ? source.id : 0,
    ),
  ) + 1;

export const citationMarkdown = (id) => `[${id}](#source-${id})`;

export function validateBlogEntry(data, content = '', taxonomy) {
  const errors = [];
  const fail = (message) => errors.push(message);
  const allowedKinds = new Set(taxonomy.kinds.map((item) => item.id));
  const allowedProjects = new Set(taxonomy.projects.map((item) => item.id));
  const seriesMeta = Object.fromEntries(
    taxonomy.series.map((item) => [item.id, item]),
  );
  if (!data.title || typeof data.title !== 'string') {
    fail('title이 없습니다.');
  }

  if ('category' in data) {
    fail('category field는 더 이상 사용하지 않습니다. kind를 사용하세요.');
  }

  if ('topic' in data) {
    fail('topic field는 더 이상 사용하지 않습니다. tags를 사용하세요.');
  }

  if (!allowedKinds.has(data.kind)) {
    fail(`kind가 올바르지 않습니다: ${data.kind}`);
  }

  if (
    data.project &&
    (typeof data.project !== 'string' || !/^[a-z0-9-]+$/.test(data.project))
  ) {
    fail(
      `project는 올바른 슬러그 형식(소문자, 숫자, -)이어야 합니다: ${data.project}`,
    );
  } else if (data.project && !allowedProjects.has(data.project)) {
    fail(`project가 올바르지 않습니다: ${data.project}`);
  }

  if (
    !data.description ||
    typeof data.description !== 'string' ||
    data.description.length < 40 ||
    data.description.length > 180
  ) {
    fail('description은 40~180자 문자열이어야 합니다.');
  }

  if (data.tags !== undefined && !Array.isArray(data.tags)) {
    fail('tags는 배열이어야 합니다.');
  } else {
    const seenTags = new Set();

    for (const rawTag of data.tags ?? []) {
      const tag = typeof rawTag === 'string' ? rawTag.trim() : '';

      if (!tag) {
        fail('tags에 빈 값이 있습니다.');
        continue;
      }

      const normalized = tag.toLowerCase();

      if (tag !== normalized) {
        fail(`tag는 소문자로 작성해야 합니다: ${tag}`);
      }

      if (seenTags.has(normalized)) {
        fail(`중복 tag가 있습니다: ${tag}`);
      }

      seenTags.add(normalized);
    }
  }

  if (data.series) {
    if (!Number.isInteger(data.seriesOrder) || data.seriesOrder < 1) {
      fail('series가 있으면 양의 정수 seriesOrder가 필요합니다.');
    }

    const meta = seriesMeta[data.series];

    if (!meta) {
      fail(`series가 올바르지 않습니다: ${data.series}`);
    }

    if (meta?.project && data.project !== meta.project) {
      fail(
        `series ${data.series}는 project ${meta.project}와 함께 사용해야 합니다.`,
      );
    }
  }

  if (
    !data.series &&
    data.seriesOrder !== undefined &&
    data.seriesOrder !== null &&
    data.seriesOrder !== ''
  ) {
    fail('seriesOrder는 series가 있을 때만 사용할 수 있습니다.');
  }

  const sources = data.sources ?? [];
  const sourceIds = new Set();
  if (!Array.isArray(sources)) {
    fail('sources는 배열이어야 합니다.');
  } else {
    for (const source of sources) {
      if (!source || !Number.isInteger(source.id) || source.id < 1) {
        fail('출처 id는 양의 정수여야 합니다.');
        continue;
      }
      if (sourceIds.has(source.id))
        fail(`출처 번호가 중복됩니다: ${source.id}`);
      sourceIds.add(source.id);
      for (const key of ['title', 'publisher', 'note']) {
        if (typeof source[key] !== 'string' || !source[key].trim()) {
          const label = {
            title: '제목',
            publisher: '저자 / 발행처',
            note: '뒷받침하는 내용',
          }[key];
          fail(`출처 ${source.id}: ${label}을 입력하세요.`);
        }
      }
      try {
        const url = new URL(source.url);
        if (!['https:', 'http:'].includes(url.protocol))
          throw new Error('unsupported protocol');
      } catch {
        fail(`출처 ${source.id}의 URL은 HTTP(S) 주소여야 합니다.`);
      }
    }
  }
  // Code examples are not citations. Both backtick and tilde fences are supported.
  let fence = null;
  const prose = content
    .split('\n')
    .filter((line) => {
      const match = line.match(/^ {0,3}(`{3,}|~{3,})/);
      if (match) {
        if (!fence) fence = match[1];
        else if (match[1][0] === fence[0] && match[1].length >= fence.length)
          fence = null;
        return false;
      }
      return !fence;
    })
    .join('\n')
    .replace(/`+[^`]*`+/g, '');
  for (const citation of prose.matchAll(/\]\(#source-(\d+)\)/g)) {
    if (!sourceIds.has(Number(citation[1])))
      fail(`본문의 출처 ${citation[1]}에 해당하는 sources 항목이 없습니다.`);
  }

  return errors;
}
