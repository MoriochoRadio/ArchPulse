import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bot,
  Check,
  Globe,
  Layers,
  Play,
  ShoppingCart,
  Tv,
  Wand2,
  X,
} from 'lucide-react';
import {
  getDefaultGoalsForArchetype,
  summarizeWizardBlueprint,
  type ServiceArchetype,
  type TrafficScale,
  type WizardGoals,
} from '../../core';
import { useOnboardingStore } from '../../store/onboardingStore';
import { useRaceStore } from '../../store/raceStore';
import { useSimulationStore } from '../../store/simulationStore';
import { useWorkspaceStore } from '../../store/workspaceStore';

const ARCHETYPES: Array<{
  id: ServiceArchetype;
  icon: React.ComponentType<{ className?: string }>;
  ko: string;
  en: string;
  descKo: string;
  descEn: string;
}> = [
  {
    id: 'web-app',
    icon: Globe,
    ko: '웹 / 모바일 앱',
    en: 'Web & Mobile App',
    descKo: 'SaaS, 커뮤니티, 일반 API 백엔드',
    descEn: 'SaaS, community, or general backend API',
  },
  {
    id: 'ecommerce',
    icon: ShoppingCart,
    ko: '쇼핑몰 · 주문/결제',
    en: 'E-Commerce & Checkout',
    descKo: '상품 조회 캐시 + 비동기 주문/PG 결제',
    descEn: 'Product caching + async order & payment queue',
  },
  {
    id: 'ai-assistant',
    icon: Bot,
    ko: 'AI 챗봇 · 사내 RAG',
    en: 'AI Chatbot & RAG',
    descKo: '문서 벡터 검색 + LLM + 시맨틱 캐시',
    descEn: 'Vector retrieval + LLM + Semantic Cache',
  },
  {
    id: 'content-media',
    icon: Tv,
    ko: '콘텐츠 · SNS 피드',
    en: 'Content & Social Feed',
    descKo: 'CDN 엣지 + 다계층 캐시 대용량 조회',
    descEn: 'Edge CDN + high-read multi-tier caching',
  },
];

const SCALES: Array<{
  id: TrafficScale;
  ko: string;
  en: string;
  subKo: string;
  subEn: string;
}> = [
  {
    id: 'small',
    ko: '소규모 · MVP',
    en: 'Small / MVP',
    subKo: '동시 수백 명',
    subEn: 'Hundreds online',
  },
  {
    id: 'medium',
    ko: '중규모 · 성장기',
    en: 'Medium / Growth',
    subKo: '동시 수천 명',
    subEn: 'Thousands online',
  },
  {
    id: 'large',
    ko: '대규모 · 피크 대비',
    en: 'Large / Peak',
    subKo: '동시 수만 명',
    subEn: 'Tens of thousands',
  },
];

const GOAL_ITEMS: Array<{
  key: keyof WizardGoals;
  ko: string;
  en: string;
  hintKo: string;
  hintEn: string;
}> = [
  {
    key: 'fastRead',
    ko: '빠른 응답 속도',
    en: 'Fast Read Speed',
    hintKo: 'CDN + Redis 캐시 자동 배치',
    hintEn: 'Adds CDN + Redis Cache',
  },
  {
    key: 'asyncJobs',
    ko: '주문·알림 안정 처리',
    en: 'Reliable Async Jobs',
    hintKo: '메시지 큐 + 워커 비동기 분리',
    hintEn: 'Adds Message Queue + Worker',
  },
  {
    key: 'highAvailability',
    ko: '무중단 · 장애 방지',
    en: 'High Availability',
    hintKo: '인스턴스 다중화 + 서킷 브레이커',
    hintEn: '2+ replicas + Circuit Breaker',
  },
  {
    key: 'aiFeatures',
    ko: 'AI / LLM 기능 포함',
    en: 'Include AI / LLM',
    hintKo: 'LLM 게이트웨이 추론 파이프라인',
    hintEn: 'Adds LLM Gateway pipeline',
  },
  {
    key: 'aiCostSaving',
    ko: 'AI 비용·속도 최적화',
    en: 'Optimize AI Cost & Speed',
    hintKo: '시맨틱 캐시로 429·토큰 비용 절감',
    hintEn: 'Adds Semantic Cache ahead of LLM',
  },
];

export const ArchitectureWizardModal: React.FC = () => {
  const open = useOnboardingStore((s) => s.wizardOpen);
  const closeWizard = useOnboardingStore((s) => s.closeWizard);

  const locale = useWorkspaceStore((s) => s.locale);
  const theme = useWorkspaceStore((s) => s.theme);
  const loadGeneratedDocument = useWorkspaceStore((s) => s.loadGeneratedDocument);
  const exitRaceMode = useRaceStore((s) => s.exitRaceMode);
  const resetSim = useSimulationStore((s) => s.reset);
  const playSim = useSimulationStore((s) => s.play);

  const [archetype, setArchetype] = useState<ServiceArchetype>('ecommerce');
  const [scale, setScale] = useState<TrafficScale>('medium');
  const [goals, setGoals] = useState<WizardGoals>(() => getDefaultGoalsForArchetype('ecommerce'));

  const isDark = theme === 'dark';
  const isKo = locale === 'ko';

  const preview = useMemo(
    () => summarizeWizardBlueprint({ archetype, scale, goals }, locale),
    [archetype, scale, goals, locale],
  );

  if (!open) return null;

  const handleSelectArchetype = (next: ServiceArchetype) => {
    setArchetype(next);
    setGoals(getDefaultGoalsForArchetype(next));
  };

  const toggleGoal = (key: keyof WizardGoals) => {
    setGoals((prev) => {
      const nextVal = !prev[key];
      const next = { ...prev, [key]: nextVal };
      if (key === 'aiCostSaving' && nextVal) {
        next.aiFeatures = true;
      }
      if (key === 'aiFeatures' && !nextVal && archetype !== 'ai-assistant') {
        next.aiCostSaving = false;
      }
      return next;
    });
  };

  const handleApply = (autoRun: boolean) => {
    exitRaceMode();
    loadGeneratedDocument(preview.doc);
    resetSim();
    closeWizard();
    if (autoRun) {
      window.setTimeout(() => {
        playSim();
      }, 90);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isKo ? '3단계 아키텍처 자동 조립' : '3-Step Architecture Builder'}
        className={`flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border shadow-2xl ${
          isDark
            ? 'border-white/[0.1] bg-[#15171c] text-neutral-100'
            : 'border-neutral-200 bg-white text-neutral-900'
        }`}
      >
        {/* Header */}
        <div
          className={`flex items-center justify-between border-b px-5 py-3.5 ${
            isDark ? 'border-white/[0.08] bg-[#111216]' : 'border-neutral-200 bg-neutral-50'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div
              className={`flex h-7 w-7 items-center justify-center rounded-md ${
                isDark ? 'bg-white/[0.08] text-neutral-100' : 'bg-neutral-900 text-white'
              }`}
            >
              <Wand2 className="h-3.5 w-3.5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold leading-tight">
                {isKo ? '3단계 아키텍처 자동 조립' : '3-Step Architecture Builder'}
              </h2>
              <p className={`text-[11px] ${isDark ? 'text-neutral-400' : 'text-neutral-600'}`}>
                {isKo
                  ? '직접 끌어다 그리지 않아도 조건만 고르면 실행 가능한 구조가 1초 만에 완성됩니다.'
                  : 'Pick your service, traffic scale, and goals to assemble an executable architecture instantly.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeWizard}
            aria-label="Close builder"
            className={`rounded-md p-1.5 transition-colors ${
              isDark
                ? 'text-neutral-500 hover:bg-white/[0.08] hover:text-neutral-100'
                : 'text-neutral-500 hover:bg-neutral-200/70 hover:text-neutral-900'
            }`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Step 1: Service Type */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span
                className={`font-mono-num flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-semibold ${
                  isDark ? 'bg-white/[0.1] text-neutral-200' : 'bg-neutral-900 text-white'
                }`}
              >
                1
              </span>
              <h3 className="text-xs font-semibold">
                {isKo ? '어떤 서비스를 만들고 싶나요?' : 'What are you building?'}
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {ARCHETYPES.map((item) => {
                const Icon = item.icon;
                const active = archetype === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectArchetype(item.id)}
                    className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition-colors ${
                      active
                        ? isDark
                          ? 'border-white/30 bg-white/[0.08]'
                          : 'border-neutral-900 bg-neutral-100/90'
                        : isDark
                          ? 'border-white/[0.08] bg-[#0e0f13] hover:border-white/[0.16]'
                          : 'border-neutral-200 bg-neutral-50/70 hover:border-neutral-300'
                    }`}
                  >
                    <Icon
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        active
                          ? isDark
                            ? 'text-white'
                            : 'text-neutral-950'
                          : isDark
                            ? 'text-neutral-400'
                            : 'text-neutral-500'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold">{isKo ? item.ko : item.en}</div>
                      <div
                        className={`mt-0.5 text-[11px] ${
                          isDark ? 'text-neutral-400' : 'text-neutral-600'
                        }`}
                      >
                        {isKo ? item.descKo : item.descEn}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Traffic Scale */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span
                className={`font-mono-num flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-semibold ${
                  isDark ? 'bg-white/[0.1] text-neutral-200' : 'bg-neutral-900 text-white'
                }`}
              >
                2
              </span>
              <h3 className="text-xs font-semibold">
                {isKo ? '예상 트래픽 규모' : 'Expected Traffic Scale'}
              </h3>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {SCALES.map((s) => {
                const active = scale === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setScale(s.id)}
                    className={`rounded-xl border px-3 py-2.5 text-left transition-colors ${
                      active
                        ? isDark
                          ? 'border-white/30 bg-white/[0.08]'
                          : 'border-neutral-900 bg-neutral-100/90'
                        : isDark
                          ? 'border-white/[0.08] bg-[#0e0f13] hover:border-white/[0.16]'
                          : 'border-neutral-200 bg-neutral-50/70 hover:border-neutral-300'
                    }`}
                  >
                    <div className="text-xs font-semibold">{isKo ? s.ko : s.en}</div>
                    <div
                      className={`mt-0.5 text-[10.5px] ${
                        isDark ? 'text-neutral-400' : 'text-neutral-600'
                      }`}
                    >
                      {isKo ? s.subKo : s.subEn}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 3: Plain-Language Goals */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span
                className={`font-mono-num flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-semibold ${
                  isDark ? 'bg-white/[0.1] text-neutral-200' : 'bg-neutral-900 text-white'
                }`}
              >
                3
              </span>
              <h3 className="text-xs font-semibold">
                {isKo ? '필요한 목표 선택 (복수 가능)' : 'Choose Architecture Goals'}
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {GOAL_ITEMS.map((g) => {
                const lockedOn =
                  (g.key === 'aiFeatures' && archetype === 'ai-assistant') ||
                  (g.key === 'asyncJobs' && archetype === 'ecommerce');
                const checked = lockedOn || goals[g.key];

                return (
                  <button
                    key={g.key}
                    type="button"
                    disabled={lockedOn}
                    onClick={() => toggleGoal(g.key)}
                    className={`flex items-start gap-2.5 rounded-lg border px-3 py-2 text-left transition-colors ${
                      checked
                        ? isDark
                          ? 'border-white/[0.22] bg-white/[0.06]'
                          : 'border-neutral-800 bg-neutral-100/80'
                        : isDark
                          ? 'border-white/[0.08] bg-[#0e0f13] hover:border-white/[0.15]'
                          : 'border-neutral-200 bg-white hover:bg-neutral-50'
                    } ${lockedOn ? 'opacity-80 cursor-default' : ''}`}
                  >
                    <span
                      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                        checked
                          ? isDark
                            ? 'border-neutral-100 bg-neutral-100 text-neutral-950'
                            : 'border-neutral-900 bg-neutral-900 text-white'
                          : isDark
                            ? 'border-white/20 bg-transparent'
                            : 'border-neutral-300 bg-white'
                      }`}
                    >
                      {checked && <Check className="h-3 w-3 stroke-[2.5]" />}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-medium">{isKo ? g.ko : g.en}</div>
                      <div
                        className={`text-[10.5px] ${
                          isDark ? 'text-neutral-400' : 'text-neutral-600'
                        }`}
                      >
                        {isKo ? g.hintKo : g.hintEn}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Blueprint Summary Preview */}
          <div
            className={`rounded-xl border p-3.5 space-y-2.5 ${
              isDark ? 'border-white/[0.08] bg-[#0e0f13]' : 'border-neutral-200 bg-neutral-50'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold">
                <Layers className="h-3.5 w-3.5 text-neutral-400" />
                <span>{isKo ? '자동 조립 미리보기' : 'Live Blueprint Preview'}</span>
              </span>
              <div
                className={`font-mono-num flex items-center gap-3 text-[11px] ${
                  isDark ? 'text-neutral-400' : 'text-neutral-600'
                }`}
              >
                <span>
                  {preview.nodeCount} {isKo ? '노드' : 'Nodes'} · {preview.edgeCount}{' '}
                  {isKo ? '연결' : 'Edges'}
                </span>
                <span>{preview.targetRps} RPS</span>
                <strong className={isDark ? 'text-neutral-100' : 'text-neutral-900'}>
                  ~${preview.estMonthlyInfraUsd.toLocaleString()}/mo
                </strong>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {preview.flowLabels.map((lbl, idx) => (
                <React.Fragment key={`${lbl}-${idx}`}>
                  <span
                    className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                      isDark
                        ? 'border-white/[0.09] bg-white/[0.04] text-neutral-200'
                        : 'border-neutral-200 bg-white text-neutral-800'
                    }`}
                  >
                    {lbl}
                  </span>
                  {idx < preview.flowLabels.length - 1 && (
                    <ArrowRight className="h-3 w-3 text-neutral-500 shrink-0" />
                  )}
                </React.Fragment>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div
          className={`flex flex-wrap items-center justify-between gap-2 border-t px-5 py-3.5 ${
            isDark ? 'border-white/[0.08] bg-[#111216]' : 'border-neutral-200 bg-neutral-50'
          }`}
        >
          <span className={`text-[11px] ${isDark ? 'text-neutral-500' : 'text-neutral-600'}`}>
            {isKo
              ? '조립 후에도 모든 노드·연결선을 자유롭게 수정할 수 있습니다.'
              : 'Every node and edge stays fully editable after generation.'}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleApply(false)}
              className={`rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors ${
                isDark
                  ? 'border-white/[0.12] bg-white/[0.04] text-neutral-200 hover:bg-white/[0.08]'
                  : 'border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-50'
              }`}
            >
              {isKo ? '캔버스에 생성만 하기' : 'Create & Edit'}
            </button>
            <button
              type="button"
              onClick={() => handleApply(true)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
                isDark
                  ? 'bg-neutral-100 text-neutral-950 hover:bg-white'
                  : 'bg-neutral-900 text-white hover:bg-neutral-800'
              }`}
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>{isKo ? '자동 조립 & 바로 실행' : 'Build & Run Live'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
