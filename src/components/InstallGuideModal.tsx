import React, { useState } from 'react';
import { X, Copy, Check, Download, Terminal, Play, Cpu, ExternalLink, Package } from 'lucide-react';
import { downloadExtensionZip } from '../services/zipExporter';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export const InstallGuideModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const [activeTab, setActiveTab] = useState<'vsix' | 'devhost' | 'ollama'>('vsix');
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);

  if (!isOpen) return null;

  const copyToClipboard = async (text: string, index: number) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIndex(index);
      setTimeout(() => setCopiedIndex(null), 2000);
    } catch {}
  };

  const handleDownload = async () => {
    setIsDownloading(true);
    try {
      await downloadExtensionZip();
    } finally {
      setIsDownloading(false);
    }
  };

  const vsixBashCommands = `# 1. Unzip the downloaded extension bundle
unzip agent-preflight-vscode-extension.zip -d agent-preflight
cd agent-preflight

# 2. Install dependencies & build
npm install

# 3. Package into a .vsix file
npx @vscode/vsce package

# 4. Install into VS Code
code --install-extension agent-preflight-1.0.0.vsix`;

  const devHostCommands = `# 1. Extract and open in VS Code
unzip agent-preflight-vscode-extension.zip -d agent-preflight
cd agent-preflight
npm install
code .

# 2. In VS Code, press F5 (Run -> Start Debugging)
# A new "Extension Development Host" window will open with Pre-Flight ready!`;

  const ollamaCommands = `# 1. Install Ollama (macOS/Linux/Windows)
# macOS: brew install ollama
# Linux: curl -fsSL https://ollama.com/install.sh | sh

# 2. Run Qwen 2.5 Coder (OpenAI-compatible server starts on port 11434)
ollama run qwen2.5-coder:latest

# Or lightweight 7B model:
ollama run qwen2.5-coder:7b`;

  return (
    <div
      className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 select-none font-sans"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-[#1f1f1f] border border-[#454545] rounded-xl shadow-2xl overflow-hidden text-xs text-[#cccccc] flex flex-col animate-in fade-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="h-12 px-4 bg-[#252526] border-b border-[#333333] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Package className="w-5 h-5 text-[#007acc]" />
            <div>
              <h2 className="text-sm font-semibold text-white">How to Install in VS Code</h2>
              <span className="text-[11px] text-[#858585]">Agent Pre-Flight Auditor (`agent-preflight`)</span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded text-[#858585] hover:text-white hover:bg-[#333333] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center border-b border-[#2d2d2d] bg-[#181818] px-4 pt-2 gap-2 text-xs">
          <button
            onClick={() => setActiveTab('vsix')}
            className={`pb-2 px-2.5 font-medium flex items-center gap-1.5 transition-colors border-b-2 ${
              activeTab === 'vsix'
                ? 'border-[#007acc] text-white'
                : 'border-transparent text-[#858585] hover:text-[#cccccc]'
            }`}
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>Install via .vsix (Recommended)</span>
          </button>

          <button
            onClick={() => setActiveTab('devhost')}
            className={`pb-2 px-2.5 font-medium flex items-center gap-1.5 transition-colors border-b-2 ${
              activeTab === 'devhost'
                ? 'border-[#007acc] text-white'
                : 'border-transparent text-[#858585] hover:text-[#cccccc]'
            }`}
          >
            <Play className="w-3.5 h-3.5" />
            <span>Run via F5 (Dev Host)</span>
          </button>

          <button
            onClick={() => setActiveTab('ollama')}
            className={`pb-2 px-2.5 font-medium flex items-center gap-1.5 transition-colors border-b-2 ${
              activeTab === 'ollama'
                ? 'border-[#007acc] text-white'
                : 'border-transparent text-[#858585] hover:text-[#cccccc]'
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            <span>Local LLM Setup</span>
          </button>
        </div>

        {/* Body Content */}
        <div className="p-5 overflow-y-auto max-h-[65vh] space-y-4">
          {/* TAB 1: VSIX Installation */}
          {activeTab === 'vsix' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 bg-[#252526] rounded-lg border border-[#3c3c3c]">
                <div>
                  <div className="font-semibold text-white text-xs">Step 1: Download Extension Package</div>
                  <div className="text-[11px] text-[#858585]">Includes full TypeScript source, package.json, and esbuild configuration.</div>
                </div>
                <button
                  onClick={handleDownload}
                  disabled={isDownloading}
                  className="px-3 py-1.5 bg-[#007acc] hover:bg-[#0062a3] text-white rounded font-medium flex items-center gap-1.5 shadow-sm transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isDownloading ? 'Downloading...' : 'Download .zip'}</span>
                </button>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-semibold text-white text-xs">Step 2: Build & Install via Terminal</span>
                  <button
                    onClick={() => copyToClipboard(vsixBashCommands, 1)}
                    className="flex items-center gap-1 text-[11px] text-[#007acc] hover:underline"
                  >
                    {copiedIndex === 1 ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedIndex === 1 ? 'Copied Commands!' : 'Copy Commands'}</span>
                  </button>
                </div>
                <pre className="p-3 bg-[#141414] rounded border border-[#2d2d2d] font-mono text-[11px] leading-relaxed text-[#00ff88] overflow-x-auto">
                  {vsixBashCommands}
                </pre>
              </div>

              <div className="p-3 bg-[#1e2329] rounded border border-[#2b3c52] space-y-1">
                <span className="text-[#38bdf8] font-semibold text-xs block">Alternative: Install via VS Code GUI</span>
                <p className="text-[11px] text-[#cccccc] leading-relaxed">
                  Once you have generated <code className="text-white font-mono bg-[#141414] px-1 py-0.5 rounded">agent-preflight-1.0.0.vsix</code>, open VS Code, go to the <strong>Extensions</strong> tab (<kbd className="font-mono text-[10px] bg-[#141414] px-1 py-0.5 rounded">Cmd+Shift+X</kbd> / <kbd className="font-mono text-[10px] bg-[#141414] px-1 py-0.5 rounded">Ctrl+Shift+X</kbd>), click the <strong>Views and More Actions (`...`)</strong> menu at the top-right of the Extensions pane, and select <strong>"Install from VSIX..."</strong>.
                </p>
              </div>
            </div>
          )}

          {/* TAB 2: Dev Host F5 */}
          {activeTab === 'devhost' && (
            <div className="space-y-4">
              <p className="text-[11px] text-[#858585] leading-relaxed">
                If you want to inspect, debug, or customize the extension before installing it permanently, you can run it directly in VS Code's Extension Development Host:
              </p>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-semibold text-white text-xs">Quick Launch Steps:</span>
                  <button
                    onClick={() => copyToClipboard(devHostCommands, 2)}
                    className="flex items-center gap-1 text-[11px] text-[#007acc] hover:underline"
                  >
                    {copiedIndex === 2 ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedIndex === 2 ? 'Copied!' : 'Copy'}</span>
                  </button>
                </div>
                <pre className="p-3 bg-[#141414] rounded border border-[#2d2d2d] font-mono text-[11px] leading-relaxed text-[#00ff88] overflow-x-auto">
                  {devHostCommands}
                </pre>
              </div>

              <div className="p-3 bg-[#252526] rounded border border-[#3c3c3c]">
                <span className="text-white font-semibold text-xs block mb-1">Once the new VS Code window opens:</span>
                <ul className="list-disc list-inside space-y-1 text-[11px] text-[#cccccc]">
                  <li>Press <kbd className="font-mono text-[10px] bg-[#141414] px-1 py-0.5 rounded">Cmd+Alt+P</kbd> (or <kbd className="font-mono text-[10px] bg-[#141414] px-1 py-0.5 rounded">Ctrl+Alt+P</kbd>) to trigger the audit.</li>
                  <li>Or open the Command Palette (<kbd className="font-mono text-[10px] bg-[#141414] px-1 py-0.5 rounded">Cmd+Shift+P</kbd>) and type <strong>"Agent Pre-Flight: Audit Task Prompt"</strong>.</li>
                  <li>Click <strong>✈️ Pre-Flight</strong> on the bottom status bar anytime!</li>
                </ul>
              </div>
            </div>
          )}

          {/* TAB 3: Local LLM Setup */}
          {activeTab === 'ollama' && (
            <div className="space-y-4">
              <p className="text-[11px] text-[#858585] leading-relaxed">
                The extension uses an OpenAI-compatible endpoint. By default, it connects to local <strong>Ollama</strong> (<code className="font-mono text-white">http://localhost:11434/v1</code>) with zero cloud dependencies or telemetry:
              </p>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-semibold text-white text-xs">Start Local Ollama with Qwen 2.5 Coder:</span>
                  <button
                    onClick={() => copyToClipboard(ollamaCommands, 3)}
                    className="flex items-center gap-1 text-[11px] text-[#007acc] hover:underline"
                  >
                    {copiedIndex === 3 ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedIndex === 3 ? 'Copied!' : 'Copy'}</span>
                  </button>
                </div>
                <pre className="p-3 bg-[#141414] rounded border border-[#2d2d2d] font-mono text-[11px] leading-relaxed text-[#00ff88] overflow-x-auto">
                  {ollamaCommands}
                </pre>
              </div>

              <div className="p-3 bg-[#252526] rounded border border-[#3c3c3c] space-y-1 text-[11px]">
                <span className="text-white font-semibold block">Using LM Studio, vLLM, or Remote OpenAI:</span>
                <p className="text-[#858585]">
                  You can configure any custom endpoint in VS Code settings:
                </p>
                <div className="font-mono text-[10px] bg-[#141414] p-2 rounded text-[#cccccc] space-y-0.5">
                  <div>"agentPreflight.endpoint": "http://localhost:1234/v1"</div>
                  <div>"agentPreflight.model": "qwen2.5-coder-7b-instruct"</div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="h-12 px-5 bg-[#252526] border-t border-[#333333] flex items-center justify-between">
          <div className="text-[11px] text-[#858585]">
            Shortcut in VS Code: <kbd className="font-mono text-white bg-[#181818] px-1.5 py-0.5 rounded border border-[#3c3c3c]">Cmd+Alt+P</kbd>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-[#007acc] hover:bg-[#0062a3] text-white rounded font-medium text-xs transition-colors"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
};
