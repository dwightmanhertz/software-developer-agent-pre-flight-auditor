import React from 'react';
import { Rocket, GitBranch, Check, AlertCircle, Sparkles } from 'lucide-react';
import { ExtensionConfig } from '../types';

interface Props {
  onOpenAudit: () => void;
  config: ExtensionConfig;
  activeLanguage: string;
}

export const VSCodeStatusBar: React.FC<Props> = ({
  onOpenAudit,
  config,
  activeLanguage
}) => {
  return (
    <footer className="h-6 bg-[#007acc] text-white flex items-center justify-between px-3 text-[11px] select-none shrink-0 z-20 font-sans">
      {/* Left side items */}
      <div className="flex items-center gap-3">
        <button
          onClick={onOpenAudit}
          className="flex items-center gap-1.5 hover:bg-white/20 px-1.5 py-0.5 rounded cursor-pointer transition-colors font-medium"
          title="Click to run Agent Pre-Flight Audit (Cmd+Alt+P)"
        >
          <Rocket className="w-3.5 h-3.5" />
          <span>Pre-Flight Ready</span>
        </button>

        <div className="flex items-center gap-1 hover:bg-white/10 px-1.5 py-0.5 rounded cursor-pointer">
          <GitBranch className="w-3.5 h-3.5" />
          <span>main</span>
        </div>

        <div className="flex items-center gap-1 hover:bg-white/10 px-1.5 py-0.5 rounded cursor-pointer">
          <Check className="w-3 h-3" />
          <span>0 errors, 0 warnings</span>
        </div>
      </div>

      {/* Right side items */}
      <div className="flex items-center gap-3 text-white/90">
        <div className="hover:bg-white/10 px-1.5 py-0.5 rounded cursor-pointer font-mono text-[10px]">
          Auditor: {config.model}
        </div>

        <div className="hover:bg-white/10 px-1.5 py-0.5 rounded cursor-pointer">
          Spaces: 2
        </div>

        <div className="hover:bg-white/10 px-1.5 py-0.5 rounded cursor-pointer">
          UTF-8
        </div>

        <div className="hover:bg-white/10 px-1.5 py-0.5 rounded cursor-pointer font-medium">
          {activeLanguage === 'typescript' ? 'TypeScript' : activeLanguage.toUpperCase()}
        </div>
      </div>
    </footer>
  );
};
