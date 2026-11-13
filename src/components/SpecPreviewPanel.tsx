import React, { useState } from 'react';
import { Copy, Check, Download, FileText, Sparkles, ArrowRight, ShieldCheck, Zap } from 'lucide-react';
import { ExtensionConfig } from '../types';

interface Props {
  specContent: string;
  rawPrompt: string;
  config: ExtensionConfig;
  onUpdateFormat: (format: ExtensionConfig['outputFormat']) => void;
  onOpenAudit: () => void;
}

export const SpecPreviewPanel: React.FC<Props> = ({
  specContent,
  rawPrompt,
  config,
  onUpdateFormat,
  onOpenAudit
}) => {
  const [copied, setCopied] = useState(false);
  const [showDiff, setShowDiff] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(specContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownload = () => {
    const ext = config.outputFormat === 'cursorrules' ? '.cursorrules' : '.md';
    const blob = new Blob([specContent], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `preflight-spec${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex-1 flex flex-col bg-[#1e1e1e] border-l border-[#2d2d2d] select-text min-w-0">
      {/* Header bar */}
      <div className="h-9 bg-[#181818] border-b border-[#2d2d2d] flex items-center justify-between px-3 select-none text-xs">
        {/* Left: Tab name & Format selector */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-white font-medium">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Pre-Flight Spec</span>
          </div>

          <div className="flex items-center bg-[#252526] p-0.5 rounded border border-[#333333]">
            {(['markdown', 'cursorrules', 'claude-code', 'aider'] as const).map((fmt) => (
              <button
                key={fmt}
                onClick={() => onUpdateFormat(fmt)}
                className={`px-2 py-0.5 rounded text-[10px] font-mono transition-colors ${
                  config.outputFormat === fmt
                    ? 'bg-[#007acc] text-white font-semibold'
                    : 'text-[#858585] hover:text-white'
                }`}
              >
                {fmt === 'markdown' && 'Markdown'}
                {fmt === 'cursorrules' && '.cursorrules'}
                {fmt === 'claude-code' && 'Claude Code'}
                {fmt === 'aider' && 'Aider'}
              </button>
            ))}
          </div>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setShowDiff(!showDiff)}
            className={`px-2 py-1 rounded text-xs border transition-colors ${
              showDiff
                ? 'bg-[#37373d] text-white border-[#007acc]'
                : 'bg-[#252526] text-[#cccccc] border-[#333333] hover:text-white'
            }`}
            title="Compare raw prompt vs audited spec"
          >
            {showDiff ? 'Hide Comparison' : 'Before vs After'}
          </button>

          <button
            onClick={handleCopy}
            className="flex items-center gap-1.5 px-2.5 py-1 bg-[#007acc] hover:bg-[#0062a3] text-white rounded font-medium transition-colors shadow-sm"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-white" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied!' : 'Copy for Agent'}</span>
          </button>

          <button
            onClick={handleDownload}
            className="p-1 bg-[#252526] hover:bg-[#2d2d30] text-[#cccccc] hover:text-white rounded border border-[#333333] transition-colors"
            title="Download spec file"
          >
            <Download className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Before vs After Comparison Banner (if enabled) */}
      {showDiff && (
        <div className="bg-[#181818] border-b border-[#2d2d2d] p-3 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="bg-[#241c1c] p-2.5 rounded border border-[#522b2b]">
            <span className="text-[#f87171] font-semibold text-[10px] uppercase block mb-1">
              Before: Developer's Raw Prompt (Vague & Omits Architecture)
            </span>
            <p className="text-white italic">"{rawPrompt || 'Add rate limiting to billing endpoint'}"</p>
            <span className="text-[10px] text-[#f87171]/70 block mt-1">
              Blindspots: Storage backend unspecified, webhook bypass missing, failure behavior undefined.
            </span>
          </div>

          <div className="bg-[#1a281e] p-2.5 rounded border border-[#2b5239]">
            <span className="text-emerald-400 font-semibold text-[10px] uppercase block mb-1">
              After: Battle-Tested Pre-Flight Spec (Staff Engineer Locked)
            </span>
            <p className="text-white">
              6 Structured sections: Objective, Workspace context, Clarified decisions (Redis, Fail-open, Webhook bypass), Protected boundaries, Verification criteria.
            </p>
            <span className="text-[10px] text-emerald-400/70 block mt-1">
              Zero ambiguity for Cursor, Claude Code, or Aider.
            </span>
          </div>
        </div>
      )}

      {/* Main Spec Text Content */}
      <div className="flex-1 overflow-auto p-4 font-mono text-[12px] leading-relaxed text-[#d4d4d4] bg-[#1e1e1e]">
        <pre className="whitespace-pre-wrap select-text font-mono">
          {specContent}
        </pre>
      </div>

      {/* Footer bar */}
      <div className="h-7 bg-[#181818] border-t border-[#2d2d2d] px-3 flex items-center justify-between text-[11px] text-[#858585] select-none shrink-0 font-sans">
        <div className="flex items-center gap-2">
          <span className="text-emerald-400 font-medium">Ready to delegate</span>
          <span>·</span>
          <span>Paste directly into Cursor Composer or Claude Code</span>
        </div>
        <button
          onClick={onOpenAudit}
          className="hover:text-white text-[#007acc] flex items-center gap-1 hover:underline cursor-pointer"
        >
          <Sparkles className="w-3 h-3" />
          <span>Audit another prompt</span>
        </button>
      </div>
    </div>
  );
};
