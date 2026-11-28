import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { FAST_COST_USD, FRONTIER_COST_USD } from '../data/presets';
import type { ThemeMode } from './Navbar';

interface CostSavingsCalculatorProps {
  theme: ThemeMode;
  monthlyVolume: number;
  criticalSharePct: number;
  onVolumeChange: (value: number) => void;
  onCriticalShareChange: (value: number) => void;
}

const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

const integerFormatter = new Intl.NumberFormat('en-US');

export function CostSavingsCalculator({
  theme,
  monthlyVolume,
  criticalSharePct,
  onVolumeChange,
  onCriticalShareChange,
}: CostSavingsCalculatorProps) {
  const isDark = theme === 'dark';

  const metrics = useMemo(() => {
    const criticalRatio = criticalSharePct / 100;
    const routineRatio = 1 - criticalRatio;

    const allFrontierMonthly = monthlyVolume * FRONTIER_COST_USD;
    const allCheapMonthly = monthlyVolume * FAST_COST_USD;
    const autoRoutedMonthly =
      monthlyVolume * (routineRatio * FAST_COST_USD + criticalRatio * FRONTIER_COST_USD);

    const monthlySavings = Math.max(0, allFrontierMonthly - autoRoutedMonthly);
    const annualizedSavings = monthlySavings * 12;
    const savingsPct =
      allFrontierMonthly > 0 ? (monthlySavings / allFrontierMonthly) * 100 : 0;

    const blendedPerTask =
      routineRatio * FAST_COST_USD + criticalRatio * FRONTIER_COST_USD;

    const routineTasks = Math.round(monthlyVolume * routineRatio);
    const criticalTasks = monthlyVolume - routineTasks;

    const chartData = [
      {
        name: 'All Big Models',
        cost: Number(allFrontierMonthly.toFixed(2)),
        fill: isDark ? '#C84FC4' : '#A2289E',
      },
      {
        name: 'Auto-Routed',
        cost: Number(autoRoutedMonthly.toFixed(2)),
        fill: isDark ? '#00FF19' : '#008A00',
      },
      {
        name: 'All Cheap Models',
        cost: Number(allCheapMonthly.toFixed(2)),
        fill: isDark ? '#DFF6FF' : '#7BC4E2',
      },
    ];

    return {
      allFrontierMonthly,
      autoRoutedMonthly,
      monthlySavings,
      annualizedSavings,
      savingsPct,
      blendedPerTask,
      routineTasks,
      criticalTasks,
      routineShiftPct: routineRatio * 100,
      chartData,
    };
  }, [monthlyVolume, criticalSharePct, isDark]);

  return (
    <section
      id="cost-calculator"
      className="rounded-lg border border-[#CFE3EE] dark:border-[#23252C] bg-white dark:bg-[#0B0C0F] p-6 space-y-6 transition-colors"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#CFE3EE] dark:border-[#23252C] pb-4">
        <div>
          <h1 className="text-lg font-semibold text-[#090A0C] dark:text-[#DFF6FF]">
            Cost Saver Calculator
          </h1>
          <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
            Estimate monthly and yearly savings by shifting simple requests to cheap models.
          </p>
        </div>

        <div className="font-mono text-xs text-zinc-600 dark:text-zinc-300 tabular-nums">
          Blended rate:{' '}
          <strong className="text-[#008A00] dark:text-[#00FF19]">
            ${metrics.blendedPerTask.toFixed(4)}
          </strong>{' '}
          / request
        </div>
      </div>

      {/* 2-Column Clean Layout: Controls + Savings on Left, Chart on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-5 space-y-6">
          {/* Volume Slider */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-4">
              <label
                htmlFor="volume-slider"
                className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Monthly Requests
              </label>
              <span className="font-mono text-sm font-semibold text-[#090A0C] dark:text-white tabular-nums">
                {integerFormatter.format(monthlyVolume)}
              </span>
            </div>
            <input
              id="volume-slider"
              type="range"
              min={1000}
              max={1000000}
              step={1000}
              value={monthlyVolume}
              onChange={(e) => onVolumeChange(Number(e.target.value))}
              className="nasiko-slider w-full"
            />
            <div className="flex justify-between font-mono text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
              <span>1,000</span>
              <span>1,000,000</span>
            </div>
          </div>

          {/* Complex Task Share Slider */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-4">
              <label
                htmlFor="critical-slider"
                className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Complex / Research Requests (%)
              </label>
              <span className="font-mono text-sm font-semibold text-[#A2289E] dark:text-[#C84FC4] tabular-nums">
                {criticalSharePct.toFixed(1)}%
              </span>
            </div>
            <input
              id="critical-slider"
              type="range"
              min={5}
              max={50}
              step={0.1}
              value={criticalSharePct}
              onChange={(e) => onCriticalShareChange(Number(e.target.value))}
              className="nasiko-slider w-full"
            />
            <div className="flex justify-between font-mono text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
              <span>5% complex</span>
              <span>13.3% typical</span>
              <span>50% complex</span>
            </div>
          </div>

          {/* 3 Clean Savings Callouts */}
          <div className="grid grid-cols-3 gap-3 rounded-md border border-[#008A00]/35 dark:border-[#00FF19]/45 bg-[#DFF6FF]/50 dark:bg-[#050608] p-4">
            <div>
              <div className="text-[11px] text-zinc-600 dark:text-zinc-400">Monthly Saved</div>
              <div className="mt-1 font-mono text-xl font-semibold text-[#008A00] dark:text-[#00FF19] tabular-nums">
                {currencyFormatter.format(metrics.monthlySavings)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-zinc-600 dark:text-zinc-400">Yearly Saved</div>
              <div className="mt-1 font-mono text-xl font-semibold text-[#090A0C] dark:text-white tabular-nums">
                {currencyFormatter.format(metrics.annualizedSavings)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-zinc-600 dark:text-zinc-400">Cost Cut</div>
              <div className="mt-1 font-mono text-xl font-semibold text-[#A2289E] dark:text-[#FCDDF9] tabular-nums">
                {metrics.savingsPct.toFixed(0)}%
              </div>
            </div>
          </div>

          {/* Traffic Split */}
          <div className="flex items-center justify-between font-mono text-xs text-zinc-600 dark:text-zinc-400 tabular-nums border-t border-[#CFE3EE] dark:border-[#23252C] pt-3">
            <span>
              Cheap tier:{' '}
              <strong className="text-[#008A00] dark:text-[#00FF19]">
                {integerFormatter.format(metrics.routineTasks)}
              </strong>{' '}
              ({metrics.routineShiftPct.toFixed(1)}%)
            </span>
            <span>
              Big tier:{' '}
              <strong className="text-[#A2289E] dark:text-[#C84FC4]">
                {integerFormatter.format(metrics.criticalTasks)}
              </strong>{' '}
              ({criticalSharePct.toFixed(1)}%)
            </span>
          </div>
        </div>

        {/* Chart */}
        <div className="lg:col-span-7">
          <div className="h-[280px] w-full rounded-md border border-[#CFE3EE] dark:border-[#23252C] bg-[#F4FAFD] dark:bg-[#000000] p-4 transition-colors">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={metrics.chartData}
                margin={{ top: 14, right: 16, left: 6, bottom: 4 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={isDark ? '#23252C' : '#CFE3EE'}
                  vertical={false}
                />
                <XAxis
                  dataKey="name"
                  stroke={isDark ? '#9CA3AF' : '#4B5563'}
                  tick={{
                    fill: isDark ? '#DFF6FF' : '#090A0C',
                    fontSize: 12,
                    fontFamily: 'JetBrains Mono',
                  }}
                  axisLine={{ stroke: isDark ? '#23252C' : '#CFE3EE' }}
                  tickLine={false}
                />
                <YAxis
                  stroke={isDark ? '#9CA3AF' : '#4B5563'}
                  tick={{
                    fill: isDark ? '#9CA3AF' : '#4B5563',
                    fontSize: 11,
                    fontFamily: 'JetBrains Mono',
                  }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) =>
                    v >= 1000 ? `$${(v / 1000).toFixed(1)}k` : `$${v}`
                  }
                />
                <Tooltip
                  cursor={{
                    fill: isDark ? 'rgba(223,246,255,0.05)' : 'rgba(162,40,158,0.05)',
                  }}
                  contentStyle={{
                    backgroundColor: isDark ? '#0B0C0F' : '#FFFFFF',
                    borderColor: isDark ? '#23252C' : '#CFE3EE',
                    borderRadius: '6px',
                    fontFamily: 'JetBrains Mono, monospace',
                    fontSize: '12px',
                    color: isDark ? '#DFF6FF' : '#090A0C',
                  }}
                  formatter={(value: unknown) => [
                    currencyFormatter.format(Number(value ?? 0)),
                    'Monthly Cost',
                  ]}
                />
                <Bar dataKey="cost" radius={[4, 4, 0, 0]} maxBarSize={72}>
                  {metrics.chartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </section>
  );
}
