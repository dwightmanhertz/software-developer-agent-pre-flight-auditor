export interface WorkspaceFile {
  path: string;
  name: string;
  language: string;
  content: string;
  isModified?: boolean;
}

export interface ActiveDocumentState {
  file: WorkspaceFile;
  cursorLine: number;
  selectedText?: string;
  selectionRange?: { startLine: number; endLine: number };
}

export interface ProjectManifest {
  type: string;
  manifestPath: string;
  frameworks: string[];
  testFrameworks: string[];
  keyDependencies: string[];
  rawSummary: string;
}

export interface AuditorQuestion {
  id: string;
  question: string;
  options: string[];
}

export interface AuditResult {
  detected_assumptions: string[];
  blast_radius_risks: string[];
  questions: AuditorQuestion[];
  architectural_notes?: string[];
}

export interface UserClarifications {
  [questionId: string]: {
    question: string;
    answer: string;
  };
}

export interface ExtensionConfig {
  endpoint: string;
  apiKey: string;
  model: string;
  temperature: number;
  outputFormat: 'markdown' | 'cursorrules' | 'claude-code' | 'aider';
  autoClipboard: boolean;
  openSpecSplit: boolean;
}

export type WorkbenchView = 'editor' | 'split-spec' | 'extension-source' | 'settings';
