import React, { useState } from 'react';
import { EXTENSION_SOURCE_FILES, downloadExtensionZip } from '../services/zipExporter';
import { Copy, Check, Download, Code, Terminal, ExternalLink, Package } from 'lucide-react';

interface Props {
  activeFilePath: string;
  onSelectFile: (path: string) => void;
}

export const ExtensionSourceViewer: React.FC<Props> = ({
  activeFilePath,
  onSelectFile
}) => {
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const activeEntry = EXTENSION_SOURCE_FILES.find(f => f.path === activeFilePath) || EXTENSION_SOURCE_FILES[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeEntry.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadExtensionZip();
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-[#1e1e1e] border-l border-[#2d2d2d] select-text min-w-0">
      {/* Header bar */}
      <div className="h-9 bg-[#181818] border-b border-[#2d2d2d] flex items-center justify-between px-3 select-none text-xs">
        <div className="flex items-center gap-2">
          <Package className="w-4 h-4 text-[#007acc]" />
          <span className="text-white font-medium">Extension Source Code:</span>
          <span className="font-mono text-emerald-400 font-semibold">{activeEntry.path}</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleCopy}
            className="flex items-center gap-1.5 px-2.5 py-1 bg-[#252526] hover:bg-[#2d2d30] text-[#cccccc] hover:text-white rounded border border-[#333333] transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied File' : 'Copy File'}</span>
          </button>

          <button
            onClick={handleDownload}
            disabled={downloading}
            className="flex items-center gap-1.5 px-3 py-1 bg-[#007acc] hover:bg-[#0062a3] text-white rounded font-medium transition-colors shadow-sm"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{downloading ? 'Zipping...' : 'Download Full Extension (.zip)'}</span>
          </button>
        </div>
      </div>

      {/* File Description Header */}
      <div className="bg-[#252526] border-b border-[#2d2d2d] p-3 text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
        <p className="text-[#cccccc] text-[11px] leading-relaxed">
          <span className="text-white font-semibold block sm:inline mr-2">Module Role:</span>
          {activeEntry.description}
        </p>
        <span className="bg-[#181818] border border-[#3c3c3c] px-2 py-0.5 rounded text-[10px] font-mono text-[#999999] shrink-0">
          TypeScript / CommonJS
        </span>
      </div>

      {/* Code Text Area */}
      <div className="flex-1 overflow-auto p-4 font-mono text-[12px] leading-relaxed text-[#d4d4d4] bg-[#1e1e1e]">
        <pre className="whitespace-pre select-text font-mono">
          {activeEntry.content}
        </pre>
      </div>

      {/* VS Code packaging instructions footer */}
      <div className="bg-[#181818] border-t border-[#2d2d2d] p-3 text-xs">
        <div className="flex items-center gap-2 text-white font-semibold mb-1">
          <Terminal className="w-3.5 h-3.5 text-[#007acc]" />
          <span>How to Test & Install in Local VS Code:</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] text-[#999999] font-mono">
          <div className="bg-[#252526] p-2 rounded border border-[#333333]">
            <span className="text-white block font-sans font-medium mb-0.5">Option 1: Extension Dev Host</span>
            <code>npm install && npm run compile</code>
            <span className="block text-[#777777] font-sans mt-0.5">Press F5 in VS Code to launch</span>
          </div>
          <div className="bg-[#252526] p-2 rounded border border-[#333333]">
            <span className="text-white block font-sans font-medium mb-0.5">Option 2: Build .vsix Package</span>
            <code>vsce package && code --install-extension *.vsix</code>
            <span className="block text-[#777777] font-sans mt-0.5">Installs directly into your VS Code</span>
          </div>
        </div>
      </div>
    </div>
  );
};
