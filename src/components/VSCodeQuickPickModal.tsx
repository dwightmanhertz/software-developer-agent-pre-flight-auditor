import React, { useState, useEffect, useRef } from 'react';
import {
  Rocket,
  Check,
  ChevronRight,
  Sparkles,
  ArrowRight,
  Star,
  Pencil,
  X,
  Loader2,
  CheckCircle2,
  Copy,
  Terminal,
  ShieldAlert
} from 'lucide-react';
import { AuditorQuestion, UserClarifications, AuditResult } from '../types';
import { SAMPLE_PROMPT_PRESETS } from '../data/mockWorkspace';

export type ModalStep = 'input' | 'auditing' | 'questions' | 'done';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onRunAudit: (promptText: string) => Promise<AuditResult>;
  onFinishAudit: (promptText: string, auditResult: AuditResult, clarifications: UserClarifications) => void;
  activeFilePath: string;
  hasSelection: boolean;
}

export const VSCodeQuickPickModal: React.FC<Props> = ({
  isOpen,
  onClose,
  onRunAudit,
  onFinishAudit,
  activeFilePath,
  hasSelection
}) => {
  const [step, setStep] = useState<ModalStep>('input');
  const [promptInput, setPromptInput] = useState('');
  const [progressMsg, setProgressMsg] = useState('Inspecting workspace...');
  const [auditResult, setAuditResult] = useState<AuditResult | null>(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedOptionIndex, setSelectedOptionIndex] = useState(0);
  const [clarifications, setClarifications] = useState<UserClarifications>({});
  const [isWritingCustom, setIsWritingCustom] = useState(false);
  const [customInputValue, setCustomInputValue] = useState('');

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setStep('input');
      setPromptInput('');
      setCurrentQuestionIndex(0);
      setSelectedOptionIndex(0);
      setClarifications({});
      setIsWritingCustom(false);
      setCustomInputValue('');
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleStartAudit = async (customPrompt?: string) => {
    const text = customPrompt || promptInput;
    if (!text || text.trim().length < 3) return;

    setStep('auditing');
    setProgressMsg(`Inspecting active document (${activeFilePath})...`);

    // Simulated multi-stage progress for high visual feedback
    const t1 = setTimeout(() => {
      setProgressMsg('Inspecting project manifest: package.json (Express, Prisma, ioredis)...');
    }, 450);

    const t2 = setTimeout(() => {
      setProgressMsg('Interrogating Staff Engineer auditor (Qwen 2.5 Coder @ http://localhost:11434/v1)...');
    }, 900);

    const t3 = setTimeout(() => {
      setProgressMsg('Detecting implicit blindspots & blast-radius risks...');
    }, 1350);

    try {
      const result = await onRunAudit(text);
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);

      setAuditResult(result);
      setCurrentQuestionIndex(0);
      setSelectedOptionIndex(0);
      setStep('questions');
    } catch (e) {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      setStep('input');
    }
  };

  const handleSelectOption = (answerText: string) => {
    if (!auditResult) return;
    const currentQ = auditResult.questions[currentQuestionIndex];

    const updatedClarifications = {
      ...clarifications,
      [currentQ.id]: {
        question: currentQ.question,
        answer: answerText.replace(' [Default]', '')
      }
    };
    setClarifications(updatedClarifications);

    if (currentQuestionIndex + 1 < auditResult.questions.length) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
      setSelectedOptionIndex(0);
      setIsWritingCustom(false);
      setCustomInputValue('');
    } else {
      // Done with all questions!
      setStep('done');
      onFinishAudit(promptInput, auditResult, updatedClarifications);
    }
  };

  const handleAcceptAllDefaults = () => {
    if (!auditResult) return;
    const allDefs: UserClarifications = {};
    auditResult.questions.forEach((q) => {
      const defOpt = q.options.find(o => o.includes('[Default]')) || q.options[0];
      allDefs[q.id] = {
        question: q.question,
        answer: defOpt.replace(' [Default]', '')
      };
    });
    setClarifications(allDefs);
    setStep('done');
    onFinishAudit(promptInput, auditResult, allDefs);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose();
      return;
    }

    if (step === 'input' && e.key === 'Enter') {
      handleStartAudit();
    }

    if (step === 'questions' && auditResult && !isWritingCustom) {
      const currentQ = auditResult.questions[currentQuestionIndex];
      const totalItems = currentQ.options.length + 1; // options + custom write-in

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedOptionIndex((prev) => (prev + 1) % totalItems);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedOptionIndex((prev) => (prev - 1 + totalItems) % totalItems);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (selectedOptionIndex < currentQ.options.length) {
          handleSelectOption(currentQ.options[selectedOptionIndex]);
        } else {
          setIsWritingCustom(true);
        }
      }
    }
  };

  const currentQuestion = auditResult?.questions[currentQuestionIndex];

  return (
    <div
      className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-start justify-center pt-14 px-4 z-50 select-none font-sans"
      onClick={onClose}
      onKeyDown={handleKeyDown}
    >
      <div
        className="w-full max-w-2xl bg-[#1f1f1f] border border-[#454545] rounded-lg shadow-2xl overflow-hidden text-xs text-[#cccccc] flex flex-col animate-in fade-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Title Bar */}
        <div className="h-9 px-3 bg-[#252526] border-b border-[#333333] flex items-center justify-between text-[#858585]">
          <div className="flex items-center gap-2">
            <Rocket className="w-4 h-4 text-[#007acc]" />
            <span className="text-white font-medium">Agent Pre-Flight Auditor</span>
            <span className="text-[#666666]">·</span>
            <span className="font-mono text-[11px] text-[#999999]">{activeFilePath}</span>
            {hasSelection && (
              <span className="bg-[#007acc]/20 text-[#007acc] px-1.5 py-0.2 rounded text-[10px]">
                Selection Active
              </span>
            )}
          </div>
          <button
            onClick={onClose}
            className="text-[#858585] hover:text-white p-1 rounded hover:bg-[#333333]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* STEP 1: PROMPT INPUT */}
        {step === 'input' && (
          <div className="p-4 flex flex-col gap-3">
            <div>
              <div className="relative">
                <input
                  ref={inputRef}
                  type="text"
                  value={promptInput}
                  onChange={(e) => setPromptInput(e.target.value)}
                  placeholder="Describe the feature or bugfix (e.g., 'Add rate limiting to billing endpoint')..."
                  className="w-full h-10 px-3 pr-20 bg-[#2d2d2d] border border-[#3c3c3c] focus:border-[#007acc] focus:ring-1 focus:ring-[#007acc] rounded text-white text-xs outline-none transition-all placeholder:text-[#777777]"
                />
                <button
                  onClick={() => handleStartAudit()}
                  disabled={!promptInput.trim()}
                  className="absolute right-1.5 top-1.5 bottom-1.5 px-3 bg-[#007acc] hover:bg-[#0062a3] disabled:opacity-40 disabled:hover:bg-[#007acc] text-white rounded font-medium flex items-center gap-1 transition-colors"
                >
                  <span>Audit</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
              <span className="text-[11px] text-[#858585] mt-1.5 block">
                Press <kbd className="px-1 py-0.5 bg-[#2d2d2d] border border-[#3c3c3c] rounded text-[10px] text-white font-mono">Enter</kbd> to audit with Staff Engineer engine.
              </span>
            </div>

            {/* Quick Presets */}
            <div className="pt-2 border-t border-[#2d2d2d]">
              <span className="text-[10px] uppercase font-semibold text-[#858585] block mb-2">
                Or pick a realistic software task preset:
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {SAMPLE_PROMPT_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    onClick={() => {
                      setPromptInput(preset.prompt);
                      handleStartAudit(preset.prompt);
                    }}
                    className="p-2 bg-[#252526] hover:bg-[#2e2e30] hover:border-[#007acc] border border-[#333333] rounded text-left transition-all group"
                  >
                    <div className="text-white font-medium group-hover:text-[#007acc] flex items-center justify-between">
                      <span className="truncate">{preset.label}</span>
                      <ChevronRight className="w-3.5 h-3.5 opacity-50 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all shrink-0" />
                    </div>
                    <span className="text-[10px] text-[#777777] block truncate mt-0.5">
                      Target: {preset.contextFile}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: AUDITING PROGRESS */}
        {step === 'auditing' && (
          <div className="p-8 flex flex-col items-center justify-center gap-4 text-center">
            <div className="relative">
              <Loader2 className="w-8 h-8 text-[#007acc] animate-spin" />
              <Rocket className="w-3.5 h-3.5 text-white absolute inset-0 m-auto" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">Staff Engineer Pre-Flight Audit</h3>
              <p className="text-[#858585] text-xs font-mono mt-1 animate-pulse">
                {progressMsg}
              </p>
            </div>
            <div className="w-48 h-1 bg-[#2d2d2d] rounded-full overflow-hidden">
              <div className="h-full bg-[#007acc] rounded-full animate-indeterminate" />
            </div>
          </div>
        )}

        {/* STEP 3: INTERACTIVE QUICKPICK QUESTIONNAIRE */}
        {step === 'questions' && currentQuestion && (
          <div className="flex flex-col">
            {/* Question Header */}
            <div className="p-3 bg-[#252526] border-b border-[#333333]">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[#007acc] font-semibold text-[11px] uppercase tracking-wider">
                  Architectural Clarification {currentQuestionIndex + 1} of {auditResult?.questions.length}
                </span>
                <button
                  onClick={handleAcceptAllDefaults}
                  className="text-[11px] text-[#858585] hover:text-white flex items-center gap-1 hover:underline cursor-pointer"
                >
                  <Sparkles className="w-3 h-3 text-[#007acc]" />
                  <span>Accept All Defaults</span>
                </button>
              </div>
              <h3 className="text-sm font-semibold text-white leading-snug">
                {currentQuestion.question}
              </h3>
            </div>

            {/* Options List */}
            <div className="p-2 flex flex-col gap-1 max-h-72 overflow-y-auto">
              {currentQuestion.options.map((option, optIdx) => {
                const isDefault = option.includes('[Default]');
                const cleanOption = option.replace(' [Default]', '');
                const isSelected = selectedOptionIndex === optIdx;

                return (
                  <button
                    key={optIdx}
                    onClick={() => handleSelectOption(option)}
                    onMouseEnter={() => setSelectedOptionIndex(optIdx)}
                    className={`w-full p-2.5 rounded text-left flex items-start gap-2.5 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#007acc] text-white'
                        : 'bg-[#252526] hover:bg-[#2d2d30] text-[#cccccc]'
                    }`}
                  >
                    <div className="mt-0.5 shrink-0">
                      {isDefault ? (
                        <Star className={`w-3.5 h-3.5 ${isSelected ? 'text-white fill-white' : 'text-[#e2b340] fill-[#e2b340]'}`} />
                      ) : (
                        <div className={`w-3.5 h-3.5 rounded-full border ${isSelected ? 'border-white' : 'border-[#666666]'}`} />
                      )}
                    </div>

                    <div className="flex-1">
                      <div className="font-medium text-xs flex items-center gap-2">
                        <span>{cleanOption}</span>
                        {isDefault && (
                          <span className={`text-[10px] px-1.5 py-0.2 rounded font-sans font-semibold uppercase ${
                            isSelected ? 'bg-white/20 text-white' : 'bg-[#e2b340]/20 text-[#e2b340]'
                          }`}>
                            Recommended Default
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}

              {/* Custom Write-In Option */}
              {!isWritingCustom ? (
                <button
                  onClick={() => setIsWritingCustom(true)}
                  onMouseEnter={() => setSelectedOptionIndex(currentQuestion.options.length)}
                  className={`w-full p-2.5 rounded text-left flex items-center gap-2.5 transition-colors cursor-pointer ${
                    selectedOptionIndex === currentQuestion.options.length
                      ? 'bg-[#007acc] text-white'
                      : 'bg-[#252526] hover:bg-[#2d2d30] text-[#999999]'
                  }`}
                >
                  <Pencil className="w-3.5 h-3.5 shrink-0" />
                  <span className="font-medium text-xs">Write custom requirement / alternative constraint...</span>
                </button>
              ) : (
                <div className="p-2.5 bg-[#252526] border border-[#007acc] rounded flex items-center gap-2">
                  <input
                    type="text"
                    autoFocus
                    value={customInputValue}
                    onChange={(e) => setCustomInputValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && customInputValue.trim()) {
                        handleSelectOption(customInputValue.trim());
                      }
                    }}
                    placeholder="Type custom architectural constraint or specific invariant..."
                    className="flex-1 bg-transparent text-white text-xs outline-none"
                  />
                  <button
                    onClick={() => {
                      if (customInputValue.trim()) {
                        handleSelectOption(customInputValue.trim());
                      }
                    }}
                    className="px-2 py-1 bg-[#007acc] text-white rounded text-[11px] font-medium"
                  >
                    Confirm
                  </button>
                </div>
              )}
            </div>

            {/* Footer with navigation hint */}
            <div className="p-2.5 bg-[#181818] border-t border-[#2d2d2d] flex items-center justify-between text-[11px] text-[#777777]">
              <span>Use <kbd className="px-1 py-0.5 bg-[#252526] rounded border border-[#333333] text-white font-mono">↑</kbd> <kbd className="px-1 py-0.5 bg-[#252526] rounded border border-[#333333] text-white font-mono">↓</kbd> to navigate, <kbd className="px-1 py-0.5 bg-[#252526] rounded border border-[#333333] text-white font-mono">Enter</kbd> to select</span>
              <span>Question {currentQuestionIndex + 1} of {auditResult?.questions.length}</span>
            </div>
          </div>
        )}

        {/* STEP 4: AUDIT COMPLETE */}
        {step === 'done' && (
          <div className="p-6 flex flex-col items-center text-center gap-3">
            <div className="w-10 h-10 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">Battle-Tested Spec Generated!</h3>
              <p className="text-xs text-[#858585] mt-1">
                All implicit assumptions resolved. Spec has been compiled and copied to your clipboard.
              </p>
            </div>
            <div className="flex items-center gap-2 mt-2">
              <button
                onClick={onClose}
                className="px-4 py-2 bg-[#007acc] hover:bg-[#0062a3] text-white rounded font-medium text-xs transition-colors"
              >
                Inspect Spec in Editor Split
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
