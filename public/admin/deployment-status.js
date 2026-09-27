const repo = 'jwsung91/jwsung91.github.io';
const actionsUrl = `https://github.com/${repo}/actions/workflows/deploy.yml`;

export function describeDeployment(run) {
  if (!run) return '배포 실행 기록이 없습니다.';
  const revision = `${run.head_sha.slice(0, 7)} · ${new Date(run.created_at).toLocaleString('ko-KR')}`;
  if (run.status !== 'completed') return `검사·배포 진행 중 (${revision})`;
  if (run.conclusion === 'success') return `배포 성공 (${revision})`;
  if (run.conclusion === 'cancelled')
    return `실행 취소됨 · 다음 실행을 확인하세요 (${revision})`;
  return `배포 미완료 · 실행 기록에서 실패 단계를 확인하세요 (${revision})`;
}

export function installDeploymentStatus(CMS) {
  const panel = document.createElement('details');
  panel.className = 'cms-deployment';
  const summary = document.createElement('summary');
  summary.textContent = '저장·배포 확인';
  const saved = document.createElement('p');
  saved.setAttribute('role', 'status');
  saved.textContent =
    '저장 완료 후에도 검사와 배포가 끝나야 사이트에 반영됩니다.';
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  const hint = document.createElement('p');
  hint.textContent =
    '아래 결과는 main의 최신 실행입니다. 방금 저장한 글의 반영 여부는 실행의 커밋과 변경 파일을 확인하세요. 로컬 저장은 원격 배포를 시작하지 않습니다.';
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = '최신 배포 조회';
  const link = document.createElement('a');
  link.href = actionsUrl;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = '배포 실행 기록 열기';
  button.addEventListener('click', async () => {
    button.disabled = true;
    status.textContent = '조회 중…';
    link.href = actionsUrl;
    try {
      const response = await fetch(
        `https://api.github.com/repos/${repo}/actions/workflows/deploy.yml/runs?branch=main&per_page=1`,
        { cache: 'no-store', signal: AbortSignal.timeout(10000) },
      );
      if (!response.ok) throw new Error('조회 실패');
      const { workflow_runs: runs } = await response.json();
      const run = runs?.[0];
      status.textContent = describeDeployment(run);
      if (run)
        link.href = `https://github.com/${repo}/actions/runs/${Number(run.id)}`;
    } catch {
      status.textContent =
        '배포 상태를 조회하지 못했습니다. 실행 기록에서 직접 확인하세요.';
    } finally {
      button.disabled = false;
    }
  });
  CMS.registerEventListener({
    name: 'postSave',
    handler: ({ entry }) => {
      const data = entry.get('data');
      const draft = data.get('draft') === true;
      saved.textContent = draft
        ? '초안을 저장했습니다. 초안은 사이트에 표시되지 않습니다.'
        : '저장했습니다. 사이트 반영 여부는 배포 결과를 확인하세요.';
      status.textContent = '';
      link.href = actionsUrl;
      panel.open = true;
    },
  });
  panel.append(summary, saved, button, status, link, hint);
  document.body.append(panel);
}
