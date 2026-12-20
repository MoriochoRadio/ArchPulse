# 00. 프로젝트 헌장 및 소프트웨어 개발·형상관리 계획서 (Project Charter & SDLC Plan)

- **프로젝트명**: ArchPulse
- **저장소**: `https://github.com/MoriochoRadio/ArchPulse` (Public, MIT License)
- **문서 버전**: `v1.0.0-draft` (Phase 0 Design Baseline)
- **최종 수정일**: 2026-12-20

---

## 1. 프로젝트 비전 및 배경

기존 아키텍처 다이어그램 도구(Draw.io, Excalidraw, Mermaid 등)는 **정적 그림**을 그리는 데 그칩니다. 설계자는 트래픽 폭주, 캐시 무효화(Cache Stampede), 외부 API 지연, LLM 토큰 한도 초과(429) 같은 런타임 거동을 머릿속으로만 추정해야 합니다.

**ArchPulse**는 다음 네 가지 가치를 동시에 충족하는 **100% 로컬 퍼스트(Zero-API) 실행형 아키텍처 스튜디오**를 구축합니다.

1. **즉각적인 시각적 이해**: 무한 캔버스에 노드를 연결하고 실행하면 요청 패킷, 병목 열지도(Heat Glow), 지연시간·에러율 그래프가 실시간 60fps로 동작합니다.
2. **전통 백엔드 + 현대 AI/LLM 인프라 통합**: 웹·분산 시스템 노드와 LLM Gateway·Semantic Cache·Vector DB·Agent Orchestrator 노드를 하나의 그래프에서 시뮬레이션합니다.
3. **공정한 비교와 카오스 검증**: 결정론적 시드(Seed) 기반 엔진과 A/B 분할 비교 레이스 모드로 *"캐시 도입 전/후"*, *"장애 발생 시 연쇄 전파"*를 정량 비교합니다.
4. **지속적인 실용성**: API 키나 백엔드 서버 없이 브라우저에서 즉시 동작하며, JSON·Mermaid·Docker Compose·SVG/PNG·Markdown 리포트 입출력으로 실제 설계·문서화 업무에 계속 사용합니다.

---

## 2. 프로젝트 범위 (Scope)

### 2.1 In-Scope (구현 대상)
- HTML5 Canvas 2D 기반 고성능 무한 캔버스 편집기 (줌/팬/스냅/다중선택/미니맵/Undo-Redo)
- 17종 인프라 노드 카탈로그 (클래식 백엔드·클라우드 12종 + AI/LLM 인프라 4종 + 외부 API 1종)
- 결정론적 고정 스텝(Fixed-Timestep) 하이브리드 큐잉·서킷브레이커·토큰 경제 시뮬레이션 엔진
- 실시간 카오스 엔지니어링 제어 (노드 장애 주입, 지연 주입, 캐시 플러시, 트래픽 스파이크)
- 12대 로컬 규칙 기반 아키텍처 린터(Linter) 및 월간 인프라+토큰 비용 추정기
- 동일 시드 기반 **A/B 분할 화면 레이스 모드 (Split-Screen Race Mode)**
- 실무 입출력: `.archpulse.json` 로컬 저장/불러오기, 압축 URL 공유, Mermaid 양방향(내보내기+기본 가져오기), Docker Compose 가져오기, SVG/PNG/Markdown 설계 리포트 내보내기
- 한국어/영어 실시간 UI 전환(i18n) 및 다크 스튜디오 기본 테마 (+ 라이트 테마 전환)
- 6종 실전 아키텍처 프리셋 및 GitHub Pages 라이브 배포

### 2.2 Out-of-Scope (이번 v1.0 범위 제외)
- 실제 클라우드(AWS/GCP) 프로비저닝(Terraform Apply) 또는 실서버 패킷 캡처
- 유료 LLM API 필수 연동 (향후 선택적 BYOK 플러그인 확장을 위한 인터페이스 경계만 확보)
- 백엔드 서버가 필요한 실시간 다중 사용자 동시 편집(Multiplayer CRDT) — v1.0은 완전 로컬 퍼스트 집중

---

## 3. 성공 지표 (Success Criteria / KPI)

| 구분 | 측정 지표 | 목표 기준 |
| :--- | :--- | :--- |
| **성능** | 캔버스 렌더링 프레임률 (노드 60개, 활성 패킷 400개) | ≥ 55 FPS (목표 60 FPS) |
| **정확성/재현성** | 동일 그래프 + 동일 Seed 2회 실행 시 최종 메트릭 일치율 | 100.0% 비트 동일성 |
| **품질/신뢰성** | Core(`simulation`, `linter`, `io`, `commands`) 단위 테스트 커버리지 | Statements/Branches ≥ 85% |
| **실용성** | API 키·네트워크 없는 오프라인 환경에서 핵심 기능 가용률 | 100% |
| **배포 완성도** | GitHub Actions CI 자동 검증 + GitHub Pages 라이브 배포 | 0 errors / 0 broken links |

---

## 4. 하이브리드 소프트웨어 개발 방법론 (Hybrid SDLC)

본 프로젝트는 **업프론트 핵심 설계(Upfront Architecture Baseline)**와 **마일스톤 기반 애자일 반복 개발(Iterative Milestone Delivery)**을 결합한 하이브리드 방법론을 채택합니다.

```mermaid
flowchart LR
    P0["Phase 0: 설계 베이스라인 및 승인"] --> M1["v0.1: 코어 무한 캔버스"]
    M1 --> M2["v0.2: 실시간 시뮬레이션 및 카오스"]
    M2 --> M3["v0.3: AI 인프라 · 린터 · A/B 레이스"]
    M3 --> M4["v1.0: 입출력 · QA · 라이브 배포"]

    subgraph Gate["각 마일스톤 종료 게이트 - DoD"]
        G1["단위/통합 테스트 통과"] --> G2["실제 브라우저 UI 검증"] --> G3["문서/RTM 동기화 및 Release Tag"]
    end

    M1 -.-> Gate
    M2 -.-> Gate
    M3 -.-> Gate
    M4 -.-> Gate
```

### 단계별 산출물 및 게이트

| 단계 | 핵심 산출물 | 종료 게이트 (Exit Criteria) |
| :--- | :--- | :--- |
| **Phase 0** | `docs/00~05`, `docs/adr/ADR-001~004`, GitHub Milestones/Labels | Design Baseline PR 작성 및 사용자 검토·승인 후 `main` 머지 |
| **v0.1** | 프로젝트 스캐폴딩, 순수 Graph/Command 모델, Canvas 2D 무한 캔버스, 팔레트/인스펙터, Undo/Redo, JSON 저장, i18n | `typecheck/lint/test/build` 통과 + 브라우저 동작 검증 + 태그 `v0.1.0` |
| **v0.2** | 결정론적 시뮬레이션 엔진, 패킷/열지도 렌더러, 카오스 제어기, 텔레메트리 대시보드, 기본 프리셋 4종 | 결정론/큐잉/서킷브레이커 테스트 통과 + 브라우저 시뮬레이션 검증 + 태그 `v0.2.0` |
| **v0.3** | AI/LLM 노드 4종 & 토큰 경제 모델, 12대 린터, 비용 추정기, A/B 레이스 모드, AI 프리셋 2종 | 12개 린터 규칙·A/B 동일시드 테스트 통과 + 브라우저 레이스 검증 + 태그 `v0.3.0` |
| **v1.0** | Mermaid/Docker Compose 입출력, SVG/PNG/Markdown 리포트, URL 공유, CI/CD, GitHub Pages 배포, 최종 QA 리포트 | RTM 100% 추적 완료 + 전체 회귀 테스트 통과 + 라이브 URL 확인 + 태그 `v1.0.0` |

---

## 5. 형상관리 및 변경 통제 계획 (Configuration Management)

1. **브랜치 모델**: GitHub Flow (`main` 보호 기준, 모든 작업은 `docs/*`, `feat/*`, `fix/*`, `refactor/*`, `test/*`, `chore/*` 브랜치에서 수행 후 PR 머지).
2. **이슈 추적**: 모든 기능·결함은 GitHub Issue로 등록하고, 마일스톤과 영역 라벨(`area:*`)을 부여합니다. 커밋 메시지와 PR 본문에 `FR-xxx` 및 `Closes #<issue>`를 명시합니다.
3. **버전 규칙**: Semantic Versioning (`v0.1.0` → `v0.2.0` → `v0.3.0` → `v1.0.0`). 파일 포맷(`.archpulse.json`)은 별도의 `schemaVersion` 필드로 하위 호환성을 관리합니다.
4. **설계 변경 통제**: 구현 중 아키텍처·수식·스키마 변경이 필요할 경우 코드를 먼저 고치지 않고, 해당 ADR 또는 `docs/02~03`을 동일 PR 내에서 함께 갱신합니다.
