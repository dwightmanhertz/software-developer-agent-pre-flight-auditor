import React from 'react';
import { Play, Rocket, SplitSquareHorizontal, Download, Sparkles, HelpCircle } from 'lucide-react';
import { WorkbenchView } from '../types';

interface Props {
  activeFileName: string;
  onOpenAudit: () => void;
  activeView: WorkbenchView;
  setActiveView: (view: WorkbenchView) => void;
  hasGeneratedSpec: boolean;
  onDownloadExtension: () => void;
  onOpenInstallGuide: () => void;
}

export const VSCodeTitleBar: React.FC<Props> = ({
  activeFileName,
  onOpenAudit,
  activeView,
  setActiveView,
  hasGeneratedSpec,
  onDownloadExtension,
  onOpenInstallGuide
}) => {
  return (
    <header className="h-10 bg-[#181818] border-b border-[#2d2d2d] flex items-center justify-between px-3 select-none text-xs text-[#cccccc] shrink-0 z-20">
      {/* Left: macOS window buttons & application menu */}
      <div className="flex items-center gap-4 shrink-0">
        <div className="flex items-center gap-1.5 mr-2">
          <div className="w-3 h-3 rounded-full bg-[#ff5f56] border border-[#e0443e]/50" />
          <div className="w-3 h-3 rounded-full bg-[#ffbd2e] border border-[#dea123]/50" />
          <div className="w-3 h-3 rounded-full bg-[#27c93f] border border-[#1aab29]/50" />
        </div>

        <nav className="hidden lg:flex items-center gap-3 text-[#999999]">
          <span className="hover:text-white cursor-pointer transition-colors">File</span>
          <span className="hover:text-white cursor-pointer transition-colors">Edit</span>
          <span className="hover:text-white cursor-pointer transition-colors">Selection</span>
          <span className="hover:text-white cursor-pointer transition-colors">View</span>
          <span className="hover:text-white cursor-pointer transition-colors">Terminal</span>
          <span className="hover:text-white cursor-pointer transition-colors">Help</span>
        </nav>
      </div>

      {/* Center: Command Palette Trigger Bar */}
      <button
        onClick={onOpenAudit}
        className="flex items-center justify-center gap-2 max-w-xl w-full mx-4 h-6 px-3 bg-[#252526] hover:bg-[#2d2d30] border border-[#3c3c3c] hover:border-[#007acc] rounded text-[#cccccc] text-xs transition-all shadow-sm group"
        title="Trigger Agent Pre-Flight Audit (Cmd+Alt+P)"
      >
        <Rocket className="w-3.5 h-3.5 text-[#007acc] group-hover:scale-110 transition-transform" />
        <span className="font-mono text-[#999999]">my-saas-platform</span>
        <span className="text-[#555555]">/</span>
        <span className="truncate text-white font-medium">Agent Pre-Flight Auditor</span>
        <span className="hidden sm:inline-block ml-auto text-[10px] text-[#858585] bg-[#333333] px-1.5 py-0.5 rounded font-mono">
          Cmd+Alt+P
        </span>
      </button>

      {/* Right: View & Action buttons */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          onClick={onOpenAudit}
          className="flex items-center gap-1.5 px-2.5 py-1 bg-[#007acc] hover:bg-[#0062a3] text-white rounded font-medium transition-colors shadow-sm"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Audit Prompt</span>
        </button>

        {hasGeneratedSpec && (
          <button
            onClick={() => setActiveView(activeView === 'split-spec' ? 'editor' : 'split-spec')}
            className={`flex items-center gap-1 px-2 py-1 rounded border transition-colors ${
              activeView === 'split-spec'
                ? 'bg-[#37373d] text-white border-[#007acc]'
                : 'bg-[#252526] text-[#cccccc] border-[#3c3c3c] hover:text-white'
            }`}
            title="Toggle Side-by-Side Spec View"
          >
            <SplitSquareHorizontal className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Spec Split</span>
          </button>
        )}

        <button
          onClick={onOpenInstallGuide}
          className="flex items-center gap-1.5 px-2.5 py-1 bg-[#252526] hover:bg-[#2d2d30] text-[#cccccc] hover:text-white rounded border border-[#3c3c3c] transition-colors font-medium"
          title="How to install in local VS Code"
        >
          <HelpCircle className="w-3.5 h-3.5 text-[#007acc]" />
          <span>Install in VS Code</span>
        </button>

        <button
          onClick={onDownloadExtension}
          className="flex items-center gap-1 px-2 py-1 bg-[#252526] hover:bg-[#2d2d30] text-[#cccccc] hover:text-white rounded border border-[#3c3c3c] transition-colors"
          title="Download VS Code Extension (.zip)"
        >
          <Download className="w-3.5 h-3.5" />
          <span className="hidden xl:inline">Export ZIP</span>
        </button>
      </div>
    </header>
  );
};
