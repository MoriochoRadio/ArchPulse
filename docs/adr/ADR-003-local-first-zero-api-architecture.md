# ADR-003: 100% 로컬 퍼스트(Zero-API) 아키텍처 및 규칙 기반 진단 엔진

- **상태**: Accepted (Implemented in v0.1~v1.0)
- **날짜**: 2026-12-20
- **관련 요구사항**: `FR-402`, `FR-403`, `FR-601`~`FR-605`, `NFR-002`

---

## 배경 (Context)
사용자는 API 키 발급, 외부 백엔드 호스팅, 월별 API 과금 걱정 없이 ArchPulse를 GitHub Pages나 로컬 브라우저에서 열어 **언제든 무료로 계속 사용할 수 있기를** 원합니다.

## 결정 (Decision)
1. **외부 서버/API 의존성 0%**:
   - 모든 연산(시뮬레이션, 12대 아키텍처 린터, 월간 인프라/토큰 비용 계산, Mermaid/Docker Compose 파싱, SVG/PNG/Markdown 내보내기)을 브라우저 내 순수 TypeScript로 수행합니다.
2. **결정론적 규칙 기반 아키텍처 린터(`src/core/linter/`)**:
   - 정적 그래프 토폴로지 분석(SPOF, 순환 참조, 타임아웃/서킷브레이커 누락, LLM Semantic Cache/Rate Limit 미보호)과 동적 시뮬레이션 텔레메트리 분석(큐 포화, 429 급증, 캐시 효율 저하)을 결합해 환각 없는 정확한 진단을 제공합니다.
3. **데이터 영속성**:
   - `localStorage` 자동 저장 + `.archpulse.json` 파일 입출력 + URL Hash 압축 공유(서버 없는 상태 공유).
4. **향후 선택적 확장 경계**:
   - `ArchitectureAdvisor` 인터페이스 경계를 유지해, 추후 필요시 사용자가 선택적으로 BYOK(Bring Your Own Key) 플러그인을 붙일 수 있되 코어 기능은 영구히 Zero-API로 유지합니다.

## 결과 (Consequences)
- **긍정적**: GitHub Pages 정적 호스팅만으로 전 세계 누구나 즉시 체험 가능, 개인/기업 내부 아키텍처 데이터가 외부 서버로 전혀 유출되지 않는 보안성 확보.
- **트레이드오프**: 자연어 프롬프트로 다이어그램을 자동 생성하는 기능은 v1.0 범위에서 제외하고, 대신 **Mermaid / Docker Compose 임포트 + 6종 고품질 프리셋**으로 빠른 시작 경험을 대체합니다.
