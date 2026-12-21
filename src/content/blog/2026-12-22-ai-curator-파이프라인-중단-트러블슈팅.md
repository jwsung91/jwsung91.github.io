---
title: '데일리 리포트가 한 달 멈춘 이유'
date: 2026-12-22
project: ai-curator
kind: devlog
tags:
  - ai-curator
  - github-actions
  - gemini
  - dependency
  - ci
description: 버전을 고정하지 않은 SDK가 메이저 업데이트되면서 AI Curator의 리포트 발행이 한 달간 멈춘 원인과, 실제 API 호출을 PR 검증에 넣어 재발을 막은 과정을 정리했다.
draft: false
sources:
  - id: 1
    title: 'google-genai 3.0.0 릴리스 노트'
    url: 'https://newreleases.io/project/pypi/google-genai/release/3.0.0'
    publisher: 'NewReleases.io · PyPI 릴리스'
    note: 'Gemini Developer API의 기본 버전이 v1beta에서 v1으로 바뀌었고, api_version으로 직접 지정할 수 있다는 내용을 확인하는 자료입니다.'
  - id: 2
    title: 'fix: restore daily pipeline and gate dependency upgrades behind CI'
    url: 'https://github.com/jwsung91/ai-curator/pull/37'
    publisher: 'jwsung91/ai-curator · PR 37'
    note: '이 글에서 설명하는 복구와 재발 방지 변경을 담은 PR입니다.'
  - id: 3
    title: 'fix: 리포트가 실제로 생성됐을 때만 발행 알림 보내기'
    url: 'https://github.com/jwsung91/ai-curator/pull/42'
    publisher: 'jwsung91/ai-curator · PR 42'
    note: '만들어지지 않은 리포트의 알림이 나가던 문제를 수정한 후속 PR입니다.'
---

[AI Curator](https://jwsung91.github.io/ai-curator/)는 평일마다 기술 소식을 모아 요약하는 리포트를 자동으로 발행한다. 이 리포트가 2026년 11월 6일을 끝으로 멈췄고, 12월 7일에야 다시 나왔다. 그사이 파이프라인 코드는 바뀌지 않았다.

## 증상: 코드를 바꾸지 않았는데 모든 생성이 404로 실패했다

첫 실패는 11월 7일 토요일의 위클리 실행이었다. 이후 12월 4일까지 데일리 실행 20번이 모두 실패했다. 로그에 남은 오류는 처음부터 끝까지 같았다.

```text
404 NOT_FOUND. models/gemini-flash-latest is not found for API version v1,
or is not supported for generateContent.
```

소식 수집은 정상이었고, Gemini에 요약을 요청하는 단계에서 멈췄다.

## 원인: SDK의 기본 API 버전이 바뀌었다

마지막 성공과 첫 실패의 설치 로그를 비교하면 달라진 지점이 보인다.

| 실행          | 설치된 `google-genai` | 결과 |
| ------------- | --------------------- | ---- |
| 11월 6일 (금) | 2.34.0                | 성공 |
| 11월 7일 (토) | 3.0.0                 | 404  |

`requirements.txt`에는 패키지 이름만 있고 버전이 없었다. 그래서 실행할 때마다 최신 버전이 설치됐고, 3.0.0도 공개 직후 그대로 들어왔다.

3.0.0은 Gemini Developer API의 기본 버전을 `v1beta`에서 `v1`으로 바꿨다. [1](#source-1) 파이프라인은 API 버전을 지정하지 않았으므로 요청이 `v1`으로 향했고, 사용하던 모델 별칭 `gemini-flash-latest`는 그곳에서 찾을 수 없었다.

정리하면 세 가지를 외부에 맡겨 둔 상태였다.

- **SDK 버전:** 고정하지 않아 메이저 업데이트가 자동으로 들어왔다.
- **API 버전:** SDK의 기본값을 그대로 따랐다.
- **모델:** 가리키는 대상이 바뀔 수 있는 별칭을 썼다.

## 테스트와 알림은 왜 신호가 되지 못했나

### 단위 테스트는 실제 요청을 보내지 않았다

단위 테스트는 `google-genai`를 가짜 객체로 대체한다. 프롬프트와 인용 처리 로직은 확인할 수 있지만, SDK가 어느 API로 요청을 보내는지는 확인할 수 없다. 실제 호출을 처음 해 보는 곳이 운영 중인 예약 실행이었다.

### 토요일에는 리포트 없이도 성공으로 표시됐다

실행 기록을 다시 보니 더 불편한 사실이 있었다. 11월 14일부터 12월 5일까지 토요일 실행 4번은 모두 초록색이었다.

위클리 파이프라인은 그 주의 데일리가 3개보다 적으면 생성을 건너뛴다. 데일리가 하나도 없었으니 건너뛴 것은 맞지만, 이때 정상 종료 코드를 반환했다.

```text
⚠️  Only 0 daily reports found (minimum 3). Skipping.
```

당시 알림 단계는 앞 단계가 성공했는지만 확인했다. 그 결과 만들어지지도 않은 위클리의 발행 알림이 4주 연속 올라갔다. **실패는 빨간색이었지만, 매주 한 번은 정상처럼 보이는 신호가 섞여 있었다.**

## 수정: 한 줄로 복구하고, 바뀔 수 있는 값을 고정했다

복구에 필요한 변경은 API 버전을 명시하는 것이었다.

```python
API_VERSION = 'v1beta'

genai.Client(
    api_key=key,
    http_options=types.HttpOptions(api_version=API_VERSION, timeout=TIMEOUT_MS),
)
```

여기서 끝내면 다음 업데이트에서 같은 일이 반복될 수 있다. 그래서 외부에 맡겨 두었던 값을 모두 저장소 안으로 가져왔다. [2](#source-2)

| 대상      | 이전                  | 이후                                   |
| --------- | --------------------- | -------------------------------------- |
| SDK 버전  | 실행할 때마다 최신    | `pip-compile`로 전체 의존성 고정       |
| API 버전  | SDK 기본값            | 코드에 `v1beta` 명시                   |
| 모델      | `gemini-flash-latest` | 9월 평가에서 실제로 응답한 모델로 고정 |
| 설정 위치 | 파이프라인 코드 안    | `gemini_client.py` 한 곳에서 관리      |

## 재발 방지: 업데이트는 실제 호출을 통과해야 들어온다

버전을 고정하기만 하면 의존성이 점점 낡는다. 업데이트를 막는 대신, 예약 실행이 아니라 PR에서 먼저 실패하도록 경로를 바꿨다.

```mermaid
flowchart LR
  A[Dependabot PR] --> B[테스트와 사이트 빌드]
  A --> C[Gemini 스모크 테스트]
  B --> D{모두 통과}
  C --> D
  D -->|예| E[자동 머지]
  D -->|아니오| F[머지 중단]
```

스모크 테스트는 설정된 모델마다 작은 JSON 요청을 한 번 보낸다. 중요한 점은 파이프라인과 같은 `gemini_client.py`를 쓴다는 것이다. 별도의 설정으로 호출하면 테스트는 통과하고 운영은 실패하는 상황이 다시 생길 수 있다.

기존의 자동 머지 워크플로는 테스트 결과를 확인하지 않았기 때문에 삭제했다. 이제 자동 머지는 테스트, 빌드, 스모크 테스트가 모두 성공한 뒤에만 실행된다.

## 결과와 남은 일

수정을 반영한 12월 7일부터 데일리가 다시 발행됐고, 12월 12일에는 위클리도 나왔다. 멈춘 기간의 리포트는 소급해서 만들지 않았다.

복구 직후 열린 첫 Python 의존성 PR은 스모크 테스트에서 막혔다. SDK 문제가 아니라 Dependabot용 API 키가 등록되지 않은 탓이었다. 검증할 수 없으면 머지하지 않는다는 방향으로는 의도대로 동작한 셈이다.

잘못된 발행 알림은 이 글을 정리하면서 별도 PR로 고쳤다. [3](#source-3) 이제 알림은 종료 코드가 아니라 리포트가 실제로 저장됐는지를 기준으로 보낸다. 위클리를 건너뛴 실행에는 경고도 표시한다.

아직 남은 문제도 있다. 스모크 테스트는 PR에서만 실행된다. 의존성이 그대로인데 API나 모델 쪽이 바뀌는 경우는 여전히 예약 실행에서 처음 드러난다.

## 정리

이번 일에서 남긴 기준은 세 가지다.

1. 자동으로 실행되는 작업일수록 의존성, API 버전, 모델을 명시적으로 고정한다.
2. 외부 서비스를 가짜로 대체한 테스트가 있다면, 실제로 호출하는 작은 테스트도 하나 둔다.
3. 성공 여부는 프로세스가 끝났는지가 아니라 결과물이 나왔는지로 판단한다.
