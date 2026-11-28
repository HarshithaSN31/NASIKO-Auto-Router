import { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Braces,
  CheckCircle2,
  Cpu,
  MousePointer2,
  Play,
  ShieldAlert,
  Sparkles,
  Zap,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { MODEL_FLEET, PRESET_TRANSCRIPTS } from '../data/presets';
import { VoiceAgentMic } from './VoiceAgentMic';
import { PromptOptimizerBanner } from './PromptOptimizerBanner';
import type {
  ConnectionMode,
  ModelId,
  ModelSwitchEvent,
  PresetCategoryId,
  RoutingResult,
} from '../types/a2a';
import type { ThemeMode } from './Navbar';

interface LiveRoutingSimulatorProps {
  theme: ThemeMode;
  mode: ConnectionMode;
  transcript: string;
  activePresetId: PresetCategoryId | null;
  simulateFailure: boolean;
  isRouting: boolean;
  isPlayingDemo: boolean;
  routingStage: 'idle' | 'classifying' | 'switching' | 'complete';
  liveError: string | null;
  result: RoutingResult;
  switchHistory: ModelSwitchEvent[];
  onSelectPreset: (presetId: PresetCategoryId) => void;
  onTranscriptChange: (value: string) => void;
  onToggleSimulateFailure: (checked: boolean) => void;
  onRunRoute: () => void;
  onPlayDemoSequence: () => void;
  onOpenInspector: () => void;
  onOpenCalculator: () => void;
  onFallbackToDemo: () => void;
}

interface NodeGeometry {
  left: number;
  top: number;
  width: number;
  height: number;
  leftPort: { x: number; y: number };
  rightPort: { x: number; y: number };
  center: { x: number; y: number };
  column: 'cheap' | 'frontier';
}

const CANVAS_W = 860;
const CANVAS_H = 304;

const ROUTER_BOX = {
  left: 16,
  top: 84,
  width: 210,
  height: 136,
  rightPort: { x: 226, y: 152 },
  center: { x: 121, y: 152 },
};

const NODE_LAYOUT: Record<ModelId, NodeGeometry> = {
  'gpt-4o-mini': {
    left: 310,
    top: 18,
    width: 216,
    height: 74,
    leftPort: { x: 310, y: 55 },
    rightPort: { x: 526, y: 55 },
    center: { x: 418, y: 55 },
    column: 'cheap',
  },
  'gemini-flash': {
    left: 310,
    top: 115,
    width: 216,
    height: 74,
    leftPort: { x: 310, y: 152 },
    rightPort: { x: 526, y: 152 },
    center: { x: 418, y: 152 },
    column: 'cheap',
  },
  'claude-haiku': {
    left: 310,
    top: 212,
    width: 216,
    height: 74,
    leftPort: { x: 310, y: 249 },
    rightPort: { x: 526, y: 249 },
    center: { x: 418, y: 249 },
    column: 'cheap',
  },
  'claude-sonnet-bio': {
    left: 622,
    top: 18,
    width: 222,
    height: 74,
    leftPort: { x: 622, y: 55 },
    rightPort: { x: 844, y: 55 },
    center: { x: 733, y: 55 },
    column: 'frontier',
  },
  'gpt-4o-frontier': {
    left: 622,
    top: 115,
    width: 222,
    height: 74,
    leftPort: { x: 622, y: 152 },
    rightPort: { x: 844, y: 152 },
    center: { x: 733, y: 152 },
    column: 'frontier',
  },
  'claude-opus': {
    left: 622,
    top: 212,
    width: 222,
    height: 74,
    leftPort: { x: 622, y: 249 },
    rightPort: { x: 844, y: 249 },
    center: { x: 733, y: 249 },
    column: 'frontier',
  },
};

const SIMPLE_ROLES: Record<ModelId, string> = {
  'gpt-4o-mini': 'Simple chat & greetings',
  'gemini-flash': 'Meeting notes & sprint plans',
  'claude-haiku': 'Billing & routine triage',
  'claude-sonnet-bio': 'Animal, bio & research reports',
  'gpt-4o-frontier': 'Code architecture & P0 outages',
  'claude-opus': 'Compliance audits & fallback',
};

function computeShiftCurve(fromId: ModelId, toId: ModelId) {
  const from = NODE_LAYOUT[fromId];
  const to = NODE_LAYOUT[toId];

  if (from.column === 'cheap' && to.column === 'frontier') {
    const sx = from.rightPort.x;
    const sy = from.rightPort.y;
    const ex = to.leftPort.x - 4;
    const ey = to.leftPort.y;
    const mx = (sx + ex) / 2;
    return {
      path: `M ${sx} ${sy} C ${mx} ${sy}, ${mx} ${ey}, ${ex} ${ey}`,
      start: from.center,
      mid: { x: mx, y: (sy + ey) / 2 },
      end: { x: to.left + to.width - 28, y: to.top + 12 },
    };
  }

  if (from.column === 'frontier' && to.column === 'cheap') {
    const sx = from.leftPort.x;
    const sy = from.leftPort.y;
    const ex = to.rightPort.x + 4;
    const ey = to.rightPort.y;
    const mx = (sx + ex) / 2;
    return {
      path: `M ${sx} ${sy} C ${mx} ${sy}, ${mx} ${ey}, ${ex} ${ey}`,
      start: from.center,
      mid: { x: mx, y: (sy + ey) / 2 },
      end: { x: to.left + to.width - 28, y: to.top + 12 },
    };
  }

  if (from.column === 'cheap') {
    const sx = from.rightPort.x;
    const sy = from.rightPort.y;
    const ex = to.rightPort.x + 4;
    const ey = to.rightPort.y;
    const cx = sx + 50;
    return {
      path: `M ${sx} ${sy} C ${cx} ${sy}, ${cx} ${ey}, ${ex} ${ey}`,
      start: from.center,
      mid: { x: cx, y: (sy + ey) / 2 },
      end: { x: to.left + to.width - 28, y: to.top + 12 },
    };
  }

  const sx = from.leftPort.x;
  const sy = from.leftPort.y;
  const ex = to.leftPort.x - 4;
  const ey = to.leftPort.y;
  const cx = sx - 50;
  return {
    path: `M ${sx} ${sy} C ${cx} ${sy}, ${cx} ${ey}, ${ex} ${ey}`,
    start: from.center,
    mid: { x: cx, y: (sy + ey) / 2 },
    end: { x: to.left + to.width - 28, y: to.top + 12 },
  };
}

export function LiveRoutingSimulator({
  theme,
  mode,
  transcript,
  activePresetId,
  simulateFailure,
  isRouting,
  isPlayingDemo,
  routingStage,
  liveError,
  result,
  switchHistory,
  onSelectPreset,
  onTranscriptChange,
  onToggleSimulateFailure,
  onRunRoute,
  onPlayDemoSequence,
  onOpenInspector,
  onOpenCalculator,
  onFallbackToDemo,
}: LiveRoutingSimulatorProps) {
  const prefersReducedMotion = useReducedMotion();
  const isDark = theme === 'dark';

  const isFastFinal = result.finalTier === 'fast-default';
  const isCascade = result.cascadeTriggered;

  const quickExamples = useMemo(() => {
    const wanted: PresetCategoryId[] = [
      'casual-greeting',
      'biology-science',
      'code-architecture',
      'meeting-notes',
      'incident-postmortem',
    ];
    return wanted
      .map((id) => PRESET_TRANSCRIPTS.find((p) => p.id === id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));
  }, []);

  // Theme-adaptive semantic strokes matching the 5-color palette
  const cheapStroke = isDark ? '#00FF19' : '#008A00';
  const orchidStroke = isDark ? '#D45FD0' : '#A2289E';
  const idleStroke = isDark ? '#272A32' : '#C6DCE8';
  const activeColor = isFastFinal ? cheapStroke : orchidStroke;

  const modelChanged =
    result.previousModel !== null && result.previousModel.id !== result.finalModel.id;

  const targetLayout = NODE_LAYOUT[result.finalModel.id];
  const shiftCurve = useMemo(() => {
    if (result.previousModel && result.previousModel.id !== result.finalModel.id) {
      return computeShiftCurve(result.previousModel.id, result.finalModel.id);
    }
    return null;
  }, [result.previousModel, result.finalModel.id]);

  const cursorStart = shiftCurve ? shiftCurve.start : ROUTER_BOX.center;
  const cursorMid = shiftCurve
    ? shiftCurve.mid
    : {
        x: (ROUTER_BOX.rightPort.x + targetLayout.leftPort.x) / 2,
        y: (ROUTER_BOX.rightPort.y + targetLayout.leftPort.y) / 2,
      };
  const cursorEnd = shiftCurve
    ? shiftCurve.end
    : { x: targetLayout.left + targetLayout.width - 28, y: targetLayout.top + 12 };

  return (
    <div className="space-y-6">
      {/* Prompt & Controls Card */}
      <section className="rounded-lg border border-[#CFE3EE] dark:border-[#23252C] bg-white dark:bg-[#0B0C0F] p-6 space-y-4 transition-colors">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-semibold text-[#090A0C] dark:text-[#DFF6FF]">
              Smart Cost-Saver Model Router
            </h1>
            <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
              Simple questions route to lightweight cheap models. Complex research, animal biology, or critical bugs shift to big frontier models.
            </p>
          </div>

          <button
            type="button"
            onClick={onPlayDemoSequence}
            disabled={isPlayingDemo || mode === 'live'}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#A2289E]/45 dark:border-[#C84FC4]/60 bg-[#FCDDF9]/60 dark:bg-[#C84FC4]/15 px-3.5 py-2 font-mono text-xs font-medium text-[#A2289E] dark:text-[#FCDDF9] hover:bg-[#FCDDF9] dark:hover:bg-[#C84FC4]/25 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {isPlayingDemo ? 'Playing Switch Demo...' : 'Watch Auto-Switch Demo'}
          </button>
        </div>

        {/* Simple One-Click Prompt Examples */}
        <div className="flex flex-wrap gap-2">
          {quickExamples.map((preset) => {
            const isSelected = activePresetId === preset.id;
            const isCheap = preset.policyTarget === 'fast-default';
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset.id)}
                className={`inline-flex items-center gap-2 rounded-md border px-3 py-1.5 font-mono text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isSelected
                    ? isCheap
                      ? 'border-[#008A00] bg-[#008A00]/10 text-[#008A00] dark:border-[#00FF19] dark:bg-[#00FF19]/15 dark:text-[#00FF19]'
                      : 'border-[#A2289E] bg-[#FCDDF9]/70 text-[#A2289E] dark:border-[#C84FC4] dark:bg-[#C84FC4]/20 dark:text-[#FCDDF9]'
                    : 'border-[#CFE3EE] bg-[#F4FAFD] text-zinc-700 hover:border-[#090A0C]/40 dark:border-[#23252C] dark:bg-[#050608] dark:text-zinc-300 dark:hover:border-zinc-500'
                }`}
              >
                <span>{preset.label}</span>
                <span
                  className={`text-[10px] ${
                    isCheap
                      ? 'text-[#008A00] dark:text-[#00FF19]'
                      : 'text-[#A2289E] dark:text-[#C84FC4]'
                  }`}
                >
                  {isCheap ? 'cheap' : 'big'}
                </span>
              </button>
            );
          })}
        </div>

        {/* Input Box + Voice Agent + Send */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label htmlFor="transcript-input" className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Prompt / Transcript:
            </label>
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-zinc-400 font-mono hidden sm:inline">ElevenLabs Voice STT:</span>
              <VoiceAgentMic
                onTranscript={(spokenText) => onTranscriptChange(spokenText)}
                currentText={transcript}
                theme={theme}
                disabled={isRouting}
              />
            </div>
          </div>

          <div className="relative">
            <textarea
              id="transcript-input"
              rows={2}
              value={transcript}
              onChange={(e) => onTranscriptChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  onRunRoute();
                }
              }}
              placeholder='Try "scrape out hackathon with the hackathon windows" or click the Mic to speak...'
              className="w-full rounded-md border border-[#CFE3EE] dark:border-[#23252C] bg-[#F4FAFD] dark:bg-[#050608] px-4 py-3 font-mono text-xs leading-relaxed text-[#090A0C] dark:text-[#DFF6FF] placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:border-[#008A00] dark:focus:border-[#00FF19] focus:outline-none"
            />
          </div>

          {/* AI Prompt Refiner & Cost Downshifting Recommendation */}
          <PromptOptimizerBanner
            transcript={transcript}
            onApplyRecommendation={(simplified) => onTranscriptChange(simplified)}
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={simulateFailure}
                onChange={(e) => onToggleSimulateFailure(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-[#CFE3EE] dark:border-[#23252C] accent-[#A2289E] dark:accent-[#C84FC4] cursor-pointer"
              />
              <span>Test cheap-model failure escalation</span>
            </label>

            <button
              type="button"
              onClick={onRunRoute}
              disabled={isRouting || !transcript.trim()}
              className="inline-flex items-center gap-2 rounded-md bg-[#008A00] dark:bg-[#00FF19] px-4 py-2 text-xs font-semibold text-white dark:text-[#000000] hover:opacity-90 disabled:opacity-50 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              {isRouting ? 'Routing...' : 'Ask & Route'}
            </button>
          </div>
        </div>

        {/* Live Error Banner */}
        {liveError && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#A2289E]/50 dark:border-[#C84FC4]/60 bg-[#FCDDF9]/50 dark:bg-[#C84FC4]/15 px-4 py-3 text-xs text-[#090A0C] dark:text-[#FCDDF9]">
            <div className="flex items-center gap-2">
              <AlertTriangle
                className="h-4 w-4 text-[#A2289E] dark:text-[#C84FC4] shrink-0"
                aria-hidden="true"
              />
              <span>{liveError}</span>
            </div>
            <button
              type="button"
              onClick={onFallbackToDemo}
              className="rounded border border-[#A2289E]/50 dark:border-[#C84FC4]/60 bg-white dark:bg-[#000000] px-3 py-1 font-mono text-[11px] text-[#A2289E] dark:text-[#FCDDF9] cursor-pointer"
            >
              Use Demo Mode
            </button>
          </div>
        )}
      </section>

      {/* Spacious Anti-Gravity Visual Stage (Framed cleanly like reference window) */}
      <section className="rounded-lg border border-[#CFE3EE] dark:border-[#00FF19]/45 bg-white dark:bg-[#0B0C0F] p-6 space-y-4 transition-colors">
        {/* Live Switch Status Bar */}
        <AnimatePresence mode="wait">
          <motion.div
            key={`${result.id}-${result.finalModel.id}`}
            initial={prefersReducedMotion ? false : { opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.16 }}
            className="flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
              {modelChanged && result.previousModel ? (
                <>
                  <span className="text-zinc-500 dark:text-zinc-400">Shifted:</span>
                  <span className="rounded bg-[#F4FAFD] dark:bg-[#050608] px-2 py-0.5 text-zinc-500 dark:text-zinc-400 line-through">
                    {result.previousModel.name}
                  </span>
                  <ArrowRight
                    className="h-3.5 w-3.5 text-[#A2289E] dark:text-[#C84FC4]"
                    aria-hidden="true"
                  />
                  <span className="rounded border border-[#A2289E]/50 dark:border-[#C84FC4]/70 bg-[#FCDDF9]/70 dark:bg-[#C84FC4]/20 px-2 py-0.5 font-semibold text-[#A2289E] dark:text-[#FCDDF9]">
                    {result.finalModel.name}
                  </span>
                </>
              ) : (
                <>
                  <span className="text-zinc-500 dark:text-zinc-400">Assigned Agent:</span>
                  <span className="rounded border border-[#008A00]/45 dark:border-[#00FF19]/60 bg-[#008A00]/10 dark:bg-[#00FF19]/15 px-2 py-0.5 font-semibold text-[#008A00] dark:text-[#00FF19]">
                    {result.finalModel.name}
                  </span>
                </>
              )}
              <span className="text-zinc-300 dark:text-zinc-700">·</span>
              <span className="text-[#090A0C] dark:text-[#DFF6FF]">{result.domainLabel}</span>
            </div>

            <div className="font-mono text-xs text-zinc-600 dark:text-zinc-400 tabular-nums">
              Cost:{' '}
              <strong className="text-[#090A0C] dark:text-white">
                ${result.costUsd.toFixed(4)}
              </strong>
              {result.savingsPct > 0 && (
                <span className="ml-2 text-[#008A00] dark:text-[#00FF19]">
                  (-{result.savingsPct.toFixed(0)}%)
                </span>
              )}
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Anti-Gravity Field */}
        <div className="rounded-md border border-[#CFE3EE] dark:border-[#23252C] bg-[#EBF6FC] dark:bg-[#000000] p-4 overflow-x-auto transition-colors">
          <div className="relative mx-auto" style={{ width: `${CANVAS_W}px` }}>
            <div className="flex items-center justify-between pb-2 px-2 text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
              <span>1. SMART ROUTER</span>
              <span>2. CHEAP MODELS (Fast &amp; Low Cost)</span>
              <span>3. BIG MODELS (Research &amp; Critical)</span>
            </div>

            <div
              className="relative"
              style={{ width: `${CANVAS_W}px`, height: `${CANVAS_H}px` }}
            >
              <svg
                className="pointer-events-none absolute inset-0 h-full w-full"
                viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`}
                aria-hidden="true"
              >
                <defs>
                  <radialGradient id="antigrav-glow" cx="65%" cy="45%" r="55%">
                    <stop offset="0%" stopColor={activeColor} stopOpacity={isDark ? '0.16' : '0.12'} />
                    <stop
                      offset="100%"
                      stopColor={isDark ? '#000000' : '#EBF6FC'}
                      stopOpacity="0"
                    />
                  </radialGradient>
                  <marker
                    id="arrow-cheap"
                    viewBox="0 0 10 10"
                    refX="8"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 10 5 L 0 9 z" fill={cheapStroke} />
                  </marker>
                  <marker
                    id="arrow-orchid"
                    viewBox="0 0 10 10"
                    refX="8"
                    refY="5"
                    markerWidth="7"
                    markerHeight="7"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 10 5 L 0 9 z" fill={orchidStroke} />
                  </marker>
                </defs>

                <rect width={CANVAS_W} height={CANVAS_H} fill="url(#antigrav-glow)" />

                {MODEL_FLEET.map((model) => {
                  const geom = NODE_LAYOUT[model.id];
                  const isFinalTarget = result.finalModel.id === model.id;
                  const isInitialTarget = result.initialModel.id === model.id;
                  const isActiveBranch = isFinalTarget || (isCascade && isInitialTarget);

                  const sx = ROUTER_BOX.rightPort.x;
                  const sy = ROUTER_BOX.rightPort.y;
                  const ex = geom.leftPort.x - 4;
                  const ey = geom.leftPort.y;
                  const mx = (sx + ex) / 2;

                  const d =
                    geom.column === 'cheap'
                      ? `M ${sx} ${sy} C ${mx} ${sy}, ${mx} ${ey}, ${ex} ${ey}`
                      : `M ${sx} ${sy} C ${sx + 56} ${sy}, ${ex - 96} ${ey}, ${ex} ${ey}`;

                  const strokeColor = isFinalTarget
                    ? activeColor
                    : isCascade && isInitialTarget
                      ? orchidStroke
                      : idleStroke;

                  const markerId = isFinalTarget
                    ? isFastFinal
                      ? 'url(#arrow-cheap)'
                      : 'url(#arrow-orchid)'
                    : undefined;

                  return (
                    <path
                      key={model.id}
                      d={d}
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth={isActiveBranch ? 2.2 : 1.1}
                      strokeOpacity={isActiveBranch ? 0.95 : 0.7}
                      strokeDasharray={isActiveBranch ? '6 6' : undefined}
                      markerEnd={markerId}
                      className={
                        isActiveBranch && !prefersReducedMotion ? 'animate-dash-flow' : ''
                      }
                    />
                  );
                })}

                {shiftCurve && (
                  <g key={`shift-${result.id}`}>
                    <motion.path
                      d={shiftCurve.path}
                      fill="none"
                      stroke={orchidStroke}
                      strokeWidth="5"
                      strokeOpacity="0.2"
                      initial={prefersReducedMotion ? false : { pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
                    />
                    <motion.path
                      d={shiftCurve.path}
                      fill="none"
                      stroke={orchidStroke}
                      strokeWidth="2.6"
                      strokeDasharray="6 6"
                      markerEnd="url(#arrow-orchid)"
                      initial={prefersReducedMotion ? false : { pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
                      className={!prefersReducedMotion ? 'animate-dash-flow' : ''}
                    />
                  </g>
                )}

                {isCascade && !shiftCurve && (
                  <motion.path
                    d={computeShiftCurve(result.initialModel.id, 'claude-opus').path}
                    fill="none"
                    stroke={orchidStroke}
                    strokeWidth="2.6"
                    strokeDasharray="5 5"
                    markerEnd="url(#arrow-orchid)"
                    initial={prefersReducedMotion ? false : { pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.55 }}
                    className={!prefersReducedMotion ? 'animate-dash-flow' : ''}
                  />
                )}
              </svg>

              {/* Router Hub */}
              <motion.div
                animate={
                  prefersReducedMotion
                    ? undefined
                    : { y: routingStage === 'classifying' ? -4 : [0, -3, 0] }
                }
                transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
                style={{
                  left: `${ROUTER_BOX.left}px`,
                  top: `${ROUTER_BOX.top}px`,
                  width: `${ROUTER_BOX.width}px`,
                  height: `${ROUTER_BOX.height}px`,
                }}
                className="absolute rounded-lg border border-[#CFE3EE] dark:border-[#23252C] bg-white dark:bg-[#0B0C0F] p-3.5 flex flex-col justify-between shadow-sm"
              >
                <div>
                  <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold text-[#008A00] dark:text-[#00FF19]">
                    <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
                    AUTO-ROUTER
                  </div>
                  <div className="mt-1.5 text-xs font-semibold text-[#090A0C] dark:text-[#DFF6FF] truncate">
                    {result.domainLabel}
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between font-mono text-[10px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                    <span>Task Difficulty</span>
                    <span>{Math.round(result.complexityScore * 100)}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EBF6FC] dark:bg-zinc-800">
                    <motion.div
                      className="h-full rounded-full"
                      initial={false}
                      animate={{
                        width: `${Math.round(result.complexityScore * 100)}%`,
                        backgroundColor: activeColor,
                      }}
                      transition={{ type: 'spring', stiffness: 260, damping: 24 }}
                    />
                  </div>
                </div>

                <div className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                  {isFastFinal ? 'Using Cheap Tier' : 'Using Big Tier'}
                </div>
              </motion.div>

              {/* 6 Floating Model Nodes */}
              {MODEL_FLEET.map((model, idx) => {
                const geom = NODE_LAYOUT[model.id];
                const isSelected = result.finalModel.id === model.id;
                const isPrevious =
                  result.previousModel?.id === model.id &&
                  result.previousModel?.id !== result.finalModel.id;
                const isFailedSource = isCascade && result.initialModel.id === model.id;
                const isCheap = model.tier === 'fast-default';

                let cardStyle =
                  'border-[#CFE3EE] bg-white/95 opacity-85 dark:border-[#23252C] dark:bg-[#0B0C0F]/95 dark:opacity-75';
                if (isSelected) {
                  cardStyle = isCheap
                    ? 'border-[#008A00] bg-[#DFF6FF]/70 shadow-md dark:border-[#00FF19] dark:bg-[#00FF19]/12 dark:shadow-[0_0_24px_rgba(0,255,25,0.2)]'
                    : 'border-[#A2289E] bg-[#FCDDF9]/75 shadow-md dark:border-[#C84FC4] dark:bg-[#C84FC4]/18 dark:shadow-[0_0_24px_rgba(200,79,196,0.25)]';
                } else if (isFailedSource) {
                  cardStyle =
                    'border-[#A2289E]/70 bg-[#FCDDF9]/50 dark:border-[#C84FC4]/70 dark:bg-[#C84FC4]/15';
                } else if (isPrevious) {
                  cardStyle =
                    'border-[#A2289E]/45 bg-[#FCDDF9]/30 dark:border-[#C84FC4]/50 dark:bg-[#0B0C0F] opacity-95';
                }

                return (
                  <motion.div
                    key={model.id}
                    style={{
                      left: `${geom.left}px`,
                      top: `${geom.top}px`,
                      width: `${geom.width}px`,
                      height: `${geom.height}px`,
                    }}
                    animate={
                      prefersReducedMotion
                        ? undefined
                        : {
                            y: isSelected ? -4 : [0, idx % 2 === 0 ? -3 : 3, 0],
                            scale: isSelected ? 1.03 : 1,
                          }
                    }
                    transition={
                      isSelected
                        ? { type: 'spring', stiffness: 320, damping: 22 }
                        : { duration: 3.8 + idx * 0.35, repeat: Infinity, ease: 'easeInOut' }
                    }
                    className={`absolute rounded-lg border px-3 py-2 flex flex-col justify-between transition-colors ${cardStyle}`}
                  >
                    {isSelected && (
                      <motion.div
                        layoutId="active-model-halo"
                        transition={{ type: 'spring', stiffness: 340, damping: 26 }}
                        className={`pointer-events-none absolute -inset-px rounded-lg border ${
                          isCheap
                            ? 'border-[#008A00] dark:border-[#00FF19]'
                            : 'border-[#A2289E] dark:border-[#C84FC4]'
                        }`}
                      />
                    )}

                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-[#090A0C] dark:text-white">
                        {model.name}
                      </span>
                      <span
                        className={`font-mono text-[11px] tabular-nums shrink-0 ${
                          isCheap
                            ? 'text-[#008A00] dark:text-[#00FF19]'
                            : 'text-[#A2289E] dark:text-[#C84FC4]'
                        }`}
                      >
                        ${model.costPerTaskUsd.toFixed(4)}
                      </span>
                    </div>

                    <div className="truncate text-[11px] text-zinc-600 dark:text-zinc-400">
                      {SIMPLE_ROLES[model.id]}
                    </div>

                    <div className="font-mono text-[10px]">
                      {isSelected ? (
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${
                            isCheap
                              ? 'text-[#008A00] dark:text-[#00FF19]'
                              : 'text-[#A2289E] dark:text-[#FCDDF9]'
                          }`}
                        >
                          <Zap className="h-3 w-3" aria-hidden="true" />
                          {isCascade ? 'ESCALATED' : `ACTIVE · ${model.avgLatencyMs}ms`}
                        </span>
                      ) : isFailedSource ? (
                        <span className="font-semibold text-[#A2289E] dark:text-[#C84FC4]">
                          FAILED → SHIFTING
                        </span>
                      ) : isPrevious ? (
                        <span className="text-[#A2289E] dark:text-[#FCDDF9]/80">PREVIOUS</span>
                      ) : (
                        <span className="text-zinc-400 dark:text-zinc-500">{model.provider}</span>
                      )}
                    </div>
                  </motion.div>
                );
              })}

              {/* Traveling Cursor & Arrow Label */}
              <motion.div
                key={`cursor-${result.id}`}
                initial={
                  prefersReducedMotion
                    ? { left: cursorEnd.x, top: cursorEnd.y }
                    : { left: cursorStart.x, top: cursorStart.y, scale: 0.9 }
                }
                animate={{
                  left: [cursorStart.x, cursorMid.x, cursorEnd.x],
                  top: [cursorStart.y, cursorMid.y - 14, cursorEnd.y],
                  scale: [0.95, 1.12, 1],
                }}
                transition={{
                  duration: prefersReducedMotion ? 0 : 0.72,
                  times: [0, 0.5, 1],
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="pointer-events-none absolute z-30 flex items-start gap-1.5"
              >
                <MousePointer2
                  className="h-5 w-5 text-[#A2289E] fill-[#A2289E] dark:text-[#00FF19] dark:fill-[#00FF19] drop-shadow-md"
                  aria-hidden="true"
                />
                <div className="rounded border border-[#A2289E] dark:border-[#00FF19] bg-white/95 dark:bg-[#000000]/95 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#090A0C] dark:text-[#DFF6FF] shadow-lg whitespace-nowrap">
                  {modelChanged ? `→ ${result.finalModel.name}` : result.finalModel.name}
                </div>
              </motion.div>
            </div>
          </div>
        </div>

        {/* Compact Switch Trail */}
        {switchHistory.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
            <span className="text-zinc-500 dark:text-zinc-400">Recent:</span>
            {switchHistory.slice(0, 3).map((evt) => (
              <span
                key={evt.id}
                className="rounded border border-[#CFE3EE] dark:border-[#23252C] bg-[#F4FAFD] dark:bg-[#050608] px-2.5 py-1 text-zinc-700 dark:text-zinc-300"
              >
                &ldquo;{evt.promptPreview.slice(0, 22)}
                {evt.promptPreview.length > 22 ? '...' : ''}&rdquo; →{' '}
                <strong
                  className={
                    evt.toModel.tier === 'fast-default'
                      ? 'text-[#008A00] dark:text-[#00FF19]'
                      : 'text-[#A2289E] dark:text-[#C84FC4]'
                  }
                >
                  {evt.toModel.name}
                </strong>
              </span>
            ))}
          </div>
        )}
      </section>

      {/* Clean, Simple Result Card */}
      <section className="rounded-lg border border-[#CFE3EE] dark:border-[#23252C] bg-white dark:bg-[#0B0C0F] p-6 space-y-4 transition-colors">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#CFE3EE] dark:border-[#23252C] pb-3">
          <div className="flex items-center gap-2">
            {isFastFinal ? (
              <CheckCircle2
                className="h-4 w-4 text-[#008A00] dark:text-[#00FF19]"
                aria-hidden="true"
              />
            ) : (
              <ShieldAlert
                className="h-4 w-4 text-[#A2289E] dark:text-[#C84FC4]"
                aria-hidden="true"
              />
            )}
            <h2 className="text-sm font-semibold text-[#090A0C] dark:text-[#DFF6FF]">
              Transcript Answer &amp; Analysis ({result.finalModel.name})
            </h2>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
              Powered by Gemini API
            </span>
          </div>

          <div className="flex items-center gap-3 font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
            <span>{result.latencyMs} ms</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#090A0C] dark:text-white">${result.costUsd.toFixed(4)}</span>
          </div>
        </div>

        {/* AI Answer / Executive Summary */}
        <div className="space-y-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 font-mono">
            Answer &amp; Output:
          </span>
          <div className="rounded-md border border-[#CFE3EE]/60 dark:border-[#23252C] bg-[#F4FAFD]/50 dark:bg-[#050608] p-4 text-xs leading-relaxed text-zinc-800 dark:text-zinc-200 whitespace-pre-wrap font-mono">
            {result.executiveSummary}
          </div>
        </div>

        {/* Action Items / Deliverables Grid */}
        {result.actionItems && result.actionItems.length > 0 && (
          <div className="space-y-2 pt-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 font-mono">
              Key Decisions &amp; Action Items:
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {result.actionItems.map((item, idx) => (
                <div
                  key={idx}
                  className="rounded-md border border-[#CFE3EE] dark:border-[#23252C] bg-[#F4FAFD] dark:bg-[#090D16] p-3 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#090A0C] dark:text-[#DFF6FF] truncate">
                      👤 {item.owner}
                    </span>
                    <span className="text-[10px] font-mono text-emerald-500 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20 shrink-0">
                      📅 {item.deadline}
                    </span>
                  </div>
                  <p className="text-zinc-600 dark:text-zinc-400 text-[11px] leading-snug">
                    {item.task}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="text-xs text-zinc-600 dark:text-zinc-400 border-t border-[#CFE3EE] dark:border-[#23252C] pt-3 flex flex-wrap items-center justify-between gap-3">
          <span>
            <strong className="text-[#090A0C] dark:text-white">
              Why {result.finalModel.name}:
            </strong>{' '}
            {result.routingReason}
          </span>

          <div className="flex items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={onOpenCalculator}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#008A00] dark:text-[#00FF19] hover:opacity-80 transition-opacity cursor-pointer"
            >
              Calculate Monthly Savings
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onOpenInspector}
              className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 hover:text-[#090A0C] dark:text-zinc-400 dark:hover:text-white transition-colors cursor-pointer"
            >
              <Braces className="h-3.5 w-3.5" aria-hidden="true" />
              JSON
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
