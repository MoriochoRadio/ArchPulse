import type { NodeCategory } from '../core/model/types';

export type Locale = 'ko' | 'en';

export interface TranslationDictionary {
  brandSubtitle: string;
  toolbar: {
    undo: string;
    redo: string;
    presets: string;
    newCanvas: string;
    resetStarter: string;
    importJson: string;
    exportJson: string;
    phaseBadge: string;
    toggleTheme: string;
    toggleLocale: string;
    play: string;
    pause: string;
    step: string;
    resetSim: string;
    spikeOn: string;
    spikeOff: string;
    clearChaos: string;
    singleMode: string;
    raceMode: string;
    ioModalButton: string;
  };
  palette: {
    title: string;
    searchPlaceholder: string;
    dragHint: string;
    noMatches: string;
    categories: Record<NodeCategory, string>;
  };
  canvas: {
    fitToView: string;
    zoomIn: string;
    zoomOut: string;
    resetZoom: string;
    gridSnap: string;
    nodesCount: string;
    edgesCount: string;
    emptyTitle: string;
    emptySubtitle: string;
    dropJsonHint: string;
  };
  inspector: {
    overviewTitle: string;
    docName: string;
    docDescription: string;
    simSeed: string;
    summaryStats: string;
    estBaseInfra: string;
    shortcutsTitle: string;
    nodeTitle: string;
    edgeTitle: string;
    multiSelectTitle: string;
    label: string;
    notes: string;
    instances: string;
    capacityRps: string;
    baseLatencyMs: string;
    maxQueueSize: string;
    timeoutMs: string;
    baseErrorRatePct: string;
    monthlyCostUsd: string;
    trafficSection: string;
    trafficRps: string;
    trafficPattern: string;
    cacheSection: string;
    cacheHitRatePct: string;
    cacheWarmupSec: string;
    resilienceSection: string;
    maxRetries: string;
    circuitBreaker: string;
    cbErrorThresholdPct: string;
    cbOpenDurationMs: string;
    llmSection: string;
    ttftMs: string;
    tpotMs: string;
    avgInputTokens: string;
    avgOutputTokens: string;
    rpmLimit: string;
    tpmLimit: string;
    inputCostPer1M: string;
    outputCostPer1M: string;
    agentSection: string;
    agentStepMultiplier: string;
    edgeLabel: string;
    edgeMode: string;
    edgeModeSync: string;
    edgeModeAsync: string;
    edgeWeight: string;
    edgeLatencyMs: string;
    edgeRetry: string;
    deleteSelected: string;
    duplicateSelected: string;
    alignHorizontal: string;
    alignVertical: string;
    liveMetricsSection: string;
    chaosSection: string;
    killNode: string;
    reviveNode: string;
    injectLatency: string;
    flushCache: string;
    globalLoadMultiplier: string;
  };
  telemetry: {
    title: string;
    ingressRps: string;
    successRate: string;
    errorRate: string;
    latencyTitle: string;
    throughputTitle: string;
    eventLogTitle: string;
    noEvents: string;
    idleHint: string;
    activeQueues: string;
    rateLimited429: string;
    estMonthly: string;
  };
  linter: {
    tabLabel: string;
    healthScore: string;
    errors: string;
    warnings: string;
    infos: string;
    filterAll: string;
    allClean: string;
    allCleanSub: string;
    highlightNodes: string;
    inspectFix: string;
  };
  cost: {
    tabLabel: string;
    propsTabLabel: string;
    totalMonthly: string;
    infra: string;
    llmTokens: string;
    per1MReq: string;
    runForTokensHint: string;
    nodeBreakdown: string;
  };
  race: {
    title: string;
    subtitle: string;
    startRace: string;
    pauseRace: string;
    resetRace: string;
    loadLlmPreset: string;
    cloneFromMain: string;
    applyBToMain: string;
    exitRace: string;
    variantA: string;
    variantB: string;
    winnerB: string;
    winnerA: string;
    winnerTie: string;
    p99Compare: string;
    errorCompare: string;
    throughputCompare: string;
    costCompare: string;
    healthCompare: string;
    overlayChartTitle: string;
    quickOptimizeB: string;
    appliedToast: string;
    optimizedToast: string;
  };
  ioModal: {
    title: string;
    tabExport: string;
    tabImport: string;
    shareUrlTitle: string;
    shareUrlDesc: string;
    copyShareUrl: string;
    downloadSection: string;
    downloadJson: string;
    downloadSvg: string;
    downloadPng: string;
    downloadMarkdown: string;
    previewTitle: string;
    copyText: string;
    importMermaid: string;
    importCompose: string;
    importJson: string;
    loadSample: string;
    applyImport: string;
    uploadJsonFile: string;
  };
  toasts: {
    exported: string;
    imported: string;
    importError: string;
    resetDone: string;
    blankCreated: string;
    duplicated: string;
    presetLoaded: string;
    copiedToClipboard: string;
    copiedShareUrl: string;
    loadedFromUrl: string;
    importedMermaid: string;
    importedCompose: string;
    exportedSvg: string;
    exportedPng: string;
    exportedMarkdown: string;
  };
  shortcuts: Array<{ keys: string; desc: string }>;
}

export const TRANSLATIONS: Record<Locale, TranslationDictionary> = {
  ko: {
    brandSubtitle: 'Executable Architecture Studio',
    toolbar: {
      undo: '실행 취소 (Ctrl+Z)',
      redo: '다시 실행 (Ctrl+Y)',
      presets: '프리셋',
      newCanvas: '빈 보드',
      resetStarter: '초기화',
      importJson: '불러오기',
      exportJson: '저장',
      phaseBadge: 'v0.2 LIVE SIM',
      toggleTheme: '테마 전환',
      toggleLocale: '언어 전환 (KO/EN)',
      play: '시뮬레이션 실행 (Space)',
      pause: '일시정지 (Space)',
      step: '1틱 전진 (+50ms)',
      resetSim: '시뮬레이션 리셋 (R)',
      spikeOn: '스파이크 ×5 활성',
      spikeOff: '스파이크 ×5',
      clearChaos: '카오스 해제',
      singleMode: '단일 캔버스',
      raceMode: 'A/B 레이스',
      ioModalButton: '입출력 · 공유',
    },
    palette: {
      title: '노드 카탈로그',
      searchPlaceholder: '노드 검색 (LLM, Redis, DB)...',
      dragHint: '드래그하거나 클릭해 캔버스에 추가',
      noMatches: '일치하는 노드가 없습니다.',
      categories: {
        ingress: '진입 · 트래픽',
        compute: '컴퓨트 · 서비스',
        data: '데이터 · 메시징',
        ai: 'AI / LLM 인프라',
        external: '외부 연동',
      },
    },
    canvas: {
      fitToView: '화면에 맞추기 (F)',
      zoomIn: '확대',
      zoomOut: '축소',
      resetZoom: '100%',
      gridSnap: '격자 스냅 (G)',
      nodesCount: '노드',
      edgesCount: '연결',
      emptyTitle: '아키텍처 캔버스가 비어 있습니다',
      emptySubtitle: '좌측 팔레트에서 노드를 추가하거나 상단 프리셋을 선택하세요.',
      dropJsonHint: '.archpulse.json 파일을 여기에 놓아 불러오기',
    },
    inspector: {
      overviewTitle: '아키텍처 개요',
      docName: '문서 이름',
      docDescription: '설명',
      simSeed: '결정론적 시드 (Seed)',
      summaryStats: '구성 요약',
      estBaseInfra: '기본 인프라 월 추정비',
      shortcutsTitle: '핵심 단축키',
      nodeTitle: '노드 속성',
      edgeTitle: '연결선 속성',
      multiSelectTitle: '다중 선택',
      label: '이름',
      notes: '설계 메모',
      instances: '인스턴스 수',
      capacityRps: '인스턴스당 처리량 (RPS)',
      baseLatencyMs: '기본 지연시간 (ms)',
      maxQueueSize: '최대 큐 용량',
      timeoutMs: '타임아웃 (ms, 0=미설정)',
      baseErrorRatePct: '기저 오류율 (%)',
      monthlyCostUsd: '인스턴스당 월 비용 ($)',
      trafficSection: '트래픽 프로파일',
      trafficRps: '기준 트래픽 (RPS)',
      trafficPattern: '패턴',
      cacheSection: '캐시 설정',
      cacheHitRatePct: '캐시 적중률 (%)',
      cacheWarmupSec: 'Flush 회복 상수 (초)',
      resilienceSection: '복원력 · 서킷브레이커',
      maxRetries: '최대 재시도 횟수',
      circuitBreaker: '서킷 브레이커 활성화',
      cbErrorThresholdPct: '차단 오류율 임계치 (%)',
      cbOpenDurationMs: 'OPEN 유지시간 (ms)',
      llmSection: 'LLM 추론 · 토큰 한도',
      ttftMs: 'TTFT (첫 토큰 지연 ms)',
      tpotMs: 'TPOT (토큰당 지연 ms)',
      avgInputTokens: '평균 입력 토큰',
      avgOutputTokens: '평균 출력 토큰',
      rpmLimit: 'RPM 한도 (요청/분)',
      tpmLimit: 'TPM 한도 (토큰/분)',
      inputCostPer1M: '입력 단가 ($ / 1M tok)',
      outputCostPer1M: '출력 단가 ($ / 1M tok)',
      agentSection: '에이전트 증폭',
      agentStepMultiplier: '요청당 평균 스텝 배수 (×)',
      edgeLabel: '라벨',
      edgeMode: '통신 모드',
      edgeModeSync: '동기 (Sync)',
      edgeModeAsync: '비동기 (Async)',
      edgeWeight: '라우팅 가중치',
      edgeLatencyMs: '네트워크 지연 (ms)',
      edgeRetry: '오류 시 재시도 허용',
      deleteSelected: '선택 삭제',
      duplicateSelected: '복제 (Ctrl+D)',
      alignHorizontal: '수평 정렬',
      alignVertical: '수직 정렬',
      liveMetricsSection: '실시간 노드 텔레메트리',
      chaosSection: '카오스 엔지니어링',
      killNode: '노드 강제 장애 (Kill)',
      reviveNode: '노드 복구 (Revive)',
      injectLatency: '지연 주입 (+ms)',
      flushCache: '캐시 비우기 (Stampede)',
      globalLoadMultiplier: '글로벌 트래픽 배율',
    },
    telemetry: {
      title: '실시간 텔레메트리',
      ingressRps: '유입',
      successRate: '성공률',
      errorRate: '오류율',
      latencyTitle: '지연시간 (ms)',
      throughputTitle: '처리량 · 오류 (RPS)',
      eventLogTitle: '이벤트 타임라인',
      noEvents: '아직 발생한 장애/상태 이벤트가 없습니다.',
      idleHint: '상단 ▶ 실행 버튼 또는 Space를 눌러 라이브 시뮬레이션을 시작하세요.',
      activeQueues: '큐',
      rateLimited429: '429',
      estMonthly: '월 추정',
    },
    linter: {
      tabLabel: '진단',
      healthScore: '아키텍처 건강도',
      errors: '오류',
      warnings: '경고',
      infos: '제안',
      filterAll: '전체',
      allClean: '감지된 아키텍처 결함이 없습니다!',
      allCleanSub: '12대 정적·동적 린터 규칙을 모두 통과했습니다.',
      highlightNodes: '노드 선택',
      inspectFix: '속성 수정',
    },
    cost: {
      tabLabel: '비용',
      propsTabLabel: '속성',
      totalMonthly: '월간 추정 비용',
      infra: '인프라',
      llmTokens: 'LLM 토큰',
      per1MReq: '100만 요청당 단가',
      runForTokensHint: '▶ 시뮬레이션을 실행하면 실시간 RPS 기반 LLM 토큰 비용이 합산됩니다.',
      nodeBreakdown: '노드별 비용 비중',
    },
    race: {
      title: 'A/B 분할 비교 레이스',
      subtitle: '동일 시드(Seed) · 동일 트래픽 · 동일 카오스 조건에서 두 구조를 공정하게 대결합니다.',
      startRace: '레이스 시작',
      pauseRace: '일시정지',
      resetRace: '리셋',
      loadLlmPreset: 'LLM 캐시 A/B 데모',
      cloneFromMain: '현재 보드 복제',
      applyBToMain: 'B안을 메인에 적용',
      exitRace: '단일 모드로',
      variantA: 'Variant A (기준안)',
      variantB: 'Variant B (개선 후보)',
      winnerB: 'Variant B 우세',
      winnerA: 'Variant A 우세',
      winnerTie: '동률 (TIE)',
      p99Compare: 'P99 지연시간',
      errorCompare: '오류율',
      throughputCompare: '성공 처리량',
      costCompare: '월 추정 비용',
      healthCompare: '린터 건강도',
      overlayChartTitle: '실시간 P99 지연 오버레이 (실선 A vs 점선 B)',
      quickOptimizeB: 'B안 자동 최적화 (캐시/CB/이중화)',
      appliedToast: 'Variant B 아키텍처를 메인 캔버스에 적용했습니다.',
      optimizedToast: 'Variant B에 자동 최적화(시맨틱/Redis 캐시·서킷브레이커·이중화)를 적용했습니다.',
    },
    ioModal: {
      title: '내보내기 · 가져오기 · 공유',
      tabExport: '내보내기 / 공유',
      tabImport: '가져오기 (Mermaid / Compose / JSON)',
      shareUrlTitle: '서버 없는 공유 링크 (URL Hash)',
      shareUrlDesc: '현재 아키텍처를 URL에 직접 인코딩해 로그인·서버 없이 즉시 공유합니다.',
      copyShareUrl: '공유 URL 복사',
      downloadSection: '실무 파일 다운로드',
      downloadJson: '.archpulse.json',
      downloadSvg: '벡터 SVG',
      downloadPng: '고해상도 PNG (2x)',
      downloadMarkdown: 'Markdown 리포트',
      previewTitle: '코드 · 리포트 미리보기',
      copyText: '복사',
      importMermaid: 'Mermaid Flowchart',
      importCompose: 'docker-compose.yml',
      importJson: 'ArchPulse JSON',
      loadSample: '예시 불러오기',
      applyImport: '캔버스로 가져오기',
      uploadJsonFile: 'JSON 파일 선택',
    },
    toasts: {
      exported: '.archpulse.json 파일로 저장했습니다.',
      imported: '아키텍처 문서를 불러왔습니다.',
      importError: '유효하지 않은 아키텍처 파일입니다',
      resetDone: '기본 하이브리드 템플릿으로 복원했습니다.',
      blankCreated: '새 빈 캔버스를 생성했습니다.',
      duplicated: '선택한 노드를 복제했습니다.',
      presetLoaded: '프리셋 불러옴',
      copiedToClipboard: '클립보드에 복사했습니다.',
      copiedShareUrl: '공유 링크(URL Hash)를 복사했습니다.',
      loadedFromUrl: '공유 링크에서 아키텍처를 불러왔습니다.',
      importedMermaid: 'Mermaid 다이어그램을 자동 배치해 불러왔습니다.',
      importedCompose: 'docker-compose.yml 서비스를 분석해 불러왔습니다.',
      exportedSvg: '벡터 SVG 다이어그램을 저장했습니다.',
      exportedPng: '2x 고해상도 PNG 이미지를 저장했습니다.',
      exportedMarkdown: 'Markdown 설계 리포트를 저장했습니다.',
    },
    shortcuts: [
      { keys: 'Space', desc: '시뮬레이션 실행 / 일시정지' },
      { keys: 'R', desc: '시뮬레이션 리셋' },
      { keys: 'Wheel', desc: '커서 중심 확대/축소' },
      { keys: 'Alt + Drag', desc: '무한 캔버스 이동 (팬)' },
      { keys: 'Port Drag', desc: '노드 간 연결선 생성' },
      { keys: 'Ctrl+Z / Y', desc: '실행 취소 / 다시 실행' },
      { keys: 'F / G', desc: '화면 맞춤 / 격자 스냅' },
    ],
  },
  en: {
    brandSubtitle: 'Executable Architecture Studio',
    toolbar: {
      undo: 'Undo (Ctrl+Z)',
      redo: 'Redo (Ctrl+Y)',
      presets: 'Presets',
      newCanvas: 'Blank',
      resetStarter: 'Reset',
      importJson: 'Import',
      exportJson: 'Export',
      phaseBadge: 'v0.2 LIVE SIM',
      toggleTheme: 'Toggle Theme',
      toggleLocale: 'Switch Language (KO/EN)',
      play: 'Run Simulation (Space)',
      pause: 'Pause (Space)',
      step: 'Step +1 Tick (+50ms)',
      resetSim: 'Reset Simulation (R)',
      spikeOn: 'Spike ×5 Active',
      spikeOff: 'Spike ×5',
      clearChaos: 'Clear Chaos',
      singleMode: 'Single',
      raceMode: 'A/B Race',
      ioModalButton: 'Export / Share',
    },
    palette: {
      title: 'Node Catalog',
      searchPlaceholder: 'Search nodes (LLM, Redis, DB)...',
      dragHint: 'Drag onto canvas or click to add',
      noMatches: 'No matching nodes found.',
      categories: {
        ingress: 'Ingress & Traffic',
        compute: 'Compute & Services',
        data: 'Data & Messaging',
        ai: 'AI / LLM Infra',
        external: 'External',
      },
    },
    canvas: {
      fitToView: 'Fit to View (F)',
      zoomIn: 'Zoom In',
      zoomOut: 'Zoom Out',
      resetZoom: '100%',
      gridSnap: 'Grid Snap (G)',
      nodesCount: 'Nodes',
      edgesCount: 'Edges',
      emptyTitle: 'Architecture canvas is empty',
      emptySubtitle: 'Add nodes from the left catalog or pick a preset above.',
      dropJsonHint: 'Drop an .archpulse.json file here to import',
    },
    inspector: {
      overviewTitle: 'Architecture Overview',
      docName: 'Document Name',
      docDescription: 'Description',
      simSeed: 'Deterministic Seed',
      summaryStats: 'Topology Summary',
      estBaseInfra: 'Est. Base Infra / mo',
      shortcutsTitle: 'Key Shortcuts',
      nodeTitle: 'Node Properties',
      edgeTitle: 'Edge Properties',
      multiSelectTitle: 'Multi-Selection',
      label: 'Label',
      notes: 'Design Notes',
      instances: 'Instances',
      capacityRps: 'Capacity / Instance (RPS)',
      baseLatencyMs: 'Base Latency (ms)',
      maxQueueSize: 'Max Queue Capacity',
      timeoutMs: 'Timeout (ms, 0=none)',
      baseErrorRatePct: 'Base Error Rate (%)',
      monthlyCostUsd: 'Monthly Cost / Inst ($)',
      trafficSection: 'Traffic Profile',
      trafficRps: 'Base Traffic (RPS)',
      trafficPattern: 'Pattern',
      cacheSection: 'Cache Settings',
      cacheHitRatePct: 'Cache Hit Rate (%)',
      cacheWarmupSec: 'Flush Warmup Tau (s)',
      resilienceSection: 'Resilience & Circuit Breaker',
      maxRetries: 'Max Retries',
      circuitBreaker: 'Enable Circuit Breaker',
      cbErrorThresholdPct: 'Trip Error Threshold (%)',
      cbOpenDurationMs: 'Open Duration (ms)',
      llmSection: 'LLM Inference & Quotas',
      ttftMs: 'TTFT (ms)',
      tpotMs: 'TPOT (ms/token)',
      avgInputTokens: 'Avg Input Tokens',
      avgOutputTokens: 'Avg Output Tokens',
      rpmLimit: 'RPM Limit (req/min)',
      tpmLimit: 'TPM Limit (tok/min)',
      inputCostPer1M: 'Input Price ($ / 1M)',
      outputCostPer1M: 'Output Price ($ / 1M)',
      agentSection: 'Agent Amplification',
      agentStepMultiplier: 'Avg Steps / Request (×)',
      edgeLabel: 'Label',
      edgeMode: 'Delivery Mode',
      edgeModeSync: 'Synchronous',
      edgeModeAsync: 'Asynchronous',
      edgeWeight: 'Routing Weight',
      edgeLatencyMs: 'Network Latency (ms)',
      edgeRetry: 'Retry on Error',
      deleteSelected: 'Delete Selected',
      duplicateSelected: 'Duplicate (Ctrl+D)',
      alignHorizontal: 'Align Horizontal',
      alignVertical: 'Align Vertical',
      liveMetricsSection: 'Live Node Telemetry',
      chaosSection: 'Chaos Engineering',
      killNode: 'Kill Node (Offline)',
      reviveNode: 'Revive Node',
      injectLatency: 'Inject Latency (+ms)',
      flushCache: 'Flush Cache (Stampede)',
      globalLoadMultiplier: 'Global Traffic Multiplier',
    },
    telemetry: {
      title: 'Live Telemetry',
      ingressRps: 'In',
      successRate: 'OK',
      errorRate: 'Error Rate',
      latencyTitle: 'Latency (ms)',
      throughputTitle: 'Throughput & Errors (RPS)',
      eventLogTitle: 'Event Timeline',
      noEvents: 'No fault or state transition events yet.',
      idleHint: 'Click ▶ Run above or press Space to launch live traffic simulation.',
      activeQueues: 'Q',
      rateLimited429: '429',
      estMonthly: 'Est',
    },
    linter: {
      tabLabel: 'Lint',
      healthScore: 'Architecture Health',
      errors: 'Err',
      warnings: 'Warn',
      infos: 'Info',
      filterAll: 'All',
      allClean: 'No architecture issues detected!',
      allCleanSub: 'Passed all 12 static & dynamic linter rules.',
      highlightNodes: 'Select Nodes',
      inspectFix: 'Fix Props',
    },
    cost: {
      tabLabel: 'Cost',
      propsTabLabel: 'Props',
      totalMonthly: 'Estimated Monthly Spend',
      infra: 'Infra',
      llmTokens: 'LLM Tokens',
      per1MReq: 'Cost / 1M Requests',
      runForTokensHint: 'Click ▶ Run to project live RPS-based monthly LLM token spend.',
      nodeBreakdown: 'Per-Node Breakdown',
    },
    race: {
      title: 'A/B Split-Screen Race',
      subtitle: 'Identical Seed, traffic pattern, and chaos bursts for fair side-by-side comparison.',
      startRace: 'Start Race',
      pauseRace: 'Pause',
      resetRace: 'Reset',
      loadLlmPreset: 'LLM Cache A/B Demo',
      cloneFromMain: 'Clone Current',
      applyBToMain: 'Apply B to Main',
      exitRace: 'Exit Race',
      variantA: 'Variant A (Baseline)',
      variantB: 'Variant B (Candidate)',
      winnerB: 'Variant B Wins',
      winnerA: 'Variant A Wins',
      winnerTie: 'Tie',
      p99Compare: 'P99 Latency',
      errorCompare: 'Error Rate',
      throughputCompare: 'Success RPS',
      costCompare: 'Est. Monthly Cost',
      healthCompare: 'Linter Score',
      overlayChartTitle: 'Live P99 Latency Overlay (Solid A vs Dashed B)',
      quickOptimizeB: 'Auto-Optimize B (Cache/CB/Scale)',
      appliedToast: 'Applied Variant B architecture to main workspace.',
      optimizedToast: 'Applied auto-optimizations (Cache, Circuit Breaker, Redundancy) to Variant B.',
    },
    ioModal: {
      title: 'Export · Import · Share',
      tabExport: 'Export & Share',
      tabImport: 'Import (Mermaid / Compose / JSON)',
      shareUrlTitle: 'Serverless Shareable Link (URL Hash)',
      shareUrlDesc: 'Encodes your architecture directly into the URL hash—zero backend or account required.',
      copyShareUrl: 'Copy Share URL',
      downloadSection: 'Download Artifacts',
      downloadJson: '.archpulse.json',
      downloadSvg: 'Vector SVG',
      downloadPng: 'Hi-DPI PNG (2x)',
      downloadMarkdown: 'Markdown Report',
      previewTitle: 'Code & Report Preview',
      copyText: 'Copy',
      importMermaid: 'Mermaid Flowchart',
      importCompose: 'docker-compose.yml',
      importJson: 'ArchPulse JSON',
      loadSample: 'Load Sample',
      applyImport: 'Import to Canvas',
      uploadJsonFile: 'Choose JSON File',
    },
    toasts: {
      exported: 'Exported .archpulse.json file.',
      imported: 'Loaded architecture document.',
      importError: 'Invalid architecture document',
      resetDone: 'Restored starter hybrid blueprint.',
      blankCreated: 'Created a fresh blank canvas.',
      duplicated: 'Duplicated selected nodes.',
      presetLoaded: 'Loaded preset',
      copiedToClipboard: 'Copied to clipboard.',
      copiedShareUrl: 'Copied serverless Share URL to clipboard.',
      loadedFromUrl: 'Loaded shared architecture from URL link.',
      importedMermaid: 'Imported Mermaid diagram with layered auto-layout.',
      importedCompose: 'Imported docker-compose.yml services onto canvas.',
      exportedSvg: 'Downloaded vector SVG diagram.',
      exportedPng: 'Downloaded 2x Hi-DPI PNG image.',
      exportedMarkdown: 'Downloaded Markdown Architecture Report.',
    },
    shortcuts: [
      { keys: 'Space', desc: 'Play / Pause simulation' },
      { keys: 'R', desc: 'Reset simulation' },
      { keys: 'Wheel', desc: 'Cursor-anchored zoom' },
      { keys: 'Alt + Drag', desc: 'Pan infinite canvas' },
      { keys: 'Port Drag', desc: 'Connect nodes with edge' },
      { keys: 'Ctrl+Z / Y', desc: 'Undo / Redo' },
      { keys: 'F / G', desc: 'Fit view / Toggle grid snap' },
    ],
  },
};
