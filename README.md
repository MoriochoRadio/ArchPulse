# ArchPulse

> **Draw it. Run it. Break it. Ship it.**
>
> 무한 캔버스 위에 시스템과 AI 인프라 아키텍처를 그리면 **실시간으로 트래픽·병목·장애 전파·토큰/인프라 비용까지 시뮬레이션**하는 100% 로컬 퍼스트(Zero-API) 인터랙티브 아키텍처 스튜디오

[![Phase](https://img.shields.io/badge/Release-v0.3.0%20AI%20Infra%20%7C%20Linter%20%7C%20A%2FB%20Race-8b5cf6)]()
[![Stack](https://img.shields.io/badge/Stack-React%20%7C%20TypeScript%20%7C%20Vite%20%7C%20HTML5%20Canvas-0ea5e9)]()
[![License](https://img.shields.io/badge/License-MIT-10b981)](LICENSE)

---

## 핵심 가치

- **실행 가능한 무한 캔버스**: 단순 다이어그램 도구가 아니라, 노드를 잇고 `▶ Run`을 누르면 요청 패킷이 흐르고 병목 노드가 실시간으로 드러납니다.
- **전통 백엔드 + 현대 AI/LLM 인프라 통합**: Load Balancer·Redis·Kafka·DB뿐만 아니라 `LLM Gateway`, `Token Rate Limiter`, `Semantic Cache`, `Vector DB`, `Agent Orchestrator`의 TTFT·TPM·토큰 비용까지 함께 시뮬레이션합니다.
- **카오스 엔지니어링 & A/B 레이스 모드**: 실행 중 노드 장애 주입·네트워크 지연·트래픽 스파이크를 발생시키고, 화면 분할 A/B 레이스로 개선 전/후 구조를 동일 시드(Seed) 조건에서 공정하게 비교합니다.
- **100% 로컬 퍼스트 (API 키 0개)**: 결정론적 시뮬레이션 엔진과 로컬 규칙 기반 아키텍처 린터로 인터넷·API 과금 없이 60fps로 동작합니다.
- **실무 문서 양방향 연동**: `.archpulse.json` 로컬 저장, URL 공유, Mermaid·Docker Compose 입출력, SVG/PNG·Markdown 아키텍처 리포트 내보내기를 지원합니다.

---

## 소프트웨어 설계 산출물 (Documentation)

ArchPulse는 체계적인 소프트웨어 공학 방법론(하이브리드 SDLC: 선행 설계 동결 → 마일스톤 기반 반복 개발)을 따라 제작됩니다.

| 문서 | 설명 |
| :--- | :--- |
| [00. 프로젝트 헌장 & SDLC/형상관리 계획서](docs/00-project-charter-and-sdlc.md) | 비전, 스코프, 하이브리드 개발 프로세스, Git 전략, DoD |
| [01. 요구사항 명세서 (PRD / SRS) & RTM](docs/01-prd-srs.md) | 기능(FR)·비기능(NFR) 요구사항, 우선순위(MoSCoW), 추적 매트릭스 |
| [02. 시스템 아키텍처 설계서 (C4 Model)](docs/02-system-architecture.md) | C4 다이어그램, 계층 격리 원칙, 디렉터리 구조, 렌더링·상태 설계 |
| [03. 도메인 모델 & 시뮬레이션 수학 명세서](docs/03-domain-and-simulation-spec.md) | 17종 노드 카탈로그, 결정론적 큐잉·서킷브레이커·LLM 비용 수식, 12대 린터 규칙 |
| [04. UI/UX 설계서 & 비주얼 디자인 시스템](docs/04-ui-ux-and-visual-spec.md) | Precision Telemetry 다크 스튜디오 UI, 레이아웃, 단축키, 프리셋 6종 |
| [05. 테스트 전략 & 품질 보증(QA) 계획서](docs/05-test-and-quality-plan.md) | 단위·통합·UI 검증 전략, 커버리지 기준, CI/CD 파이프라인 |
| [ADR (Architecture Decision Records)](docs/adr/) | 주요 기술 결정 근거 4건 (Canvas, 결정론적 엔진, 로컬 퍼스트, 상태/커맨드) |

---

## 개발 로드맵 (Milestones)

| 마일스톤 | 목표 | 상태 |
| :--- | :--- | :--- |
| **Phase 0** | 저장소·형상관리 거버넌스 수립 및 정식 설계 산출물 베이스라인 완성 | 완료 (`PR #2`) |
| **v0.1** | 코어 무한 캔버스, 17종 노드 팔레트, Undo/Redo, JSON 저장/불러오기, 한/영 i18n, 테마 | 완료 (`v0.1.0`) |
| **v0.2** | 결정론적 시뮬레이션 엔진, 실시간 패킷 애니메이션, 카오스 주입, 텔레메트리 차트 | 완료 (`v0.2.0`) |
| **v0.3** | AI/LLM 인프라 프리셋, 12대 로컬 아키텍처 린터, 월간 토큰/인프라 비용, A/B 분할 레이스 | 완료 (`v0.3.0`) |
| **v1.0** | Mermaid/Docker Compose 입출력, SVG/PNG/Markdown 리포트, CI/CD & GitHub Pages 배포 | 다음 단계 |

---

## 기여 및 형상관리 규칙

자세한 브랜치 전략, 커밋 컨벤션, PR 체크리스트는 [CONTRIBUTING.md](CONTRIBUTING.md)를 참고해 주세요.
