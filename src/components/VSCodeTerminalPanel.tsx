import React, { useState } from 'react';
import { Terminal, Shield, AlertTriangle, CheckCircle, ChevronUp, ChevronDown, Trash2, ShieldAlert } from 'lucide-react';
import { AuditResult } from '../types';

interface Props {
  auditResult?: AuditResult;
  logs: string[];
  onClearLogs: () => void;
}

export const VSCodeTerminalPanel: React.FC<Props> = ({
  auditResult,
  logs,
  onClearLogs
}) => {
  const [activeTab, setActiveTab] = useState<'output' | 'invariants' | 'terminal'>('output');
  const [isCollapsed, setIsCollapsed] = useState(false);

  return (
    <div className={`bg-[#181818] border-t border-[#2d2d2d] flex flex-col shrink-0 select-text font-mono text-xs transition-all ${
      isCollapsed ? 'h-7' : 'h-44'
    }`}>
      {/* Tab bar */}
      <div className="h-7 bg-[#181818] border-b border-[#2d2d2d] px-3 flex items-center justify-between select-none text-[11px] font-sans">
        <div className="flex items-center gap-4 text-[#858585]">
          <button
            onClick={() => {
              setActiveTab('output');
              setIsCollapsed(false);
            }}
            className={`h-full flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === 'output' && !isCollapsed
                ? 'text-white font-medium border-b-2 border-b-[#007acc]'
                : 'hover:text-white'
            }`}
          >
            <span>Output: Agent Pre-Flight</span>
            {logs.length > 0 && (
              <span className="w-1.5 h-1.5 rounded-full bg-[#007acc]" />
            )}
          </button>

          <button
            onClick={() => {
              setActiveTab('invariants');
              setIsCollapsed(false);
            }}
            className={`h-full flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === 'invariants' && !isCollapsed
                ? 'text-white font-medium border-b-2 border-b-[#007acc]'
                : 'hover:text-white'
            }`}
          >
            <span>Blast Radius Guards</span>
            {auditResult && auditResult.blast_radius_risks.length > 0 && (
              <span className="text-[10px] bg-red-900/50 text-red-300 px-1 rounded">
                {auditResult.blast_radius_risks.length}
              </span>
            )}
          </button>

          <button
            onClick={() => {
              setActiveTab('terminal');
              setIsCollapsed(false);
            }}
            className={`h-full flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === 'terminal' && !isCollapsed
                ? 'text-white font-medium border-b-2 border-b-[#007acc]'
                : 'hover:text-white'
            }`}
          >
            <span>Terminal</span>
          </button>
        </div>

        <div className="flex items-center gap-2 text-[#858585]">
          {activeTab === 'output' && (
            <button
              onClick={onClearLogs}
              className="p-1 hover:text-white rounded"
              title="Clear Console Output"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          )}

          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="p-1 hover:text-white rounded"
            title={isCollapsed ? 'Expand Panel' : 'Collapse Panel'}
          >
            {isCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Content Viewport */}
      {!isCollapsed && (
        <div className="flex-1 overflow-auto p-3 text-[11px] leading-5 text-[#cccccc]">
          {activeTab === 'output' && (
            <div className="space-y-1">
              {logs.length === 0 ? (
                <div className="text-[#666666] italic">
                  [PreFlight] Auditor ready. Press Cmd+Alt+P or click 'Audit Prompt' in the top bar to inspect workspace context.
                </div>
              ) : (
                logs.map((log, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <span className="text-[#666666] select-none text-[10px]">
                      {new Date().toISOString().slice(11, 19)}
                    </span>
                    <span className={log.includes('error') ? 'text-red-400' : log.includes('Success') || log.includes('Locked') ? 'text-emerald-400' : 'text-[#cccccc]'}>
                      {log}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'invariants' && (
            <div className="space-y-2">
              {!auditResult ? (
                <div className="text-[#666666] italic">
                  Run a Pre-Flight audit to analyze implicit blindspots and blast radius risks.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 font-sans">
                  <div className="bg-[#241d1d] p-3 rounded border border-[#522b2b]">
                    <div className="flex items-center gap-1.5 text-red-400 font-semibold text-xs mb-1.5">
                      <ShieldAlert className="w-4 h-4" />
                      <span>Protected Blast Radius Risks (Must Not Break)</span>
                    </div>
                    <ul className="space-y-1 text-xs text-[#cccccc] list-disc list-inside">
                      {auditResult.blast_radius_risks.map((risk, i) => (
                        <li key={i}>{risk}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="bg-[#1e2329] p-3 rounded border border-[#2b3c52]">
                    <div className="flex items-center gap-1.5 text-[#38bdf8] font-semibold text-xs mb-1.5">
                      <Shield className="w-4 h-4" />
                      <span>Audited Implicit Assumptions</span>
                    </div>
                    <ul className="space-y-1 text-xs text-[#cccccc] list-disc list-inside">
                      {auditResult.detected_assumptions.map((assump, i) => (
                        <li key={i}>{assump}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'terminal' && (
            <div className="font-mono text-[#00ff66]">
              <div>developer@workstation:~/my-saas-platform$ <span className="text-white">code --list-extensions | grep preflight</span></div>
              <div className="text-[#cccccc]">preflight-team.agent-preflight@1.0.0 (active)</div>
              <div className="mt-2 text-white">developer@workstation:~/my-saas-platform$ <span className="inline-block w-2 h-3.5 bg-white align-middle animate-pulse" /></div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
