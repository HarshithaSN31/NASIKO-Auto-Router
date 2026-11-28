import { Calculator, Code2, Cpu, Moon, Radio, Server, ShieldCheck, Sun } from 'lucide-react';
import type { ConnectionMode } from '../types/a2a';

export type ActivePage = 'router' | 'calculator';
export type ThemeMode = 'dark' | 'light';

interface NavbarProps {
  activePage: ActivePage;
  onPageChange: (page: ActivePage) => void;
  theme: ThemeMode;
  onThemeChange: (theme: ThemeMode) => void;
  mode: ConnectionMode;
  onModeChange: (mode: ConnectionMode) => void;
  onOpenInspector: () => void;
  liveAgentCardStatus: 'idle' | 'checking' | 'connected' | 'unreachable';
  onCheckLiveServer: () => void;
  activeModelName: string;
  activeModelCostUsd: number;
  activeSavingsPct: number;
}

export function Navbar({
  activePage,
  onPageChange,
  theme,
  onThemeChange,
  mode,
  onModeChange,
  onOpenInspector,
  liveAgentCardStatus,
  onCheckLiveServer,
  activeModelName,
  activeModelCostUsd,
  activeSavingsPct,
}: NavbarProps) {
  return (
    <div className="border-b border-[#CFE3EE] dark:border-[#23252C] bg-white dark:bg-[#000000] transition-colors">
      {/* Clean 3-Zone Top Bar */}
      <header className="mx-auto flex max-w-[1280px] items-center justify-between gap-6 px-6 py-4">
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-mono text-sm sm:text-base font-semibold tracking-tight text-[#090A0C] dark:text-[#DFF6FF] whitespace-nowrap shrink-0">
            NASIKO // Auto-Router
          </span>
          <span className="hidden md:inline-flex items-center gap-1 rounded border border-[#008A00]/35 dark:border-[#00FF19]/45 bg-[#008A00]/10 dark:bg-[#00FF19]/10 px-2 py-0.5 font-mono text-[11px] font-medium text-[#008A00] dark:text-[#00FF19] whitespace-nowrap shrink-0">
            <ShieldCheck className="h-3 w-3" aria-hidden="true" />
            A2A v0.3.0
          </span>
        </div>

        {/* Primary 2-Page Navigation */}
        <nav aria-label="Primary pages" className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onPageChange('router')}
            className={`inline-flex items-center gap-2 rounded-md px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activePage === 'router'
                ? 'bg-[#DFF6FF] text-[#090A0C] border border-[#008A00]/50 dark:bg-[#0B0C0F] dark:text-[#DFF6FF] dark:border-[#00FF19]/70'
                : 'text-zinc-600 hover:text-[#090A0C] dark:text-zinc-400 dark:hover:text-[#DFF6FF] border border-transparent'
            }`}
          >
            <Cpu className="h-3.5 w-3.5 text-[#008A00] dark:text-[#00FF19]" aria-hidden="true" />
            Live Auto-Router
          </button>
          <button
            type="button"
            onClick={() => onPageChange('calculator')}
            className={`inline-flex items-center gap-2 rounded-md px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activePage === 'calculator'
                ? 'bg-[#FCDDF9]/70 text-[#090A0C] border border-[#A2289E]/50 dark:bg-[#0B0C0F] dark:text-[#FCDDF9] dark:border-[#C84FC4]/70'
                : 'text-zinc-600 hover:text-[#090A0C] dark:text-zinc-400 dark:hover:text-[#FCDDF9] border border-transparent'
            }`}
          >
            <Calculator className="h-3.5 w-3.5 text-[#A2289E] dark:text-[#C84FC4]" aria-hidden="true" />
            Cost Calculator &amp; Stats
          </button>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenInspector}
            className="inline-flex items-center gap-2 rounded-md border border-[#CFE3EE] dark:border-[#00FF19]/40 bg-[#F4FAFD] dark:bg-[#0B0C0F] px-3.5 py-1.5 text-xs font-medium text-[#090A0C] dark:text-[#DFF6FF] hover:border-[#008A00] dark:hover:border-[#00FF19] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Code2 className="h-3.5 w-3.5 text-[#008A00] dark:text-[#00FF19]" aria-hidden="true" />
            <span className="hidden sm:inline">A2A Protocol</span>
          </button>
        </div>
      </header>

      {/* Compact Cost-Saver Summary, Theme Toggle & Mode Strip */}
      <div className="border-t border-[#CFE3EE] dark:border-[#23252C] bg-[#F4FAFD] dark:bg-[#050608] transition-colors">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-6 py-3">
          <div className="flex flex-wrap items-center gap-6 text-xs">
            <div>
              <span className="text-zinc-600 dark:text-zinc-400">Cost Saved</span>{' '}
              <span className="ml-1.5 font-mono font-semibold text-[#008A00] dark:text-[#00FF19] tabular-nums">
                72.0% avg
              </span>
            </div>
            <div>
              <span className="text-zinc-600 dark:text-zinc-400">Current Agent</span>{' '}
              <span className="ml-1.5 font-mono font-semibold text-[#090A0C] dark:text-white tabular-nums">
                {activeModelName} (${activeModelCostUsd.toFixed(4)})
              </span>
            </div>
            <div>
              <span className="text-zinc-600 dark:text-zinc-400">This Task Savings</span>{' '}
              <span
                className={`ml-1.5 font-mono font-semibold tabular-nums ${
                  activeSavingsPct > 0
                    ? 'text-[#008A00] dark:text-[#00FF19]'
                    : 'text-[#A2289E] dark:text-[#C84FC4]'
                }`}
              >
                {activeSavingsPct > 0
                  ? `${activeSavingsPct.toFixed(0)}% cheaper`
                  : 'Specialist tier'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Light / Dark Mode Switcher */}
            <div
              role="group"
              aria-label="Color theme"
              className="inline-flex items-center rounded-md border border-[#CFE3EE] dark:border-[#23252C] bg-white dark:bg-[#0B0C0F] p-0.5"
            >
              <button
                type="button"
                onClick={() => onThemeChange('light')}
                className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  theme === 'light'
                    ? 'bg-[#DFF6FF] text-[#090A0C] border border-[#008A00]/40'
                    : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white border border-transparent'
                }`}
              >
                <Sun className="h-3 w-3" aria-hidden="true" />
                Light
              </button>
              <button
                type="button"
                onClick={() => onThemeChange('dark')}
                className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  theme === 'dark'
                    ? 'bg-[#00FF19]/15 text-[#00FF19] border border-[#00FF19]/45'
                    : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white border border-transparent'
                }`}
              >
                <Moon className="h-3 w-3" aria-hidden="true" />
                Dark
              </button>
            </div>

            {/* Execution Mode Toggle */}
            <div
              role="group"
              aria-label="Execution mode"
              className="inline-flex items-center rounded-md border border-[#CFE3EE] dark:border-[#23252C] bg-white dark:bg-[#0B0C0F] p-0.5"
            >
              <button
                type="button"
                onClick={() => onModeChange('demo')}
                className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === 'demo'
                    ? 'bg-[#008A00]/10 text-[#008A00] border border-[#008A00]/35 dark:bg-[#00FF19]/15 dark:text-[#00FF19] dark:border-[#00FF19]/40'
                    : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white border border-transparent'
                }`}
              >
                <Radio className="h-3 w-3" aria-hidden="true" />
                Demo
              </button>
              <button
                type="button"
                onClick={() => onModeChange('live')}
                className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === 'live'
                    ? 'bg-[#FCDDF9] text-[#A2289E] border border-[#A2289E]/40 dark:bg-[#C84FC4]/20 dark:text-[#FCDDF9] dark:border-[#C84FC4]/50'
                    : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white border border-transparent'
                }`}
              >
                <Server className="h-3 w-3" aria-hidden="true" />
                Live :8000
              </button>
            </div>

            {mode === 'live' && (
              <button
                type="button"
                onClick={onCheckLiveServer}
                className="rounded border border-[#CFE3EE] dark:border-[#23252C] bg-white dark:bg-[#0B0C0F] px-2.5 py-1 font-mono text-[11px] text-[#090A0C] dark:text-[#DFF6FF] hover:border-[#008A00] dark:hover:border-[#00FF19] cursor-pointer"
              >
                {liveAgentCardStatus === 'checking'
                  ? 'Checking...'
                  : liveAgentCardStatus === 'connected'
                    ? 'Connected'
                    : liveAgentCardStatus === 'unreachable'
                      ? 'Offline (Retry)'
                      : 'Test'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
