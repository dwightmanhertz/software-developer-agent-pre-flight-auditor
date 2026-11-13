/**
 * Types and interfaces for the Agent Pre-Flight Auditor extension.
 */

export interface ActiveDocumentContext {
  filePath: string;
  relativePath: string;
  languageId: string;
  selectedCode?: string;
  totalLines: number;
  cursorLine: number;
  enclosingSnippet?: string;
  sensitiveFileSkipped?: boolean;
}

export interface ProjectManifestInfo {
  type: 'node' | 'rust' | 'python' | 'go' | 'java' | 'ruby' | 'unknown';
  manifestPath: string;
  frameworks: string[];
  testFrameworks: string[];
  keyDependencies: string[];
  rawSummary: string;
}

export interface WorkspaceContext {
  rootName: string;
  rootPath: string;
  activeDoc?: ActiveDocumentContext;
  manifest?: ProjectManifestInfo;
  shallowDirectoryTree: string[];
  gitBranch?: string;
}

export interface ConditionalFollowupQuestion {
  trigger_option_contains: string;
  id: string;
  question: string;
  options: string[];
}

export interface AuditorQuestion {
  id: string;
  question: string;
  options: string[];
  conditional_followups?: ConditionalFollowupQuestion[];
}

export interface AuditResult {
  detected_assumptions: string[];
  blast_radius_risks: string[];
  questions: AuditorQuestion[];
  architectural_notes?: string[];
  verification_criteria?: string[];
  usedFallback?: boolean;
  fallbackReason?: string;
  rawResponsePreview?: string;
}

export interface UserClarifications {
  [questionId: string]: {
    question: string;
    answer: string;
    isCustom?: boolean;
  };
}

export interface QuickPickOutcome {
  clarifications: UserClarifications;
  usedCustomInput: boolean;
  conditionalFollowupsAsked: number;
}

export interface ExtensionConfig {
  endpoint: string;
  apiKey: string;
  model: string;
  temperature: number;
  maxTokens: number;
  reasoningEffort: 'low' | 'medium' | 'high' | 'default';
  timeoutSeconds: number;
  outputFormat: 'markdown' | 'cursorrules' | 'claude-code' | 'aider';
  autoClipboard: boolean;
  openSpecSplit: boolean;
  includeActiveFile: 'selectionOnly' | 'always' | 'never';
  maxInitialQuestions: number;
  maxFollowupQuestions: number;
  followupMode: 'onCustomInput' | 'alwaysAsk' | 'auto' | 'off';
}
