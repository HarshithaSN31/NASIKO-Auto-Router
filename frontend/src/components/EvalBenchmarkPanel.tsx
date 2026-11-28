import { CheckCircle2, Code2, Lock } from 'lucide-react';
import { BENCHMARK_STRATEGIES, CATEGORY_EVAL_METRICS } from '../data/presets';

interface EvalBenchmarkPanelProps {
  onOpenInspector: () => void;
}

export function EvalBenchmarkPanel({ onOpenInspector }: EvalBenchmarkPanelProps) {
  return (
    <section id="eval-gate" className="space-y-6">
      {/* Compact Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[#090A0C] dark:text-[#DFF6FF]">
            Quality &amp; Cost Benchmark
          </h2>
          <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
            Auto-routing cuts 72% of cost with zero drop in quality (86.7% Pass@1).
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenInspector}
          className="inline-flex items-center gap-2 rounded-md border border-[#CFE3EE] dark:border-[#23252C] bg-white dark:bg-[#0B0C0F] px-3.5 py-2 font-mono text-xs text-[#090A0C] dark:text-[#DFF6FF] hover:border-[#008A00] dark:hover:border-[#00FF19] transition-colors cursor-pointer"
        >
          <Code2 className="h-3.5 w-3.5 text-[#008A00] dark:text-[#00FF19]" aria-hidden="true" />
          View Policy JSON
        </button>
      </div>

      {/* Compact Strategy Comparison Table */}
      <div className="rounded-lg border border-[#CFE3EE] dark:border-[#23252C] bg-white dark:bg-[#0B0C0F] overflow-hidden transition-colors">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#CFE3EE] dark:border-[#23252C] bg-[#F4FAFD] dark:bg-[#050608] text-zinc-600 dark:text-zinc-400">
                <th className="px-6 py-3 font-medium">Strategy</th>
                <th className="px-4 py-3 font-medium text-right">Quality</th>
                <th className="px-4 py-3 font-medium text-right">15-Task Cost</th>
                <th className="px-4 py-3 font-medium text-right">Savings</th>
                <th className="px-6 py-3 font-medium">Safety</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#CFE3EE] dark:divide-[#23252C]">
              {BENCHMARK_STRATEGIES.map((row) => (
                <tr
                  key={row.id}
                  className={
                    row.isWinner
                      ? 'bg-[#DFF6FF]/55 dark:bg-[#00FF19]/[0.07]'
                      : 'hover:bg-[#F4FAFD] dark:hover:bg-[#050608]/60 transition-colors'
                  }
                >
                  <td className="px-6 py-3.5 font-semibold text-[#090A0C] dark:text-white">
                    {row.strategy}
                    {row.isWinner && (
                      <span className="ml-2 rounded border border-[#008A00]/45 dark:border-[#00FF19]/60 bg-[#008A00]/10 dark:bg-[#00FF19]/15 px-1.5 py-0.5 font-mono text-[10px] text-[#008A00] dark:text-[#00FF19]">
                        BEST
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-[#090A0C] dark:text-white tabular-nums">
                    {row.passAt1}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-zinc-700 dark:text-zinc-300 tabular-nums">
                    {row.batchCost}
                  </td>
                  <td
                    className={`px-4 py-3.5 text-right font-mono font-semibold tabular-nums ${
                      row.isWinner
                        ? 'text-[#008A00] dark:text-[#00FF19]'
                        : 'text-zinc-600 dark:text-zinc-300'
                    }`}
                  >
                    {row.savings}
                  </td>
                  <td className="px-6 py-3.5 font-mono text-[11px] text-zinc-600 dark:text-zinc-400">
                    {row.riskProfile}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Compact Per-Category Rules */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {CATEGORY_EVAL_METRICS.map((item) => {
          const isApprovedFast = item.gateStatus === 'approved-fast';
          return (
            <div
              key={item.category}
              className="rounded-lg border border-[#CFE3EE] dark:border-[#23252C] bg-white dark:bg-[#0B0C0F] p-3.5 space-y-2 transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-[#090A0C] dark:text-white truncate">
                  {item.category}
                </span>
                {isApprovedFast ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#008A00] dark:text-[#00FF19] shrink-0" />
                ) : (
                  <Lock className="h-3.5 w-3.5 text-[#A2289E] dark:text-[#C84FC4] shrink-0" />
                )}
              </div>

              <div className="flex items-center justify-between font-mono text-[11px] tabular-nums">
                <span className="text-zinc-500 dark:text-zinc-400">Retention</span>
                <span
                  className={
                    isApprovedFast
                      ? 'text-[#008A00] dark:text-[#00FF19]'
                      : 'text-[#A2289E] dark:text-[#C84FC4]'
                  }
                >
                  {item.retentionRate.toFixed(0)}%
                </span>
              </div>

              <div className="font-mono text-[11px]">
                <span
                  className={
                    isApprovedFast
                      ? 'text-[#008A00] dark:text-[#00FF19]'
                      : 'text-[#A2289E] dark:text-[#C84FC4]'
                  }
                >
                  {item.policyTier}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
