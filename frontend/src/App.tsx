import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { A2AProtocolDrawer } from './components/A2AProtocolDrawer';
import { CostSavingsCalculator } from './components/CostSavingsCalculator';
import { EvalBenchmarkPanel } from './components/EvalBenchmarkPanel';
import { LiveRoutingSimulator } from './components/LiveRoutingSimulator';
import { Navbar, type ActivePage, type ThemeMode } from './components/Navbar';
import {
  buildJsonRpcRequest,
  FAST_COST_USD,
  FRONTIER_COST_USD,
  getModelById,
  LIVE_SERVER_URL,
  PRESET_TRANSCRIPTS,
  simulateRoutingExecution,
} from './data/presets';
import type {
  ActionItem,
  ConnectionMode,
  ModelId,
  ModelSwitchEvent,
  PresetCategoryId,
  RoutingResult,
  TierModel,
} from './types/a2a';

export default function App() {
  const initialPreset = PRESET_TRANSCRIPTS[0]; // "Hi, how are you?"
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [activePage, setActivePage] = useState<ActivePage>('router');
  const [mode, setMode] = useState<ConnectionMode>('live');
  const [activePresetId, setActivePresetId] = useState<PresetCategoryId | null>(initialPreset.id);
  const [transcript, setTranscript] = useState<string>(initialPreset.transcript);
  const [simulateFailure, setSimulateFailure] = useState<boolean>(false);
  const [isRouting, setIsRouting] = useState<boolean>(false);
  const [isPlayingDemo, setIsPlayingDemo] = useState<boolean>(false);
  const [routingStage, setRoutingStage] = useState<
    'idle' | 'classifying' | 'switching' | 'complete'
  >('complete');
  const [liveError, setLiveError] = useState<string | null>(null);

  const [result, setResult] = useState<RoutingResult>(() =>
    simulateRoutingExecution(initialPreset.transcript, initialPreset.id, false, null)
  );
  const [switchHistory, setSwitchHistory] = useState<ModelSwitchEvent[]>(() => [
    {
      id: 'init-1',
      timestamp: new Date().toISOString(),
      promptPreview: initialPreset.transcript,
      fromModel: null,
      toModel: getModelById(initialPreset.targetModelId),
      domain: initialPreset.shortTitle,
      costUsd: getModelById(initialPreset.targetModelId).costPerTaskUsd,
      latencyMs: initialPreset.fastLatencyMs,
      cascadeTriggered: false,
    },
  ]);

  const [monthlyVolume, setMonthlyVolume] = useState<number>(100000);
  const [criticalSharePct, setCriticalSharePct] = useState<number>(13.3);

  const [isInspectorOpen, setIsInspectorOpen] = useState<boolean>(false);
  const [liveAgentCard, setLiveAgentCard] = useState<Record<string, unknown> | null>(null);
  const [liveAgentCardStatus, setLiveAgentCardStatus] = useState<
    'idle' | 'checking' | 'connected' | 'unreachable'
  >('idle');

  const stageTimersRef = useRef<number[]>([]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  const clearStageTimers = () => {
    for (const id of stageTimersRef.current) {
      window.clearTimeout(id);
    }
    stageTimersRef.current = [];
  };

  const runAnimatedDemoRoute = useCallback(
    (text: string, presetId: PresetCategoryId | null, failureFlag: boolean) => {
      clearStageTimers();
      setIsRouting(true);
      setRoutingStage('classifying');
      setLiveError(null);

      const t1 = window.setTimeout(() => {
        setRoutingStage('switching');
      }, 140);

      const t2 = window.setTimeout(() => {
        setResult((prevResult) => {
          const next = simulateRoutingExecution(
            text,
            presetId,
            failureFlag,
            prevResult.finalModel
          );
          setSwitchHistory((prevHistory) => [
            {
              id: next.id,
              timestamp: next.timestamp,
              promptPreview: next.promptPreview,
              fromModel: prevResult.finalModel,
              toModel: next.finalModel,
              domain: next.domainLabel,
              costUsd: next.costUsd,
              latencyMs: next.latencyMs,
              cascadeTriggered: next.cascadeTriggered,
            },
            ...prevHistory.slice(0, 5),
          ]);
          return next;
        });
        setRoutingStage('complete');
        setIsRouting(false);
      }, 300);

      stageTimersRef.current.push(t1, t2);
    },
    []
  );

  const handlePlayDemoSequence = useCallback(() => {
    if (mode !== 'demo') return;
    clearStageTimers();
    setIsPlayingDemo(true);

    const greetingPreset = PRESET_TRANSCRIPTS.find((p) => p.id === 'casual-greeting');
    const animalPreset = PRESET_TRANSCRIPTS.find((p) => p.id === 'biology-science');
    if (!greetingPreset || !animalPreset) {
      setIsPlayingDemo(false);
      return;
    }

    setActivePresetId(greetingPreset.id);
    setTranscript(greetingPreset.transcript);
    runAnimatedDemoRoute(greetingPreset.transcript, greetingPreset.id, false);

    const step2 = window.setTimeout(() => {
      setActivePresetId(animalPreset.id);
      setTranscript(animalPreset.transcript);
      runAnimatedDemoRoute(animalPreset.transcript, animalPreset.id, false);
    }, 1550);

    const finish = window.setTimeout(() => {
      setIsPlayingDemo(false);
    }, 2350);

    stageTimersRef.current.push(step2, finish);
  }, [mode, runAnimatedDemoRoute]);

  const fetchLiveAgentCard = useCallback(async () => {
    setLiveAgentCardStatus('checking');
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3000);
    try {
      const response = await fetch(`${LIVE_SERVER_URL}/.well-known/agent-card.json`, {
        method: 'GET',
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} ${response.statusText}`);
      }
      const data = (await response.json()) as Record<string, unknown>;
      setLiveAgentCard(data);
      setLiveAgentCardStatus('connected');
      setLiveError(null);
    } catch (err) {
      setLiveAgentCardStatus('unreachable');
      setLiveError(
        err instanceof Error
          ? `Could not reach ${LIVE_SERVER_URL} (${err.message}).`
          : `Could not reach ${LIVE_SERVER_URL}.`
      );
    } finally {
      window.clearTimeout(timer);
    }
  }, []);

  const executeLiveRoute = useCallback(
    async (text: string, failureFlag: boolean) => {
      setIsRouting(true);
      setRoutingStage('classifying');
      setLiveError(null);
      const requestId = `req-${Math.random().toString(36).slice(2, 8)}`;
      const payload = buildJsonRpcRequest(text, failureFlag, requestId);
      const startedAt = performance.now();

      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 15000);

      try {
        const response = await fetch(LIVE_SERVER_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });

        setRoutingStage('switching');
        const elapsedMs = Math.round(performance.now() - startedAt);
        if (!response.ok) {
          throw new Error(`HTTP ${response.status} ${response.statusText}`);
        }

        const rpcResponse = (await response.json()) as Record<string, unknown>;
        const rpcResult = (rpcResponse.result ?? {}) as Record<string, unknown>;
        const metadata = (rpcResult.metadata ?? {}) as Record<string, unknown>;
        const artifacts = (rpcResult.artifacts ?? []) as Array<Record<string, unknown>>;

        let extractedSummary = '';
        let extractedItems: ActionItem[] = [];

        if (artifacts.length > 0) {
          const parts = (artifacts[0].parts ?? []) as Array<Record<string, unknown>>;
          for (const part of parts) {
            if (part.kind === 'data' && part.data && typeof part.data === 'object') {
              const dataObj = part.data as Record<string, unknown>;
              if (typeof dataObj.executive_summary === 'string') {
                extractedSummary = dataObj.executive_summary;
              }
              if (Array.isArray(dataObj.action_items)) {
                extractedItems = dataObj.action_items as ActionItem[];
              }
            } else if (part.kind === 'text' && typeof part.text === 'string') {
              extractedSummary = extractedSummary || part.text;
            }
          }
        }

        const finalTier: TierModel =
          metadata.final_tier === 'frontier-default' ? 'frontier-default' : 'fast-default';
        const initialTier: TierModel =
          metadata.initial_tier === 'frontier-default' ? 'frontier-default' : 'fast-default';
        const cascadeTriggered = Boolean(metadata.cascade_triggered);
        const severity = metadata.severity === 'critical' ? 'critical' : 'routine';

        const initialModel = getModelById(
          (metadata.initial_model as ModelId) ??
            (initialTier === 'fast-default' ? 'gpt-4o-mini' : 'gpt-4o-frontier')
        );
        const baseModel = getModelById(
          (metadata.final_model as ModelId) ??
            (finalTier === 'fast-default' ? 'gemini-flash' : 'claude-opus')
        );
        const specificAgentName = typeof metadata.specific_agent === 'string' ? metadata.specific_agent : baseModel.name;
        const finalModel: FleetModel = {
          ...baseModel,
          name: specificAgentName,
        };

        const costUsd =
          typeof metadata.task_cost_usd === 'number'
            ? metadata.task_cost_usd
            : finalTier === 'fast-default'
              ? FAST_COST_USD
              : FRONTIER_COST_USD;

        setResult((prevResult) => {
          const next: RoutingResult = {
            id: String(rpcResult.id ?? requestId),
            timestamp: new Date().toISOString(),
            promptPreview: text.trim().slice(0, 48) + (text.trim().length > 48 ? '...' : ''),
            category:
              (metadata.category as PresetCategoryId | 'custom') ?? activePresetId ?? 'custom',
            domainLabel:
              typeof metadata.domain_label === 'string'
                ? metadata.domain_label
                : 'Live A2A Task',
            complexityScore:
              typeof metadata.complexity_score === 'number'
                ? metadata.complexity_score
                : severity === 'critical'
                  ? 0.85
                  : 0.25,
            severity,
            initialTier,
            finalTier,
            initialModel,
            finalModel,
            previousModel: prevResult.finalModel,
            outcome: cascadeTriggered
              ? 'cascade-fallback'
              : finalTier === 'frontier-default'
                ? 'frontier-policy'
                : 'fast-direct',
            cascadeTriggered,
            cascadeReason:
              typeof metadata.cascade_reason === 'string' ? metadata.cascade_reason : undefined,
            routingReason:
              typeof metadata.routing_reason === 'string'
                ? metadata.routing_reason
                : `Live A2A response completed via ${finalModel.name}.`,
            latencyMs:
              typeof metadata.latency_ms === 'number' ? metadata.latency_ms : elapsedMs,
            costUsd,
            frontierBaselineUsd: FRONTIER_COST_USD,
            savingsUsd: Math.max(0, FRONTIER_COST_USD - costUsd),
            savingsPct: ((FRONTIER_COST_USD - costUsd) / FRONTIER_COST_USD) * 100,
            executiveSummary:
              extractedSummary || 'Live A2A server completed message/send task execution.',
            actionItems: extractedItems,
            sourceMode: 'live',
            jsonRpcRequest: payload,
            jsonRpcResponse: rpcResponse,
          };

          setSwitchHistory((prevHistory) => [
            {
              id: next.id,
              timestamp: next.timestamp,
              promptPreview: next.promptPreview,
              fromModel: prevResult.finalModel,
              toModel: next.finalModel,
              domain: next.domainLabel,
              costUsd: next.costUsd,
              latencyMs: next.latencyMs,
              cascadeTriggered: next.cascadeTriggered,
            },
            ...prevHistory.slice(0, 5),
          ]);
          return next;
        });

        setLiveAgentCardStatus('connected');
        setRoutingStage('complete');
      } catch (err) {
        setRoutingStage('idle');
        setLiveError(
          err instanceof Error
            ? `JSON-RPC POST failed (${err.message}).`
            : `Failed to connect to ${LIVE_SERVER_URL}.`
        );
      } finally {
        window.clearTimeout(timer);
        setIsRouting(false);
      }
    },
    [activePresetId]
  );

  const handleModeChange = (nextMode: ConnectionMode) => {
    setMode(nextMode);
    setLiveError(null);
    setIsPlayingDemo(false);
    if (nextMode === 'live') {
      void fetchLiveAgentCard();
    } else {
      runAnimatedDemoRoute(transcript, activePresetId, simulateFailure);
    }
  };

  const handleSelectPreset = (presetId: PresetCategoryId) => {
    const preset = PRESET_TRANSCRIPTS.find((p) => p.id === presetId);
    if (!preset) return;
    setIsPlayingDemo(false);
    setActivePresetId(presetId);
    setTranscript(preset.transcript);
    setLiveError(null);
    void executeLiveRoute(preset.transcript, simulateFailure);
  };

  const handleTranscriptChange = (value: string) => {
    setTranscript(value);
    const matching = PRESET_TRANSCRIPTS.find((p) => p.transcript === value);
    setActivePresetId(matching ? matching.id : null);
  };

  const handleToggleSimulateFailure = (checked: boolean) => {
    setSimulateFailure(checked);
    void executeLiveRoute(transcript, checked);
  };

  const handleRunRoute = () => {
    if (!transcript.trim()) return;
    setIsPlayingDemo(false);
    void executeLiveRoute(transcript, simulateFailure);
  };

  return (
    <div className="min-h-screen bg-[#F4FAFD] dark:bg-[#000000] text-[#090A0C] dark:text-[#DFF6FF] flex flex-col transition-colors">
      <Navbar
        activePage={activePage}
        onPageChange={setActivePage}
        theme={theme}
        onThemeChange={setTheme}
        mode={mode}
        onModeChange={handleModeChange}
        onOpenInspector={() => setIsInspectorOpen(true)}
        liveAgentCardStatus={liveAgentCardStatus}
        onCheckLiveServer={() => void fetchLiveAgentCard()}
        activeModelName={result.finalModel.name}
        activeModelCostUsd={result.costUsd}
        activeSavingsPct={result.savingsPct}
      />

      <main className="mx-auto w-full max-w-[1280px] flex-1 px-6 py-8">
        {activePage === 'router' ? (
          <LiveRoutingSimulator
            theme={theme}
            mode={mode}
            transcript={transcript}
            activePresetId={activePresetId}
            simulateFailure={simulateFailure}
            isRouting={isRouting}
            isPlayingDemo={isPlayingDemo}
            routingStage={routingStage}
            liveError={liveError}
            result={result}
            switchHistory={switchHistory}
            onSelectPreset={handleSelectPreset}
            onTranscriptChange={handleTranscriptChange}
            onToggleSimulateFailure={handleToggleSimulateFailure}
            onRunRoute={handleRunRoute}
            onPlayDemoSequence={handlePlayDemoSequence}
            onOpenInspector={() => setIsInspectorOpen(true)}
            onOpenCalculator={() => setActivePage('calculator')}
            onFallbackToDemo={() => handleModeChange('demo')}
          />
        ) : (
          <div className="space-y-8">
            <div>
              <button
                type="button"
                onClick={() => setActivePage('router')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A2289E] dark:text-[#C84FC4] hover:opacity-80 transition-opacity cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Back to Live Auto-Router
              </button>
            </div>

            <CostSavingsCalculator
              theme={theme}
              monthlyVolume={monthlyVolume}
              criticalSharePct={criticalSharePct}
              onVolumeChange={setMonthlyVolume}
              onCriticalShareChange={setCriticalSharePct}
            />

            <EvalBenchmarkPanel onOpenInspector={() => setIsInspectorOpen(true)} />
          </div>
        )}
      </main>

      <footer className="border-t border-[#CFE3EE] dark:border-[#23252C] bg-white dark:bg-[#050608] transition-colors">
        <div className="mx-auto flex max-w-[1280px] flex-col sm:flex-row items-center justify-between gap-2 px-6 py-4 text-xs text-zinc-500 dark:text-zinc-400">
          <span>Nasiko A2A Auto-Router</span>
          <span className="font-mono text-[#008A00] dark:text-[#00FF19]">
            A2A v0.3.0 · 72% Average Cost Reduction
          </span>
        </div>
      </footer>

      <A2AProtocolDrawer
        isOpen={isInspectorOpen}
        onClose={() => setIsInspectorOpen(false)}
        latestResult={result}
        mode={mode}
        liveAgentCard={liveAgentCard}
        liveAgentCardStatus={liveAgentCardStatus}
        onRefreshAgentCard={() => void fetchLiveAgentCard()}
      />
    </div>
  );
}
