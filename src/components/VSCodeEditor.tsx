import React from 'react';
import { WorkspaceFile } from '../types';
import { FileCode, FileJson, Database, X, Sparkles, Check } from 'lucide-react';

interface Props {
  openFiles: WorkspaceFile[];
  activeFile: WorkspaceFile;
  onSelectFile: (file: WorkspaceFile) => void;
  onCloseFile: (file: WorkspaceFile) => void;
  hasSelection: boolean;
  onToggleSelection: () => void;
  onOpenAudit: () => void;
}

export const VSCodeEditor: React.FC<Props> = ({
  openFiles,
  activeFile,
  onSelectFile,
  onCloseFile,
  hasSelection,
  onToggleSelection,
  onOpenAudit
}) => {
  const lines = activeFile.content.split('\n');

  // Highlight range for selection simulation: lines 13 to 45 if activeFile is billing.ts
  const isSelectionApplicable = activeFile.name === 'billing.ts';
  const selectionStart = 13;
  const selectionEnd = 45;

  const getFileIcon = (fileName: string) => {
    if (fileName.endsWith('.ts')) return <FileCode className="w-3.5 h-3.5 text-[#3178c6]" />;
    if (fileName.endsWith('.json')) return <FileJson className="w-3.5 h-3.5 text-[#cbcb41]" />;
    if (fileName.endsWith('.prisma')) return <Database className="w-3.5 h-3.5 text-[#0c344b]" />;
    return <FileCode className="w-3.5 h-3.5 text-[#cccccc]" />;
  };

  return (
    <div className="flex-1 flex flex-col bg-[#1e1e1e] overflow-hidden select-text min-w-0">
      {/* Tab Bar */}
      <div className="h-9 bg-[#181818] border-b border-[#2d2d2d] flex items-center overflow-x-auto shrink-0 select-none">
        {openFiles.map((file) => {
          const isActive = activeFile.path === file.path;
          return (
            <div
              key={file.path}
              onClick={() => onSelectFile(file)}
              className={`h-full flex items-center gap-2 px-3 text-xs border-r border-[#2d2d2d] cursor-pointer group transition-colors ${
                isActive
                  ? 'bg-[#1e1e1e] text-white font-medium border-t-2 border-t-[#007acc]'
                  : 'bg-[#181818] text-[#969696] hover:bg-[#1f1f1f] hover:text-[#cccccc]'
              }`}
            >
              {getFileIcon(file.name)}
              <span>{file.name}</span>
              {openFiles.length > 1 && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseFile(file);
                  }}
                  className="opacity-0 group-hover:opacity-100 hover:text-white p-0.5 rounded transition-opacity"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Breadcrumb & Action bar */}
      <div className="h-7 bg-[#1e1e1e] border-b border-[#2d2d2d] px-4 flex items-center justify-between text-[11px] text-[#858585] select-none shrink-0 font-mono">
        <div className="flex items-center gap-1 truncate">
          <span>my-saas-platform</span>
          <span>&gt;</span>
          <span className="truncate">{activeFile.path.replace(/\//g, ' > ')}</span>
        </div>

        {isSelectionApplicable && (
          <div className="flex items-center gap-2">
            <button
              onClick={onToggleSelection}
              className={`px-2 py-0.5 rounded text-[10px] font-sans transition-colors ${
                hasSelection
                  ? 'bg-[#007acc]/20 text-[#007acc] border border-[#007acc]/40 font-medium'
                  : 'bg-[#2a2d2e] hover:bg-[#333333] text-[#cccccc]'
              }`}
            >
              {hasSelection ? '✓ Selection Active (Lines 14-46)' : '+ Select Target Charge Handler'}
            </button>

            {hasSelection && (
              <button
                onClick={onOpenAudit}
                className="flex items-center gap-1 px-2 py-0.5 bg-[#007acc] hover:bg-[#0062a3] text-white rounded text-[10px] font-sans font-medium transition-colors shadow-sm"
              >
                <Sparkles className="w-3 h-3" />
                <span>Audit Selection</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Code Viewer Viewport */}
      <div className="flex-1 overflow-auto font-mono text-[12px] leading-5 text-[#d4d4d4] p-2 bg-[#1e1e1e]">
        <table className="w-full border-collapse">
          <tbody>
            {lines.map((lineText, idx) => {
              const lineNum = idx + 1;
              const isSelected = hasSelection && isSelectionApplicable && lineNum >= selectionStart && lineNum <= selectionEnd;

              return (
                <tr
                  key={lineNum}
                  className={`hover:bg-[#282828] transition-colors ${
                    isSelected ? 'bg-[#264f78]/35' : ''
                  }`}
                >
                  {/* Line Number */}
                  <td className="w-12 text-right pr-4 text-[#858585] select-none text-[11px] tabular-nums">
                    {lineNum}
                  </td>

                  {/* Line Code Content */}
                  <td className="whitespace-pre font-mono pl-2">
                    {renderSyntaxLine(lineText, activeFile.language)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/**
 * Lightweight token highlighter for keywords, strings, comments, and types.
 */
function renderSyntaxLine(text: string, language: string) {
  if (text.trim().startsWith('//') || text.trim().startsWith('*') || text.trim().startsWith('/*')) {
    return <span className="text-[#6a9955] italic">{text}</span>;
  }

  // Split line for basic tokens
  const parts = text.split(/(\b(?:import|export|from|const|let|async|await|return|try|catch|function|if|model|datasource|generator|interface|type)\b|"[^"]*"|'[^']*'|`[^`]*`)/g);

  return (
    <span>
      {parts.map((part, i) => {
        if (/^(import|export|from|const|let|async|await|return|try|catch|function|if|model|datasource|generator|interface|type)$/.test(part)) {
          return <span key={i} className="text-[#c586c0] font-semibold">{part}</span>;
        }
        if ((part.startsWith('"') && part.endsWith('"')) || (part.startsWith("'") && part.endsWith("'")) || (part.startsWith('`') && part.endsWith('`'))) {
          return <span key={i} className="text-[#ce9178]">{part}</span>;
        }
        if (/\b(?:Router|Request|Response|Stripe|Prisma|Customer|Invoice)\b/.test(part)) {
          return <span key={i} className="text-[#4ec9b0]">{part}</span>;
        }
        if (/\b(?:status|json|create|findUnique|post|get|error|message)\b/.test(part)) {
          return <span key={i} className="text-[#dcdcaa]">{part}</span>;
        }
        return <span key={i}>{part}</span>;
      })}
    </span>
  );
}
