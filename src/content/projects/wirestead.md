---
title: wirestead
description: TCP, UDP, Serial, UDS를 단일 C++ 비동기 인터페이스로 다루기 위한 통신 라이브러리와 설계 문서 모음입니다.
tags:
  - cpp
  - async-io
  - networking
status: active
order: 1
repo: https://github.com/wirestead/wirestead
url: https://wirestead.github.io/wirestead/
---

## 주요 기능

- Serial, TCP, UDP, UDS를 하나의 C++20 비동기 API로 다루는 크로스 플랫폼(Linux, macOS, Windows) 통신 라이브러리
- 메시지 framing, TCP TLS, Serial RS-485, UDP multicast 등 장치 통신 기능 지원
- RuntimeStats 기반 런타임 관측과 ROS 2 diagnostics 연동
- vcpkg, ROS 2 apt, PyPI 패키지 제공
