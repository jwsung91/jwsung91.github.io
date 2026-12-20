---
title: About
---

# About

2018년부터 로보틱스 플랫폼 소프트웨어를 설계해 온 엔지니어입니다. 복잡도가 높은 시스템을 구조적으로 풀어내는 과정에서 소프트웨어 아키텍처의 중요성을 체감해 왔고, 도메인 전문가를 넘어 시스템 전체를 설계하는 아키텍트로 성장하는 것을 목표로 하고 있습니다.

모듈 간 의존성을 분리하고 인터페이스를 일관되게 추상화하여 시스템 복잡도를 낮추는 것을 중요하게 생각합니다. 로우레벨 비동기 I/O부터 고수준 임무 관리까지, 확장 가능하고 일관된 소프트웨어 구조를 설계해 왔습니다.

---

## Key Expertise

- **AMR Platform Architecture:** HW/SW 인터페이스 표준화 및 모듈형 시스템 구조 설계
- **Mission Management & Integration:** 관제 시스템 연동 API 설계 및 이기종 설비 인터페이스 통합
- **Robust Communication:** C++, ROS 2 기반의 신뢰성 있는 비동기 통신 시스템 및 미들웨어 최적화

---

## Professional Experience

**Staff Engineer** — Samsung Electronics  
2022 – Present

- AMR 플랫폼의 HW/SW 인터페이스 표준화 및 모듈형 소프트웨어 아키텍처 설계
- 서비스 로봇 및 산업용 AMR의 모듈형 HW/SW 통합 아키텍처 설계
- 로봇 안전 시스템 설계 및 구현

**Robotics Software Engineer** — LG Electronics  
2018 – 2022

- LG CLOi 서비스 로봇 플랫폼 핵심 모듈 개발 및 HW/SW 통합 설계
- 서비스 로봇 양산화를 위한 시스템 안정화 및 소프트웨어 최적화
- 로봇 안전 시스템 설계 및 기능 구현

> **전체 경력 및 상세 프로젝트 성과는 [LinkedIn](https://www.linkedin.com/in/jwsung91/)에서 확인하실 수 있습니다.**

---

## Open Source Projects

**[wirestead](https://github.com/wirestead/wirestead)** — Author / Maintainer  
2025 – Present

- Serial, TCP, UDP, UDS를 하나의 C++20 비동기 API로 다루는 크로스 플랫폼(Linux, macOS, Windows) 통신 라이브러리
- 메시지 framing, TCP TLS, Serial RS-485, UDP multicast 등 장치 통신 기능 지원
- RuntimeStats 기반 런타임 관측과 ROS 2 diagnostics 연동
- vcpkg, ROS 2 apt, PyPI 패키지 제공

**[platmon](https://github.com/platmon/platmon)** — Author / Maintainer  
2026 – Present

- Jetson, Raspberry Pi 등 Linux 보드와 Windows 11 PC를 위한 단일 정적 바이너리 경량 디바이스 모니터
- 백그라운드 서비스 하나가 수집한 스냅샷을 터미널, 웹 대시보드, 트레이, HTTP API로 제공
- CPU, GPU/NPU, 메모리, PSI, 네트워크, 디스크, 온도, 전력 레일, 팬, 전원 모드 측정
- APT·RPM 패키지와 Windows 설치 프로그램 제공, platmon-hub로 여러 장치 통합 모니터링

---

## 개발 노트

- [wirestead 설계 배경](/blog/2026-05-31-wirestead-설계-배경/): TCP, UDP, Serial, UDS를 일관된 API로 묶기 위한 문제 정의와 설계 목표.
- [TCP 지연 분석](/blog/2026-07-02-wirestead-tcp-nodelay-트러블슈팅/): 반복되는 44ms 지연을 추적하고 라이브러리 기본값을 검토한 과정.
- [UDP backpressure 데드락 분석](/blog/2026-07-02-wirestead-udp-backpressure-데드락-트러블슈팅/): queue 정리와 lost wakeup을 구분하고, 수정과 검증의 한계를 기록한 사례.
- [AI Curator 실제 구현](/blog/2026-04-25-ai-curator-파이프라인-구축기--실제-구현/): 초기 설계를 단순화해 기술 뉴스 자동화 파이프라인으로 구현한 기록.

---

## 관심 있는 대화 주제

- Robotics middleware architecture
- AMR / FMS platform design
- C++ async runtime and communication layer
- ROS 2 기반 시스템 구조화
- 로보틱스 팀을 위한 개발자 도구와 자동화

---

## Contact

기술적인 교류나 협업 제안은 언제든 환영합니다. 편하게 메시지 남겨주세요!

- **Email:** [jwsung91@gmail.com](mailto:jwsung91@gmail.com)
- **LinkedIn:** [linkedin.com/in/jwsung91](https://www.linkedin.com/in/jwsung91/)
- **GitHub:** [github.com/jwsung91](https://github.com/jwsung91)
