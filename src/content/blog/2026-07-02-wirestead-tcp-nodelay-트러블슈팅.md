---
title: 'TCP_NODELAY 트러블슈팅'
date: 2026-07-02
project: wirestead
kind: devlog
tags:
  - wirestead
  - cpp
  - tcp
  - latency
  - benchmarking
description: TCP payload 4096B 이상에서 관찰한 약 44ms 지연을 바탕으로 Nagle과 delayed ACK의 상호작용을 의심하고, TCP 기본값을 변경한 판단과 남은 검증을 정리했다.
draft: false
updatedAt: 2026-09-26
updateNote: 관찰한 수치와 원인 가설을 구분하고, 테스트 통과가 지연 개선을 입증하지 않는다는 점과 추가 검증 항목을 정리했습니다.
sources:
  - id: 1
    title: 'RFC 1122 — TCP: When to Send an ACK Segment'
    url: 'https://www.rfc-editor.org/rfc/rfc1122.html#section-4.2.3.2'
    publisher: 'IETF · RFC 1122 §4.2.3.2'
    note: 'Delayed ACK의 동작 규정을 확인하는 자료입니다. 이 글의 44ms 측정값을 검증하는 자료는 아닙니다.'
  - id: 2
    title: 'RFC 1122 — TCP: When to Send Data'
    url: 'https://www.rfc-editor.org/rfc/rfc1122.html#section-4.2.3.4'
    publisher: 'IETF · RFC 1122 §4.2.3.4'
    note: 'Nagle 알고리즘과 애플리케이션에서 비활성화할 수 있어야 한다는 요구를 설명합니다.'
---

## 관찰: 4096B 이상에서 p50이 약 44ms로 증가했다

wirestead v0.8.2의 TCP 벤치마크 기록에서는 payload가 `4096B` 이상일 때 p50 latency가 약 `44ms`로 증가했다. 당시에는 Nagle 알고리즘과 delayed ACK의 상호작용을 의심했고, 요청-응답 통신을 고려해 `tcp_no_delay` 기본값을 `true`로 바꿨다.

다만 이 글에 남아 있는 자료만으로 원인이나 개선 폭을 확정할 수는 없다. 통신 경로, OS·커널, 원시 측정 로그와 동일 조건의 수정 후 비교 결과가 빠져 있다. 아래는 당시 관찰과 설계 판단을 구분해서 정리한 기록이다.

| payload (B) | p50 (µs) |
| ----------- | -------- |
| 64          | 131      |
| 256         | 122      |
| 1024        | 124      |
| 4096        | 43997    |
| 16384       | 43994    |
| 65536       | 43983    |

이 표에서 확인할 점은 `1024B`와 `4096B` 사이의 큰 지연 차이다. 당시 메모에는 크기별 10000회 반복에서 같은 패턴이 관찰됐다고 적혀 있지만, 개별 샘플 로그는 이 글에 첨부되어 있지 않다. p50만으로 모든 요청이 같은 지연을 겪었다고 판단할 수는 없다.

## 가설: Nagle과 delayed ACK이 함께 영향을 주었을 수 있다

Nagle 알고리즘은 확인 응답을 받지 못한 데이터가 있을 때 작은 전송을 보류할 수 있다. 수신 측이 ACK을 지연하면 다음 작은 전송이 더 기다리는 상황이 생길 수 있다. RFC 1122는 두 동작의 규정과 Nagle을 비활성화할 수 있어야 한다는 요구를 설명한다. [1](#source-1) [2](#source-2)

```mermaid
sequenceDiagram
    participant C as 송신 측
    participant S as 수신 측
    C->>S: 데이터 전송
    Note over S: ACK 지연
    Note over C: 미확인 데이터가 있어 다음 작은 전송을 보류할 수 있음
    S-->>C: ACK 전송
    C->>S: 대기하던 데이터 전송
```

이 그림은 두 동작이 영향을 줄 수 있는 개념적 순서다. 당시 패킷을 관찰해 복원한 타임라인은 아니다.

`44ms`라는 수치와 payload 경계는 조사할 단서였지만, 이 둘만으로 원인을 확정하기는 어렵다. 애플리케이션의 쓰기 단위, 실제 TCP segment 구성, ACK 시점을 함께 확인해야 한다. `4096B`부터 반드시 특정 segment 분할이나 지연이 발생한다고 일반화하지 않는다.

## 확인한 설정: config와 wrapper builder의 기본값이 모두 false였다

당시 코드에서 확인한 `tcp_no_delay` 기본값은 다음과 같았다.

```cpp
// wirestead/config/tcp_client_config.hpp
bool tcp_no_delay = false;

// wirestead/config/tcp_server_config.hpp
bool tcp_no_delay = false;

// wirestead/wrapper/tcp_client/tcp_client.cc
bool tcp_no_delay_ = false;

// wirestead/wrapper/tcp_server/tcp_server.cc
std::atomic<bool> tcp_no_delay_{false};
```

사용자 진입점은 config 직접 사용과 wrapper builder 사용 두 가지였다. config만 바꾸면 builder의 별도 기본값 때문에 사용 경로에 따라 설정이 달라질 수 있어, 두 경로를 함께 수정할 필요가 있었다.

이 설정은 Nagle이 활성화될 수 있다는 근거다. 측정한 지연의 원인까지 입증하는 자료는 아니다.

## 선택: 요청-응답 통신을 고려해 라이브러리 기본값을 바꿨다

| 선택지                                    | 기대 효과                                           | 감수할 점                                        |
| ----------------------------------------- | --------------------------------------------------- | ------------------------------------------------ |
| 벤치마크에서만 `.tcp_no_delay(true)` 사용 | 해당 실험에서 설정 차이를 비교할 수 있음            | 일반 사용 경로의 기본값은 유지됨                 |
| 라이브러리 기본값을 `true`로 변경         | 별도 설정 없이 Nagle에 의한 전송 보류를 피하도록 함 | 작은 전송의 병합이 줄어 패킷 수가 늘어날 수 있음 |

당시에는 wirestead의 주 사용처를 요청-응답, 제어 메시지, IPC성 통신으로 보고 두 번째 방법을 선택했다. 사용자가 저지연 옵션을 매번 설정하는 부담을 줄이려는 판단이었다.

이 선택이 모든 workload에서 유리하다는 뜻은 아니다. 처리량이나 패킷 수가 중요한 환경에서는 애플리케이션의 쓰기 방식과 함께 두 설정을 비교해야 한다. `tcp_no_delay = true` 자체가 일정한 응답 시간을 보장하지도 않는다.

## 변경: 두 진입점의 기본값과 관련 테스트를 맞췄다

| 대상                                 | 변경 내용                                         |
| ------------------------------------ | ------------------------------------------------- |
| `TcpClientConfig`, `TcpServerConfig` | `tcp_no_delay` 기본값을 `false`에서 `true`로 변경 |
| TCP client/server wrapper builder    | 내부 기본값을 `true`로 변경                       |
| 기존 테스트                          | 기본값이 `false`라고 가정하던 기대값 수정         |

핵심은 사용자에게 노출된 설정의 기본값을 모든 진입점에서 일치시키는 것이었다. 위 코드 경로와 변경 내용은 작성 당시의 기록이며, 현재 API를 사용할 때는 해당 버전의 문서를 함께 확인해야 한다.

## 검증: 회귀 테스트 통과와 성능 확인은 별개다

당시 기록상 `./scripts/verify.sh`로 포맷, 빌드, 유닛 테스트와 통합 테스트를 실행했고 전체 665개 테스트가 통과했다. 이는 회귀 검사 결과이며, 지연이 얼마나 줄었는지를 보여주는 벤치마크 결과는 아니다.

원인과 개선 폭을 확인하려면 다음 자료가 필요하다.

- 사용한 버전·커밋, OS·커널, 통신 경로와 실행 명령
- 애플리케이션의 쓰기 크기와 횟수, 실제 segment와 ACK 시점
- 같은 조건에서 `tcp_no_delay = false`와 `true`를 비교한 원시 로그
- p50뿐 아니라 지연 분포와 패킷 수의 변화

이 자료는 아직 보충되지 않았다. 현재 남길 수 있는 결론은 지연 패턴을 계기로 TCP 기본값을 재검토했고, config와 builder의 설정을 함께 변경했다는 것이다.
