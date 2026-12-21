# ArchPulse

> **Draw it. Run it. Break it. Ship it.**
>
> 무한 캔버스 위에 시스템과 AI 인프라 아키텍처를 그리면 **실시간으로 트래픽·병목·장애 전파·토큰/인프라 비용까지 시뮬레이션**하는 100% 로컬 퍼스트(Zero-API) 인터랙티브 아키텍처 스튜디오

[![Release](https://img.shields.io/badge/Release-v1.2.0-10b981)](https://github.com/MoriochoRadio/ArchPulse/releases/tag/v1.2.0)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-06b6d4)](https://moriochoradio.github.io/ArchPulse/)
[![CI](https://github.com/MoriochoRadio/ArchPulse/actions/workflows/ci.yml/badge.svg)](https://github.com/MoriochoRadio/ArchPulse/actions/workflows/ci.yml)
[![Stack](https://img.shields.io/badge/Stack-React%20%7C%20TypeScript%20%7C%20Vite%20%7C%20HTML5%20Canvas-3b82f6)]()
[![License](https://img.shields.io/badge/License-MIT-8b5cf6)](LICENSE)

**Live Demo**: https://moriochoradio.github.io/ArchPulse/ *(API 키·로그인·설치 없이 브라우저에서 즉시 실행)*

---

## 핵심 기능

- **실행 가능한 무한 캔버스 (HTML5 Canvas 2D)**: 커서 기준 줌(25%~250%), 팬, 격자 스냅, 포트 드래그 베지어 연결, 다중 선택·정렬, 100단계 커맨드 Undo/Redo, 실시간 미니맵
- **17종 인프라 & AI/LLM 노드 카탈로그**: 클래식 백엔드·클라우드 12종 + 외부 API 1종 + 현대 AI/LLM 인프라 4종(`LLM Gateway`, `Semantic Cache`, `Vector DB`, `Agent Orchestrator`)
- **결정론적 실시간 시뮬레이션 & 카오스 엔지니어링**: 고정 스텝(`dt=50ms`, Mulberry32 PRNG), 60fps 발광 패킷·열지도 글로우, 유한 큐/503 백프레셔, 분기별 504 타임아웃·재시도 폭주, 서킷 브레이커(`CLOSED↔OPEN↔HALF_OPEN`), 캐시 Flush Stampede, LLM RPM/TPM 429 버킷, 노드 Kill/지연 주입/글로벌 스파이크 ×5
- **12대 로컬 아키텍처 린터 (`AP-001`~`AP-012`) & 월간 비용 모델**: API 없이 정적·동적 12개 규칙 자동 진단(0~100 건강도)과 고정 인프라 + 실시간 RPS 기반 LLM 토큰 월 추정비(`$/mo`) 산출
- **A/B 분할 비교 레이스 모드 (Split-Screen Race)**: 동일 시드·트래픽·카오스로 Variant A vs Variant B를 듀얼 60fps 캔버스에서 동시 대결, 5대 지표 스코어보드·오버레이 차트·원클릭 **`B안 자동 최적화`** 지원
- **실무 입출력 & 서버 없는 공유**: `.archpulse.json`, **URL Hash 공유(`#arch=...`)**, **Mermaid `flowchart LR` 양방향**, **`docker-compose.yml` 자동 분석·배치**, **벡터 SVG · 2x Hi-DPI PNG · Markdown 아키텍처 리포트** 내보내기
- **제로-프릭션 자동 조립 & 원클릭 수정 (`v1.2`)**: 직접 끌어다 그리지 않고 서비스 유형·규모·목표 3단계만 고르면 1초 만에 실행 가능한 구조를 생성하는 **아키텍처 자동 조립 마법사**, 12대 린터 결함을 버튼 한 번으로 자동 삽입·증설·배선하는 **원클릭 자동 수정(`Ctrl+Z` 복원 지원)**, 노드 우측 **`+` 퀵 연결 추천 메뉴**
- **첫 방문 인터랙티브 온보딩 & 스튜디오 크래프트 UI (`v1.1`)**: 첫 방문 퀵스타트 시트(10초 라이브 데모 · A/B 레이스 · 5단계 스포트라이트 투어), 캔버스 상황별 액션 힌트, `?` 빠른 가이드, 접이식 좌·우 패널과 자동 확장 텔레메트리 독, 인스턴스 `− / +` 스테퍼 & 세부 파라미터 접기(Progressive Disclosure), 뉴트럴 그래파이트(Dark) · 아키텍처 페이퍼(Light) 디자인 시스템
- **한국어/영어 실시간 전환 & 다크/라이트 테마** + 실전 아키텍처 프리셋 7종

---

## 로컬 실행 방법 (Quick Start)

```bash
git clone https://github.com/MoriochoRadio/ArchPulse.git
cd ArchPulse
npm install
npm run dev
```

### 품질 검증 스크립트
```bash
npm run typecheck      # TypeScript strict 검사
npm run lint           # ESLint (src/core 순수 격리 규칙 NFR-004 포함)
npm run test:coverage  # Vitest 49개 단위/통합/성능 테스트 + 커버리지 게이트
npm run build          # 프로덕션 번들 빌드
```

---

## 소프트웨어 설계 산출물 (Documentation)

ArchPulse는 체계적인 하이브리드 SDLC(선행 설계 동결 → 마일스톤별 이슈/브랜치/PR/CI/브라우저 QA)를 준수해 제작되었습니다.

| 문서 | 설명 |
| :--- | :--- |
| [00. 프로젝트 헌장 & SDLC/형상관리 계획서](docs/00-project-charter-and-sdlc.md) | 비전, 스코프, 하이브리드 개발 프로세스, Git 전략, DoD |
| [01. 요구사항 명세서 (PRD / SRS) & RTM](docs/01-prd-srs.md) | 기능(FR)·비기능(NFR) 요구사항, 우선순위(MoSCoW), 추적 매트릭스 |
| [02. 시스템 아키텍처 설계서 (C4 Model)](docs/02-system-architecture.md) | C4 다이어그램, Pure Domain Core 격리, 60fps/10Hz 이중 경로 |
| [03. 도메인 모델 & 시뮬레이션 수학 명세서](docs/03-domain-and-simulation-spec.md) | 17종 노드 카탈로그, 결정론적 큐잉·서킷브레이커·LLM 비용 수식, 12대 린터 규칙 |
| [04. UI/UX 설계서 & 비주얼 디자인 시스템](docs/04-ui-ux-and-visual-spec.md) | Precision Telemetry 다크/라이트 UI, 레이아웃, 단축키, 프리셋 |
| [05. 테스트 전략 & 품질 보증(QA) 계획서](docs/05-test-and-quality-plan.md) | 3계층 테스트 피라미드, 케이스 명세, CI/CD 파이프라인 |
| [06. v1.0.0 최종 QA 및 RTM 검증 보고서](docs/06-v1-release-qa-report.md) | 전 마일스톤 이력, FR/NFR 100% 검증 결과, 커버리지·성능 실측치 |
| [ADR 001~004 (Accepted)](docs/adr/) | Canvas 2D, 결정론적 엔진, 로컬 퍼스트, Zustand+Command 결정 기록 |

---

## 마일스톤 완료 현황

| 마일스톤 | 목표 | 상태 |
| :--- | :--- | :---: |
| **Phase 0** | 저장소·형상관리 거버넌스 수립 및 정식 설계 산출물 베이스라인 완성 | 완료 (`PR #2`) |
| **v0.1** | 코어 무한 캔버스, 17종 노드 팔레트, Undo/Redo, JSON 저장/불러오기, 한/영 i18n, 테마 | 완료 (`v0.1.0`) |
| **v0.2** | 결정론적 시뮬레이션 엔진, 60fps 패킷/열지도, 카오스 주입, 텔레메트리 차트 | 완료 (`v0.2.0`) |
| **v0.3** | AI/LLM 프리셋, 12대 로컬 린터, 월간 인프라+토큰 비용, A/B 분할 비교 레이스 | 완료 (`v0.3.0`) |
| **v1.0** | URL 공유, Mermaid/Docker Compose 입출력, SVG/PNG/Markdown 리포트, GitHub Pages 배포 | 완료 (`v1.0.1`) |
| **v1.1** | 첫 방문 온보딩(퀵스타트·5단계 투어·힌트·`?` 가이드) & 스튜디오 크래프트 UI 전면 리디자인 | 완료 (`v1.1.0`) |
| **v1.2** | 3단계 아키텍처 자동 조립 마법사, 12대 린터 원클릭 자동 수정, 노드 옆 `+` 퀵 연결 메뉴 | 완료 (`v1.2.0`) |

---

## 기여 및 형상관리 규칙

자세한 브랜치 전략, 커밋 컨벤션, PR 체크리스트는 [CONTRIBUTING.md](CONTRIBUTING.md)를 참고해 주세요.
