import { useState } from 'react';
import { Check, Copy, FileCode2, Globe, Shield, X } from 'lucide-react';
import { DEFAULT_AGENT_CARD, LIVE_SERVER_URL, ROUTING_POLICY_JSON } from '../data/presets';
import type { ConnectionMode, RoutingResult } from '../types/a2a';

interface A2AProtocolDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  latestResult: RoutingResult;
  mode: ConnectionMode;
  liveAgentCard: Record<string, unknown> | null;
  liveAgentCardStatus: 'idle' | 'checking' | 'connected' | 'unreachable';
  onRefreshAgentCard: () => void;
}

type InspectorTab = 'jsonrpc' | 'agent-card' | 'policy';

export function A2AProtocolDrawer({
  isOpen,
  onClose,
  latestResult,
  mode,
  liveAgentCard,
  liveAgentCardStatus,
  onRefreshAgentCard,
}: A2AProtocolDrawerProps) {
  const [activeTab, setActiveTab] = useState<InspectorTab>('jsonrpc');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleCopy = (key: string, data: unknown) => {
    navigator.clipboard.writeText(JSON.stringify(data, null, 2));
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  const displayedAgentCard = liveAgentCard ?? DEFAULT_AGENT_CARD;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="a2a-drawer-title"
    >
      <div className="flex h-full w-full max-w-2xl flex-col border-l border-[#CFE3EE] dark:border-[#23252C] bg-white dark:bg-[#000000] shadow-2xl transition-colors">
        {/* Drawer Header */}
        <div className="flex items-center justify-between gap-4 border-b border-[#CFE3EE] dark:border-[#23252C] px-6 py-4">
          <div>
            <h2
              id="a2a-drawer-title"
              className="text-base font-semibold text-[#090A0C] dark:text-[#DFF6FF]"
            >
              A2A v0.3.0 Protocol Inspector
            </h2>
            <p className="mt-0.5 font-mono text-xs text-zinc-500 dark:text-zinc-400">
              {mode === 'live'
                ? `Live endpoint: ${LIVE_SERVER_URL}`
                : 'Simulated JSON-RPC 2.0 wire payloads & agent discovery metadata'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close A2A protocol inspector"
            className="rounded-md border border-[#CFE3EE] dark:border-[#23252C] bg-[#F4FAFD] dark:bg-[#0B0C0F] p-2 text-zinc-600 dark:text-zinc-300 hover:text-[#090A0C] dark:hover:text-white hover:border-[#008A00] dark:hover:border-[#00FF19] transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tab Bar */}
        <div className="flex items-center gap-2 border-b border-[#CFE3EE] dark:border-[#23252C] bg-[#F4FAFD] dark:bg-[#050608] px-6 py-2.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('jsonrpc')}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 font-mono text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'jsonrpc'
                ? 'bg-[#008A00]/10 text-[#008A00] border border-[#008A00]/35 dark:bg-[#00FF19]/15 dark:text-[#00FF19] dark:border-[#00FF19]/45'
                : 'text-zinc-600 hover:text-[#090A0C] dark:text-zinc-400 dark:hover:text-white border border-transparent'
            }`}
          >
            <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
            JSON-RPC 2.0 (message/send)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('agent-card')}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 font-mono text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'agent-card'
                ? 'bg-[#008A00]/10 text-[#008A00] border border-[#008A00]/35 dark:bg-[#00FF19]/15 dark:text-[#00FF19] dark:border-[#00FF19]/45'
                : 'text-zinc-600 hover:text-[#090A0C] dark:text-zinc-400 dark:hover:text-white border border-transparent'
            }`}
          >
            <Globe className="h-3.5 w-3.5" aria-hidden="true" />
            /.well-known/agent-card.json
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('policy')}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 font-mono text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'policy'
                ? 'bg-[#008A00]/10 text-[#008A00] border border-[#008A00]/35 dark:bg-[#00FF19]/15 dark:text-[#00FF19] dark:border-[#00FF19]/45'
                : 'text-zinc-600 hover:text-[#090A0C] dark:text-zinc-400 dark:hover:text-white border border-transparent'
            }`}
          >
            <Shield className="h-3.5 w-3.5" aria-hidden="true" />
            routing_policy.json
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {activeTab === 'jsonrpc' && (
            <>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    POST {mode === 'live' ? `${LIVE_SERVER_URL}/` : '/ (A2A JSON-RPC Request)'}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy('req', latestResult.jsonRpcRequest)}
                    className="inline-flex items-center gap-1.5 rounded border border-[#CFE3EE] dark:border-[#23252C] bg-[#F4FAFD] dark:bg-[#0B0C0F] px-2.5 py-1 font-mono text-[11px] text-[#090A0C] dark:text-[#DFF6FF] hover:border-[#008A00] dark:hover:border-[#00FF19] cursor-pointer"
                  >
                    {copiedKey === 'req' ? (
                      <>
                        <Check className="h-3 w-3 text-[#008A00] dark:text-[#00FF19]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        Copy Request
                      </>
                    )}
                  </button>
                </div>
                <pre className="overflow-x-auto rounded-lg border border-[#CFE3EE] dark:border-[#23252C] bg-[#F4FAFD] dark:bg-[#0B0C0F] p-4 font-mono text-xs leading-relaxed text-[#090A0C] dark:text-zinc-200">
                  {JSON.stringify(latestResult.jsonRpcRequest, null, 2)}
                </pre>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-medium text-[#008A00] dark:text-[#00FF19]">
                    200 OK (A2A Task Artifact &amp; Routing Telemetry)
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy('res', latestResult.jsonRpcResponse)}
                    className="inline-flex items-center gap-1.5 rounded border border-[#CFE3EE] dark:border-[#23252C] bg-[#F4FAFD] dark:bg-[#0B0C0F] px-2.5 py-1 font-mono text-[11px] text-[#090A0C] dark:text-[#DFF6FF] hover:border-[#008A00] dark:hover:border-[#00FF19] cursor-pointer"
                  >
                    {copiedKey === 'res' ? (
                      <>
                        <Check className="h-3 w-3 text-[#008A00] dark:text-[#00FF19]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        Copy Response
                      </>
                    )}
                  </button>
                </div>
                <pre className="overflow-x-auto rounded-lg border border-[#CFE3EE] dark:border-[#23252C] bg-[#F4FAFD] dark:bg-[#0B0C0F] p-4 font-mono text-xs leading-relaxed text-[#090A0C] dark:text-zinc-200">
                  {JSON.stringify(latestResult.jsonRpcResponse, null, 2)}
                </pre>
              </div>
            </>
          )}

          {activeTab === 'agent-card' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-zinc-600 dark:text-zinc-400">
                  {liveAgentCard
                    ? 'Live response fetched from http://127.0.0.1:8000/.well-known/agent-card.json'
                    : 'Canonical A2A v0.3.0 Agent Card schema'}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onRefreshAgentCard}
                    className="rounded border border-[#CFE3EE] dark:border-[#23252C] bg-[#F4FAFD] dark:bg-[#0B0C0F] px-2.5 py-1 font-mono text-[11px] text-[#090A0C] dark:text-[#DFF6FF] hover:border-[#A2289E] dark:hover:border-[#C84FC4] cursor-pointer"
                  >
                    {liveAgentCardStatus === 'checking'
                      ? 'Fetching...'
                      : 'Fetch Live Card'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopy('card', displayedAgentCard)}
                    className="inline-flex items-center gap-1.5 rounded border border-[#CFE3EE] dark:border-[#23252C] bg-[#F4FAFD] dark:bg-[#0B0C0F] px-2.5 py-1 font-mono text-[11px] text-[#090A0C] dark:text-[#DFF6FF] hover:border-[#008A00] dark:hover:border-[#00FF19] cursor-pointer"
                  >
                    {copiedKey === 'card' ? (
                      <>
                        <Check className="h-3 w-3 text-[#008A00] dark:text-[#00FF19]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        Copy JSON
                      </>
                    )}
                  </button>
                </div>
              </div>
              <pre className="overflow-x-auto rounded-lg border border-[#CFE3EE] dark:border-[#23252C] bg-[#F4FAFD] dark:bg-[#0B0C0F] p-4 font-mono text-xs leading-relaxed text-[#090A0C] dark:text-zinc-200">
                {JSON.stringify(displayedAgentCard, null, 2)}
              </pre>
            </div>
          )}

          {activeTab === 'policy' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-zinc-600 dark:text-zinc-400">
                  Active statistical deploy-gate configuration generated by grade.py
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy('policy', ROUTING_POLICY_JSON)}
                  className="inline-flex items-center gap-1.5 rounded border border-[#CFE3EE] dark:border-[#23252C] bg-[#F4FAFD] dark:bg-[#0B0C0F] px-2.5 py-1 font-mono text-[11px] text-[#090A0C] dark:text-[#DFF6FF] hover:border-[#008A00] dark:hover:border-[#00FF19] cursor-pointer"
                >
                  {copiedKey === 'policy' ? (
                    <>
                      <Check className="h-3 w-3 text-[#008A00] dark:text-[#00FF19]" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      Copy Policy
                    </>
                  )}
                </button>
              </div>
              <pre className="overflow-x-auto rounded-lg border border-[#CFE3EE] dark:border-[#23252C] bg-[#F4FAFD] dark:bg-[#0B0C0F] p-4 font-mono text-xs leading-relaxed text-[#090A0C] dark:text-zinc-200">
                {JSON.stringify(ROUTING_POLICY_JSON, null, 2)}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
