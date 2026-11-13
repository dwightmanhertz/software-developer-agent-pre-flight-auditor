import React, { useState } from 'react';
import {
  Folder,
  FileCode,
  FileJson,
  Database,
  Shield,
  Layers,
  ChevronDown,
  ChevronRight,
  Sparkles,
  Download,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Server,
  Zap,
  Code
} from 'lucide-react';
import { ActivityTab } from './VSCodeActivityBar';
import { WorkspaceFile, ProjectManifest, ExtensionConfig, AuditResult } from '../types';
import { EXTENSION_SOURCE_FILES } from '../services/zipExporter';

interface Props {
  activeTab: ActivityTab;
  files: WorkspaceFile[];
  activeFile: WorkspaceFile;
  onSelectFile: (file: WorkspaceFile) => void;
  manifest: ProjectManifest;
  hasSelection: boolean;
  selectedText?: string;
  config: ExtensionConfig;
  onUpdateConfig: (cfg: Partial<ExtensionConfig>) => void;
  auditResult?: AuditResult;
  onOpenAudit: () => void;
  onSelectExtensionFile: (path: string) => void;
  activeExtensionFilePath: string;
  onDownloadZip: () => void;
}

export const VSCodeSidebar: React.FC<Props> = ({
  activeTab,
  files,
  activeFile,
  onSelectFile,
  manifest,
  hasSelection,
  selectedText,
  config,
  onUpdateConfig,
  auditResult,
  onOpenAudit,
  onSelectExtensionFile,
  activeExtensionFilePath,
  onDownloadZip
}) => {
  const [explorerOpen, setExplorerOpen] = useState(true);
  const [telemetryOpen, setTelemetryOpen] = useState(true);
  const [testingEndpoint, setTestingEndpoint] = useState(false);
  const [testStatus, setTestStatus] = useState<string | null>(null);

  const getFileIcon = (fileName: string) => {
    if (fileName.endsWith('.ts')) return <FileCode className="w-4 h-4 text-[#3178c6]" />;
    if (fileName.endsWith('.json')) return <FileJson className="w-4 h-4 text-[#cbcb41]" />;
    if (fileName.endsWith('.prisma')) return <Database className="w-4 h-4 text-[#0c344b]" />;
    return <FileCode className="w-4 h-4 text-[#cccccc]" />;
  };

  const handleTestConnection = async () => {
    setTestingEndpoint(true);
    setTestStatus(null);
    try {
      const response = await fetch(`${config.endpoint}/models`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${config.apiKey}` }
      });
      if (response.ok) {
        setTestStatus('Connected successfully! Endpoint is online.');
      } else {
        setTestStatus(`Response: HTTP ${response.status} (Endpoint reached)`);
      }
    } catch (e: any) {
      setTestStatus('Notice: Local endpoint offline or blocked by browser CORS. Staff Engineer heuristic engine active.');
    } finally {
      setTestingEndpoint(false);
    }
  };

  return (
    <div className="w-64 bg-[#181818] border-r border-[#2d2d2d] flex flex-col h-full text-xs text-[#cccccc] select-none shrink-0 overflow-y-auto">
      {/* View 1: Explorer */}
      {activeTab === 'explorer' && (
        <div className="flex flex-col">
          <div className="h-9 px-4 flex items-center justify-between font-semibold uppercase tracking-wider text-[11px] text-[#858585] border-b border-[#2d2d2d]">
            <span>Explorer</span>
          </div>

          {/* Workspace Files */}
          <div className="py-1">
            <button
              onClick={() => setExplorerOpen(!explorerOpen)}
              className="w-full flex items-center gap-1.5 px-3 py-1 text-[#cccccc] hover:bg-[#2a2d2e] font-semibold text-[11px]"
            >
              {explorerOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
              <span>MY-SAAS-PLATFORM</span>
            </button>

            {explorerOpen && (
              <div className="flex flex-col pl-4 mt-0.5 space-y-0.5">
                {files.map((file) => {
                  const isActive = activeFile.path === file.path;
                  return (
                    <button
                      key={file.path}
                      onClick={() => onSelectFile(file)}
                      className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-l text-left transition-colors ${
                        isActive
                          ? 'bg-[#37373d] text-white font-medium border-l-2 border-[#007acc]'
                          : 'text-[#cccccc] hover:bg-[#2a2d2e] hover:text-white'
                      }`}
                    >
                      {getFileIcon(file.name)}
                      <span className="truncate">{file.path}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Context Extractor Telemetry Inspector */}
          <div className="border-t border-[#2d2d2d] mt-2 py-1">
            <button
              onClick={() => setTelemetryOpen(!telemetryOpen)}
              className="w-full flex items-center gap-1.5 px-3 py-1 text-[#cccccc] hover:bg-[#2a2d2e] font-semibold text-[11px]"
            >
              {telemetryOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
              <span>CONTEXT EXTRACTOR</span>
            </button>

            {telemetryOpen && (
              <div className="px-4 py-2 space-y-2 text-[11px] text-[#999999]">
                <div>
                  <span className="text-[#858585] block text-[10px] uppercase font-mono">Active Target File:</span>
                  <span className="text-white font-mono">{activeFile.path}</span>
                </div>

                <div>
                  <span className="text-[#858585] block text-[10px] uppercase font-mono">Ecosystem & Manifest:</span>
                  <span className="text-white font-mono">{manifest.manifestPath} ({manifest.type})</span>
                </div>

                <div>
                  <span className="text-[#858585] block text-[10px] uppercase font-mono">Frameworks Detected:</span>
                  <div className="flex flex-wrap gap-1 mt-0.5">
                    {manifest.frameworks.map(f => (
                      <span key={f} className="bg-[#2a2d2e] text-[#cccccc] px-1.5 py-0.5 rounded text-[10px] font-mono">
                        {f}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="text-[#858585] block text-[10px] uppercase font-mono">Test Framework:</span>
                  <span className="text-white font-mono">{manifest.testFrameworks.join(', ') || 'Standard'}</span>
                </div>

                <div>
                  <span className="text-[#858585] block text-[10px] uppercase font-mono">Selection Context:</span>
                  {hasSelection ? (
                    <span className="text-emerald-400 font-mono">Active selection captured ({selectedText?.length} chars)</span>
                  ) : (
                    <span className="text-[#666666] italic">Full active file scope</span>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Quick Audit CTA */}
          <div className="p-3 mt-auto border-t border-[#2d2d2d]">
            <button
              onClick={onOpenAudit}
              className="w-full py-2 px-3 bg-[#007acc] hover:bg-[#0062a3] text-white rounded font-medium flex items-center justify-center gap-1.5 shadow-sm transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Launch Pre-Flight (Cmd+Alt+P)</span>
            </button>
          </div>
        </div>
      )}

      {/* View 2: Auditor Invariant View */}
      {activeTab === 'auditor' && (
        <div className="flex flex-col h-full">
          <div className="h-9 px-4 flex items-center justify-between font-semibold uppercase tracking-wider text-[11px] text-[#858585] border-b border-[#2d2d2d]">
            <span>Staff Engineer Auditor</span>
          </div>

          <div className="p-4 space-y-4">
            <div className="bg-[#1f1f1f] p-3 rounded border border-[#2d2d2d]">
              <div className="flex items-center gap-2 text-white font-medium mb-1">
                <Zap className="w-4 h-4 text-[#007acc]" />
                <span>Interrogation Engine</span>
              </div>
              <p className="text-[#858585] text-[11px] leading-relaxed">
                Audits developer prompts using local LLMs (Qwen 27B / Ollama) to catch architectural omissions, blast radius risks, and generate locked specs.
              </p>
              <button
                onClick={onOpenAudit}
                className="mt-3 w-full py-1.5 px-3 bg-[#007acc] hover:bg-[#0062a3] text-white rounded text-xs font-medium transition-colors"
              >
                Audit New Prompt
              </button>
            </div>

            {auditResult && (
              <div className="space-y-3">
                <div>
                  <span className="text-[#858585] text-[10px] uppercase font-semibold block mb-1">
                    Audited Blindspots:
                  </span>
                  <div className="space-y-1">
                    {auditResult.detected_assumptions.map((assump, idx) => (
                      <div key={idx} className="bg-[#252526] p-2 rounded text-[11px] text-[#cccccc] border border-[#2d2d2d]">
                        {assump}
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="text-[#858585] text-[10px] uppercase font-semibold block mb-1">
                    Blast Radius Invariants:
                  </span>
                  <div className="space-y-1">
                    {auditResult.blast_radius_risks.map((risk, idx) => (
                      <div key={idx} className="bg-[#2a1d1d] p-2 rounded text-[11px] text-[#f87171] border border-[#5c2424]">
                        ⚠️ {risk}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* View 3: Source Code & VSIX Export */}
      {activeTab === 'source' && (
        <div className="flex flex-col h-full">
          <div className="h-9 px-4 flex items-center justify-between font-semibold uppercase tracking-wider text-[11px] text-[#858585] border-b border-[#2d2d2d]">
            <span>Extension Source Files</span>
          </div>

          <div className="p-3">
            <p className="text-[11px] text-[#858585] mb-3">
              Production-ready VS Code extension codebase ready to compile or package as VSIX:
            </p>

            <div className="space-y-1">
              {EXTENSION_SOURCE_FILES.map((f) => (
                <button
                  key={f.path}
                  onClick={() => onSelectExtensionFile(f.path)}
                  className={`w-full flex items-center gap-2 px-2 py-1.5 rounded text-left transition-colors ${
                    activeExtensionFilePath === f.path
                      ? 'bg-[#37373d] text-white font-medium border-l-2 border-[#007acc]'
                      : 'text-[#cccccc] hover:bg-[#2a2d2e]'
                  }`}
                >
                  <Code className="w-3.5 h-3.5 text-[#007acc]" />
                  <span className="font-mono text-[11px] truncate">{f.path}</span>
                </button>
              ))}
            </div>

            <div className="mt-5 pt-4 border-t border-[#2d2d2d]">
              <button
                onClick={onDownloadZip}
                className="w-full py-2 px-3 bg-[#007acc] hover:bg-[#0062a3] text-white rounded font-medium flex items-center justify-center gap-2 transition-colors shadow-sm"
              >
                <Download className="w-4 h-4" />
                <span>Download Extension (.zip)</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* View 4: Extension Configuration */}
      {activeTab === 'settings' && (
        <div className="flex flex-col h-full">
          <div className="h-9 px-4 flex items-center justify-between font-semibold uppercase tracking-wider text-[11px] text-[#858585] border-b border-[#2d2d2d]">
            <span>Extension Settings</span>
          </div>

          <div className="p-4 space-y-4">
            <div>
              <label className="text-[#858585] block text-[10px] uppercase font-semibold mb-1">
                OpenAI-Compatible Endpoint:
              </label>
              <input
                type="text"
                value={config.endpoint}
                onChange={(e) => onUpdateConfig({ endpoint: e.target.value })}
                className="w-full px-2 py-1.5 bg-[#252526] border border-[#3c3c3c] rounded text-[#cccccc] font-mono text-[11px] focus:outline-none focus:border-[#007acc]"
                placeholder="http://localhost:11434/v1"
              />
              <span className="text-[10px] text-[#666666] mt-0.5 block">
                Default: Local Ollama / llama-server
              </span>
            </div>

            <div>
              <label className="text-[#858585] block text-[10px] uppercase font-semibold mb-1">
                Model Name:
              </label>
              <input
                type="text"
                value={config.model}
                onChange={(e) => onUpdateConfig({ model: e.target.value })}
                className="w-full px-2 py-1.5 bg-[#252526] border border-[#3c3c3c] rounded text-[#cccccc] font-mono text-[11px] focus:outline-none focus:border-[#007acc]"
                placeholder="qwen2.5-coder:latest"
              />
            </div>

            <div>
              <label className="text-[#858585] block text-[10px] uppercase font-semibold mb-1">
                API Key (Optional for Local):
              </label>
              <input
                type="password"
                value={config.apiKey}
                onChange={(e) => onUpdateConfig({ apiKey: e.target.value })}
                className="w-full px-2 py-1.5 bg-[#252526] border border-[#3c3c3c] rounded text-[#cccccc] font-mono text-[11px] focus:outline-none focus:border-[#007acc]"
                placeholder="ollama"
              />
            </div>

            <div>
              <label className="text-[#858585] block text-[10px] uppercase font-semibold mb-1">
                Auditor Temperature:
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={config.temperature}
                  onChange={(e) => onUpdateConfig({ temperature: parseFloat(e.target.value) })}
                  className="flex-1 accent-[#007acc]"
                />
                <span className="font-mono text-white text-[11px]">{config.temperature}</span>
              </div>
            </div>

            <div>
              <label className="text-[#858585] block text-[10px] uppercase font-semibold mb-1">
                Default Spec Output Format:
              </label>
              <select
                value={config.outputFormat}
                onChange={(e) => onUpdateConfig({ outputFormat: e.target.value as any })}
                className="w-full px-2 py-1.5 bg-[#252526] border border-[#3c3c3c] rounded text-[#cccccc] font-mono text-[11px] focus:outline-none focus:border-[#007acc]"
              >
                <option value="markdown">Markdown (.md)</option>
                <option value="cursorrules">Cursor Rules (.cursorrules)</option>
                <option value="claude-code">Claude Code Format</option>
                <option value="aider">Aider Format</option>
              </select>
            </div>

            <div className="pt-2">
              <button
                onClick={handleTestConnection}
                disabled={testingEndpoint}
                className="w-full py-1.5 px-3 bg-[#2a2d2e] hover:bg-[#37373d] text-white rounded border border-[#3c3c3c] flex items-center justify-center gap-1.5 transition-colors"
              >
                <Server className="w-3.5 h-3.5" />
                <span>{testingEndpoint ? 'Testing Connection...' : 'Test Endpoint Connection'}</span>
              </button>

              {testStatus && (
                <div className="mt-2 p-2 bg-[#252526] rounded border border-[#3c3c3c] text-[11px] text-[#cccccc]">
                  {testStatus}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
