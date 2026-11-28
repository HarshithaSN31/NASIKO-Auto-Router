import React, { useState, useEffect } from 'react';
import { Sparkles, ArrowRight, Zap, Check, X, ShieldAlert, Cpu } from 'lucide-react';
import { analyzePromptForDownshifting, type PromptRecommendation } from '../data/promptRefiner';

interface PromptOptimizerBannerProps {
  transcript: string;
  onApplyRecommendation: (simplifiedText: string) => void;
}

export function PromptOptimizerBanner({
  transcript,
  onApplyRecommendation,
}: PromptOptimizerBannerProps) {
  const [recommendation, setRecommendation] = useState<PromptRecommendation | null>(null);
  const [dismissedText, setDismissedText] = useState<string | null>(null);
  const [justApplied, setJustApplied] = useState(false);

  useEffect(() => {
    const trimmed = transcript.trim();
    if (!trimmed || trimmed === dismissedText) {
      setRecommendation(null);
      return;
    }

    const rec = analyzePromptForDownshifting(trimmed);
    // Don't show if user already applied it
    if (rec && rec.recommendedText.toLowerCase() === trimmed.toLowerCase()) {
      setRecommendation(null);
      return;
    }

    setRecommendation(rec);
  }, [transcript, dismissedText]);

  if (!recommendation) return null;

  const handleApply = () => {
    onApplyRecommendation(recommendation.recommendedText);
    setJustApplied(true);
    setRecommendation(null);
    setTimeout(() => setJustApplied(false), 2500);
  };

  const handleDismiss = () => {
    setDismissedText(transcript.trim());
    setRecommendation(null);
  };

  return (
    <div className="rounded-lg border border-amber-500/40 bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-emerald-500/10 p-3.5 shadow-sm text-xs space-y-2.5 transition-all">
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/20 pb-2">
        <div className="flex items-center gap-1.5 font-semibold text-amber-500 dark:text-amber-400">
          <Sparkles className="h-4 w-4" />
          <span>Cost Optimizer: Simplify Prompt to Shift Agent Tier</span>
        </div>

        {/* Shifting Pill */}
        <div className="flex items-center gap-1.5 font-mono text-[11px]">
          <span className="rounded bg-rose-500/10 text-rose-600 dark:text-rose-400 px-2 py-0.5 border border-rose-500/20">
            Big Frontier Agent (${recommendation.originalCostUsd.toFixed(4)})
          </span>
          <ArrowRight className="h-3 w-3 text-zinc-400" />
          <span className="rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-2 py-0.5 border border-emerald-500/20 font-bold">
            ⚡ Cheap Agent (${recommendation.recommendedCostUsd.toFixed(4)}) · Save {recommendation.savingsPct}%
          </span>
        </div>
      </div>

      {/* Suggested Phrasing */}
      <div>
        <p className="text-zinc-600 dark:text-zinc-300 text-[11px] mb-1 leading-relaxed">
          {recommendation.reason}
        </p>
        <div className="rounded border border-amber-500/30 bg-black/20 dark:bg-black/40 px-3 py-2 font-mono text-xs text-amber-600 dark:text-amber-200 flex items-start justify-between gap-2">
          <span>"{recommendation.recommendedText}"</span>
          <span className="shrink-0 text-[10px] font-sans font-medium text-emerald-500 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">
            {recommendation.specificationTag}
          </span>
        </div>
      </div>

      {/* Action buttons */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <span className="text-[10px] text-zinc-500 dark:text-zinc-400 italic">
          💡 You can run your original sentence or click below to downshift agent cost.
        </span>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDismiss}
            className="inline-flex items-center gap-1 text-[11px] text-zinc-500 dark:text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 px-2.5 py-1 rounded border border-transparent hover:border-zinc-500/30 cursor-pointer"
          >
            <X className="h-3 w-3" />
            Keep Original Sentence
          </button>

          <button
            type="button"
            onClick={handleApply}
            className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500 hover:bg-emerald-400 dark:bg-emerald-500 dark:hover:bg-emerald-400 px-3 py-1 font-semibold text-black text-[11px] transition-all shadow-sm shadow-emerald-500/20 cursor-pointer"
          >
            <Zap className="h-3.5 w-3.5 fill-current" />
            Apply Simplified Prompt (-{recommendation.savingsPct}% Cost)
          </button>
        </div>
      </div>
    </div>
  );
}
