import React from 'react';
import { Files, Rocket, Package, Settings, Sparkles, Terminal } from 'lucide-react';

export type ActivityTab = 'explorer' | 'auditor' | 'source' | 'settings';

interface Props {
  activeTab: ActivityTab;
  setActiveTab: (tab: ActivityTab) => void;
  onOpenAudit: () => void;
  hasActiveSpec: boolean;
}

export const VSCodeActivityBar: React.FC<Props> = ({
  activeTab,
  setActiveTab,
  onOpenAudit,
  hasActiveSpec
}) => {
  return (
    <aside className="w-12 bg-[#181818] border-r border-[#2d2d2d] flex flex-col items-center justify-between py-2 shrink-0 z-10 select-none">
      {/* Top action icons */}
      <div className="flex flex-col items-center gap-1 w-full">
        <button
          onClick={() => setActiveTab('explorer')}
          className={`w-10 h-10 flex items-center justify-center rounded transition-colors relative ${
            activeTab === 'explorer'
              ? 'text-white bg-[#2a2d2e]'
              : 'text-[#858585] hover:text-[#cccccc]'
          }`}
          title="Explorer (Files & Context)"
        >
          {activeTab === 'explorer' && (
            <div className="absolute left-0 top-1.5 bottom-1.5 w-0.5 bg-[#007acc] rounded-r" />
          )}
          <Files className="w-5 h-5" />
        </button>

        <button
          onClick={() => {
            setActiveTab('auditor');
            onOpenAudit();
          }}
          className={`w-10 h-10 flex items-center justify-center rounded transition-colors relative ${
            activeTab === 'auditor'
              ? 'text-[#007acc] bg-[#2a2d2e]'
              : 'text-[#858585] hover:text-[#cccccc]'
          }`}
          title="Agent Pre-Flight Auditor (Cmd+Alt+P)"
        >
          {activeTab === 'auditor' && (
            <div className="absolute left-0 top-1.5 bottom-1.5 w-0.5 bg-[#007acc] rounded-r" />
          )}
          <Rocket className="w-5 h-5" />
          {hasActiveSpec && (
            <div className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#007acc]" />
          )}
        </button>

        <button
          onClick={() => setActiveTab('source')}
          className={`w-10 h-10 flex items-center justify-center rounded transition-colors relative ${
            activeTab === 'source'
              ? 'text-white bg-[#2a2d2e]'
              : 'text-[#858585] hover:text-[#cccccc]'
          }`}
          title="Extension Source Code & VSIX Package"
        >
          {activeTab === 'source' && (
            <div className="absolute left-0 top-1.5 bottom-1.5 w-0.5 bg-[#007acc] rounded-r" />
          )}
          <Package className="w-5 h-5" />
        </button>
      </div>

      {/* Bottom icons */}
      <div className="flex flex-col items-center gap-1 w-full">
        <button
          onClick={() => setActiveTab('settings')}
          className={`w-10 h-10 flex items-center justify-center rounded transition-colors relative ${
            activeTab === 'settings'
              ? 'text-white bg-[#2a2d2e]'
              : 'text-[#858585] hover:text-[#cccccc]'
          }`}
          title="Pre-Flight Extension Settings (LLM Endpoint)"
        >
          {activeTab === 'settings' && (
            <div className="absolute left-0 top-1.5 bottom-1.5 w-0.5 bg-[#007acc] rounded-r" />
          )}
          <Settings className="w-5 h-5" />
        </button>
      </div>
    </aside>
  );
};
