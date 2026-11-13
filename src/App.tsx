import React, { useState, useEffect, useCallback } from 'react';
import { VSCodeTitleBar } from './components/VSCodeTitleBar';
import { VSCodeActivityBar, ActivityTab } from './components/VSCodeActivityBar';
import { VSCodeSidebar } from './components/VSCodeSidebar';
import { VSCodeEditor } from './components/VSCodeEditor';
import { SpecPreviewPanel } from './components/SpecPreviewPanel';
import { ExtensionSourceViewer } from './components/ExtensionSourceViewer';
import { VSCodeQuickPickModal } from './components/VSCodeQuickPickModal';
import { VSCodeTerminalPanel } from './components/VSCodeTerminalPanel';
import { VSCodeStatusBar } from './components/VSCodeStatusBar';
import { InstallGuideModal } from './components/InstallGuideModal';

import {
  WorkspaceFile,
  ExtensionConfig,
  AuditResult,
  UserClarifications,
  WorkbenchView
} from './types';
import { SAMPLE_WORKSPACE_FILES, MOCK_PROJECT_MANIFEST } from './data/mockWorkspace';
import { executeAudit } from './services/auditorEngine';
import { generateSpec } from './services/specGenerator';
import { downloadExtensionZip } from './services/zipExporter';

export default function App() {
  // Workspace files & editor state
  const [files] = useState<WorkspaceFile[]>(SAMPLE_WORKSPACE_FILES);
  const [activeFile, setActiveFile] = useState<WorkspaceFile>(SAMPLE_WORKSPACE_FILES[0]);
  const [openFiles, setOpenFiles] = useState<WorkspaceFile[]>([
    SAMPLE_WORKSPACE_FILES[0],
    SAMPLE_WORKSPACE_FILES[1]
  ]);
  const [hasSelection, setHasSelection] = useState<boolean>(true);

  // Selected code snippet
  const selectedSnippet = hasSelection && activeFile.name === 'billing.ts'
    ? activeFile.content.split('\n').slice(12, 45).join('\n')
    : undefined;

  // View & Navigation state
  const [activityTab, setActiveTab] = useState<ActivityTab>('explorer');
  const [activeView, setActiveView] = useState<WorkbenchView>('split-spec');
  const [activeExtensionFilePath, setActiveExtensionFilePath] = useState<string>('package.json');

  // Extension configuration
  const [config, setConfig] = useState<ExtensionConfig>({
    endpoint: 'http://localhost:11434/v1',
    apiKey: 'ollama',
    model: 'qwen2.5-coder:latest',
    temperature: 0.2,
    outputFormat: 'markdown',
    autoClipboard: true,
    openSpecSplit: true
  });

  // Modal & Audit State
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [isInstallGuideOpen, setIsInstallGuideOpen] = useState<boolean>(false);
  const [auditResult, setAuditResult] = useState<AuditResult | undefined>(undefined);
  const [lastRawPrompt, setLastRawPrompt] = useState<string>('Add rate limiting to billing endpoint');
  const [clarifications, setClarifications] = useState<UserClarifications>({
    storage_backend: {
      question: 'What backend should store the rate-limit buckets?',
      answer: 'Redis / ioredis Token Bucket (Distributed cluster safe)'
    },
    failure_mode: {
      question: 'If the rate-limit store is unreachable, what is the failure behavior?',
      answer: 'Fail-Open: Log warning, alert telemetry, but permit payment traffic'
    },
    webhook_bypass: {
      question: 'How should incoming third-party callbacks (e.g., Stripe webhooks) be handled?',
      answer: 'Bypass limiter via verified signature & IP whitelist'
    },
    client_identifier: {
      question: 'What key should identify the rate-limited client?',
      answer: 'Authenticated Customer ID (Fallback to Client IP for unauthenticated)'
    }
  });

  // Console Logs
  const [logs, setLogs] = useState<string[]>([
    '[PreFlight] Initialized Agent Pre-Flight Auditor extension v1.0.0',
    '[PreFlight] Shortcut registered: Cmd+Alt+P (or Ctrl+Alt+P)',
    '[ContextExtractor] Active project: my-saas-platform with Express & Prisma',
    '[Auditor] Ready to audit task prompts against local LLM endpoint (Qwen 2.5 Coder)'
  ]);

  // Initial generated spec
  const [specContent, setSpecContent] = useState<string>(() => {
    const initialAudit: AuditResult = {
      detected_assumptions: [
        'Assumed local in-memory store instead of distributed cache.',
        'Omitted failure mode: Should the endpoint fail-open or fail-closed on cache outage?',
        'Did not specify whether internal webhook callbacks (Stripe events) should bypass the rate limiter.',
        'Did not define response format: HTTP 429 Retry-After header vs custom JSON error payload.'
      ],
      blast_radius_risks: [
        'Might accidentally rate-limit automated third-party payment webhooks, dropping crucial payment confirmations.',
        'In multi-node deployments, in-memory rate limiting produces leaky, inconsistent quotas.',
        'High-concurrency bursts could cause Redis connection pool starvation if key eviction is unconfigured.'
      ],
      questions: [
        {
          id: 'storage_backend',
          question: 'What backend should store the rate-limit buckets?',
          options: [
            'Redis / ioredis Token Bucket (Distributed cluster safe) [Default]',
            'In-Memory Map (Single-node only)',
            'PostgreSQL Database table'
          ]
        }
      ]
    };
    return generateSpec(
      'Add rate limiting to billing endpoint',
      SAMPLE_WORKSPACE_FILES[0],
      SAMPLE_WORKSPACE_FILES[0].content.split('\n').slice(12, 45).join('\n'),
      MOCK_PROJECT_MANIFEST,
      initialAudit,
      {
        storage_backend: {
          question: 'What backend should store the rate-limit buckets?',
          answer: 'Redis / ioredis Token Bucket (Distributed cluster safe)'
        },
        failure_mode: {
          question: 'If the rate-limit store is unreachable, what is the failure behavior?',
          answer: 'Fail-Open: Log warning, alert telemetry, but permit payment traffic'
        },
        webhook_bypass: {
          question: 'How should incoming third-party callbacks (e.g., Stripe webhooks) be handled?',
          answer: 'Bypass limiter via verified signature & IP whitelist'
        },
        client_identifier: {
          question: 'What key should identify the rate-limited client?',
          answer: 'Authenticated Customer ID (Fallback to Client IP for unauthenticated)'
        }
      },
      {
        endpoint: 'http://localhost:11434/v1',
        apiKey: 'ollama',
        model: 'qwen2.5-coder:latest',
        temperature: 0.2,
        outputFormat: 'markdown',
        autoClipboard: true,
        openSpecSplit: true
      }
    );
  });

  // Global keydown listener for Cmd+Alt+P / Ctrl+Alt+P / Cmd+Shift+P
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      // Cmd+Alt+P or Ctrl+Alt+P
      if ((e.metaKey || e.ctrlKey) && (e.altKey || e.shiftKey) && (e.key === 'p' || e.key === 'P')) {
        e.preventDefault();
        setIsModalOpen(true);
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  const handleOpenFile = (file: WorkspaceFile) => {
    setActiveFile(file);
    if (!openFiles.some((f) => f.path === file.path)) {
      setOpenFiles([...openFiles, file]);
    }
  };

  const handleCloseFile = (fileToClose: WorkspaceFile) => {
    const remaining = openFiles.filter((f) => f.path !== fileToClose.path);
    if (remaining.length > 0) {
      setOpenFiles(remaining);
      if (activeFile.path === fileToClose.path) {
        setActiveFile(remaining[0]);
      }
    }
  };

  const handleRunAudit = async (promptText: string): Promise<AuditResult> => {
    setLastRawPrompt(promptText);
    const log1 = `[PreFlight] Initiated audit for prompt: "${promptText}"`;
    const log2 = `[ContextExtractor] Inspected file ${activeFile.path} (Selection active: ${hasSelection})`;
    setLogs((prev) => [...prev, log1, log2]);

    const result = await executeAudit(
      promptText,
      activeFile,
      selectedSnippet,
      MOCK_PROJECT_MANIFEST,
      config
    );

    setAuditResult(result);
    setLogs((prev) => [
      ...prev,
      `[Auditor] Staff Engineer audit identified ${result.detected_assumptions.length} assumptions and ${result.blast_radius_risks.length} blast-radius invariants.`,
      `[QuickPick] Formulated ${result.questions.length} high-leverage architectural questions.`
    ]);

    return result;
  };

  const handleFinishAudit = (
    promptText: string,
    result: AuditResult,
    clarifiedDecisions: UserClarifications
  ) => {
    setClarifications(clarifiedDecisions);
    const newSpec = generateSpec(
      promptText,
      activeFile,
      selectedSnippet,
      MOCK_PROJECT_MANIFEST,
      result,
      clarifiedDecisions,
      config
    );

    setSpecContent(newSpec);
    setActiveView('split-spec');

    setLogs((prev) => [
      ...prev,
      `[SpecGenerator] Locked ${Object.keys(clarifiedDecisions).length} decisions.`,
      `[SpecGenerator] Success: Battle-tested spec compiled & copied to clipboard!`,
      `[SpecGenerator] Opened side-by-side Markdown spec preview.`
    ]);

    if (config.autoClipboard) {
      navigator.clipboard?.writeText(newSpec).catch(() => {});
    }
  };

  const handleUpdateFormat = (format: ExtensionConfig['outputFormat']) => {
    const updatedCfg = { ...config, outputFormat: format };
    setConfig(updatedCfg);
    if (auditResult) {
      const refreshedSpec = generateSpec(
        lastRawPrompt,
        activeFile,
        selectedSnippet,
        MOCK_PROJECT_MANIFEST,
        auditResult,
        clarifications,
        updatedCfg
      );
      setSpecContent(refreshedSpec);
    }
  };

  return (
    <div className="w-screen h-screen flex flex-col bg-[#1e1e1e] text-[#cccccc] overflow-hidden select-none font-sans">
      {/* VS Code Title Bar */}
      <VSCodeTitleBar
        activeFileName={activeFile.name}
        onOpenAudit={() => setIsModalOpen(true)}
        activeView={activeView}
        setActiveView={setActiveView}
        hasGeneratedSpec={Boolean(specContent)}
        onDownloadExtension={downloadExtensionZip}
        onOpenInstallGuide={() => setIsInstallGuideOpen(true)}
      />

      {/* Main Workspace Frame */}
      <div className="flex-1 flex overflow-hidden min-h-0">
        {/* Left Activity Bar Rail */}
        <VSCodeActivityBar
          activeTab={activityTab}
          setActiveTab={(tab) => {
            setActiveTab(tab);
            if (tab === 'source') {
              setActiveView('extension-source');
            } else if (tab === 'settings') {
              // sidebar handles settings
            } else if (activeView === 'extension-source') {
              setActiveView('split-spec');
            }
          }}
          onOpenAudit={() => setIsModalOpen(true)}
          hasActiveSpec={Boolean(specContent)}
        />

        {/* Collapsible Sidebar */}
        <VSCodeSidebar
          activeTab={activityTab}
          files={files}
          activeFile={activeFile}
          onSelectFile={(f) => {
            handleOpenFile(f);
            if (activeView === 'extension-source') {
              setActiveView('split-spec');
            }
          }}
          manifest={MOCK_PROJECT_MANIFEST}
          hasSelection={hasSelection}
          selectedText={selectedSnippet}
          config={config}
          onUpdateConfig={(updates) => setConfig({ ...config, ...updates })}
          auditResult={auditResult}
          onOpenAudit={() => setIsModalOpen(true)}
          onSelectExtensionFile={(path) => {
            setActiveExtensionFilePath(path);
            setActiveView('extension-source');
          }}
          activeExtensionFilePath={activeExtensionFilePath}
          onDownloadZip={downloadExtensionZip}
        />

        {/* Central Editor / Split Spec Viewport */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          <div className="flex-1 flex min-h-0 overflow-hidden">
            {activeView === 'extension-source' ? (
              <ExtensionSourceViewer
                activeFilePath={activeExtensionFilePath}
                onSelectFile={setActiveExtensionFilePath}
              />
            ) : (
              <>
                {/* Code Editor Panel */}
                <VSCodeEditor
                  openFiles={openFiles}
                  activeFile={activeFile}
                  onSelectFile={handleOpenFile}
                  onCloseFile={handleCloseFile}
                  hasSelection={hasSelection}
                  onToggleSelection={() => setHasSelection(!hasSelection)}
                  onOpenAudit={() => setIsModalOpen(true)}
                />

                {/* Side-by-Side Spec Preview Panel */}
                {activeView === 'split-spec' && (
                  <SpecPreviewPanel
                    specContent={specContent}
                    rawPrompt={lastRawPrompt}
                    config={config}
                    onUpdateFormat={handleUpdateFormat}
                    onOpenAudit={() => setIsModalOpen(true)}
                  />
                )}
              </>
            )}
          </div>

          {/* Bottom Terminal & Output Panel */}
          <VSCodeTerminalPanel
            auditResult={auditResult}
            logs={logs}
            onClearLogs={() => setLogs([])}
          />
        </div>
      </div>

      {/* Bottom Status Bar */}
      <VSCodeStatusBar
        onOpenAudit={() => setIsModalOpen(true)}
        config={config}
        activeLanguage={activeFile.language}
      />

      {/* Floating QuickPick Interrogation Modal */}
      <VSCodeQuickPickModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onRunAudit={handleRunAudit}
        onFinishAudit={handleFinishAudit}
        activeFilePath={activeFile.path}
        hasSelection={hasSelection}
      />

      {/* How to Install in VS Code Modal */}
      <InstallGuideModal
        isOpen={isInstallGuideOpen}
        onClose={() => setIsInstallGuideOpen(false)}
      />
    </div>
  );
}
