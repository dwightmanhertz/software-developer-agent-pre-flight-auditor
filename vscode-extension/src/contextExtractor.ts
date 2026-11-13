import * as vscode from 'vscode';
import * as path from 'path';
import { WorkspaceContext, ActiveDocumentContext, ProjectManifestInfo } from './types';

const SENSITIVE_PATH_PATTERNS: RegExp[] = [
  /(?:^|[\\/])\.env(?:\.[^\\/]+)?$/i,
  /\.(?:pem|key|p8|p12|pfx|crt|cer|der|jks|keystore|gpg)$/i,
  /(?:^|[\\/])(?:id_rsa|id_dsa|id_ecdsa|id_ed25519)(?:\.pub)?$/i,
  /(?:^|[\\/])\.(?:npmrc|pypirc|netrc|dockercfg|git-credentials|htpasswd)$/i,
  /(?:^|[\\/])(?:kubeconfig|terraform\.tfvars(?:\.json)?|.*\.tfvars(?:\.json)?)$/i,
  /(?:^|[\\/])application-(?:prod|production|staging|secret|secrets|local)\.(?:properties|ya?ml)$/i,
  /(?:^|[\\/])(?:secrets?|credentials?|service[-_]?account)[^\\/]*\.(?:json|ya?ml|toml|ini|conf|txt|properties)$/i,
];

export function isSensitiveDocument(document: vscode.TextDocument): boolean {
  if (document.uri.scheme !== 'file' && document.uri.scheme !== 'untitled') {
    return true;
  }
  const fsPath = document.uri.fsPath || '';
  return SENSITIVE_PATH_PATTERNS.some((pattern) => pattern.test(fsPath));
}

const NON_SECRET_PLACEHOLDER_RE = /^(?:string|number|boolean|unknown|any|null|undefined|true|false|void|object|Secret|\[REDACTED.*\]|\$\{[^}]+\}|<[^>]+>|process\.env\.|System\.getenv)/i;

export function redactSecrets(input: string): string {
  return input
    // Private key blocks
    .replace(/-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g, '[REDACTED_PRIVATE_KEY]')
    // Known provider token prefixes
    .replace(
      /\b(?:sk-proj-[A-Za-z0-9_-]{20,}|sk-[A-Za-z0-9]{20,}|sk_(?:live|test)_[A-Za-z0-9]{16,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|glpat-[A-Za-z0-9_-]{20,}|npm_[A-Za-z0-9]{20,}|SG\.[A-Za-z0-9_-]{20,}|whsec_[A-Za-z0-9]{16,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z\-_]{35}|xox[baprs]-[0-9A-Za-z-]{10,})\b/g,
      '[REDACTED_TOKEN]'
    )
    // Bearer tokens
    .replace(/(Bearer\s+)[A-Za-z0-9\-._~+/]+=*/gi, '$1[REDACTED_TOKEN]')
    // Embedded credentials in URLs / database connection strings
    .replace(/((?:[a-zA-Z][a-zA-Z0-9+.-]*:)*\/\/[^:\s/@"']+:)(?!\[REDACTED)([^@\s/"']{2,})(@)/g, '$1[REDACTED]$3')
    // Quoted key=value or key: value secret assignments
    .replace(
      /((?:password|passwd|secret|api[_-]?key|access[_-]?token|auth[_-]?token|private[_-]?key|client[_-]?secret|webhook[_-]?secret|jwt[_-]?secret|encryption[_-]?key|signing[_-]?key|database_url)\s*[:=]\s*)(["'`])[^"'`\r\n]{4,}\2/gi,
      '$1$2[REDACTED]$2'
    )
    // Unquoted key=value or key: value secret assignments (e.g. .properties, .env, YAML)
    .replace(
      /(\b(?:[a-zA-Z0-9_.-]*\.)?(?:password|passwd|secret|api[_-]?key|access[_-]?token|auth[_-]?token|private[_-]?key|client[_-]?secret|webhook[_-]?secret|jwt[_-]?secret|encryption[_-]?key|signing[_-]?key|database_url)\s*[:=]\s*)([^\s"'`#,;{}\r\n]{4,})/gi,
      (full, prefix: string, value: string) => {
        if (NON_SECRET_PLACEHOLDER_RE.test(value)) {
          return full;
        }
        return `${prefix}[REDACTED]`;
      }
    );
}

/**
 * Extracts active workspace context:
 * 1. Active document: path, language ID, selected text / enclosing context.
 * 2. Project manifest: parses package.json, Cargo.toml, pyproject.toml, go.mod, etc.
 * 3. File tree summary: shallow listing of top-level directories and primary source dirs.
 */
export async function extractWorkspaceContext(options?: {
  includeActiveFile?: boolean;
}): Promise<WorkspaceContext> {
  if (!vscode.workspace.isTrusted) {
    throw new Error('Workspace is not trusted. Trust this workspace to enable Pre-Flight context extraction.');
  }

  const workspaceFolders = vscode.workspace.workspaceFolders;
  const rootFolder = workspaceFolders && workspaceFolders.length > 0 ? workspaceFolders[0] : undefined;

  const rootPath = rootFolder ? rootFolder.uri.fsPath : process.cwd();
  const rootName = rootFolder ? rootFolder.name : path.basename(rootPath);

  // 1. Active Document Context (only when enabled)
  const includeActiveFile = options?.includeActiveFile ?? true;
  const activeDoc = includeActiveFile ? extractActiveDocument(rootPath) : undefined;

  // 2. Project Manifest Context
  const manifest = await extractProjectManifest(rootFolder);

  // 3. Shallow Directory Tree
  const shallowDirectoryTree = await extractShallowTree(rootFolder);

  // 4. Git branch detection (if VS Code git extension is active)
  const gitBranch = await extractGitBranch(rootFolder);

  return {
    rootName,
    rootPath,
    activeDoc,
    manifest,
    shallowDirectoryTree,
    gitBranch
  };
}

function extractActiveDocument(rootPath: string): ActiveDocumentContext | undefined {
  const editor = vscode.window.activeTextEditor;
  if (!editor) {
    return undefined;
  }

  const document = editor.document;
  const filePath = document.uri.fsPath;
  const relativePath = path.relative(rootPath, filePath) || filePath;
  const languageId = document.languageId;
  const totalLines = document.lineCount;
  const cursorLine = editor.selection.active.line + 1;

  if (isSensitiveDocument(document)) {
    return {
      filePath,
      relativePath,
      languageId,
      selectedCode: undefined,
      totalLines,
      cursorLine,
      sensitiveFileSkipped: true,
    };
  }

  // Selection inspection
  let selectedCode: string | undefined;
  if (!editor.selection.isEmpty) {
    selectedCode = document.getText(editor.selection);
  } else {
    // If no explicit selection, grab a window around cursor (up to 30 lines)
    const startLine = Math.max(0, editor.selection.active.line - 15);
    const endLine = Math.min(totalLines - 1, editor.selection.active.line + 15);
    const range = new vscode.Range(startLine, 0, endLine, document.lineAt(endLine).text.length);
    selectedCode = document.getText(range);
  }

  return {
    filePath,
    relativePath,
    languageId,
    selectedCode: selectedCode ? redactSecrets(selectedCode.trim()) : undefined,
    totalLines,
    cursorLine,
    sensitiveFileSkipped: false,
  };
}

async function extractProjectManifest(rootFolder?: vscode.WorkspaceFolder): Promise<ProjectManifestInfo | undefined> {
  if (!rootFolder) {
    return undefined;
  }

  const rootUri = rootFolder.uri;

  // Check package.json (Node/TS/JS)
  try {
    const pkgUri = vscode.Uri.joinPath(rootUri, 'package.json');
    const contentBytes = await vscode.workspace.fs.readFile(pkgUri);
    const pkg = JSON.parse(new TextDecoder().decode(contentBytes));

    const allDeps = {
      ...(pkg.dependencies || {}),
      ...(pkg.devDependencies || {})
    };

    const frameworks: string[] = [];
    const testFrameworks: string[] = [];
    const keyDependencies: string[] = [];

    const depNames = Object.keys(allDeps);

    // Framework detection
    if (depNames.includes('next')) frameworks.push('Next.js');
    if (depNames.includes('react')) frameworks.push('React');
    if (depNames.includes('vue')) frameworks.push('Vue');
    if (depNames.includes('express')) frameworks.push('Express');
    if (depNames.includes('fastify')) frameworks.push('Fastify');
    if (depNames.includes('nestjs') || depNames.includes('@nestjs/core')) frameworks.push('NestJS');
    if (depNames.includes('hono')) frameworks.push('Hono');
    if (depNames.includes('svelte')) frameworks.push('Svelte');

    // Test runner detection
    if (depNames.includes('vitest')) testFrameworks.push('Vitest');
    if (depNames.includes('jest')) testFrameworks.push('Jest');
    if (depNames.includes('playwright') || depNames.includes('@playwright/test')) testFrameworks.push('Playwright');
    if (depNames.includes('cypress')) testFrameworks.push('Cypress');

    // Key libraries
    ['prisma', 'drizzle-orm', 'tailwindcss', 'redux', 'zustand', 'trpc', 'zod', 'typeorm', 'mongoose'].forEach(dep => {
      if (depNames.some(d => d.includes(dep))) keyDependencies.push(dep);
    });

    return {
      type: 'node',
      manifestPath: 'package.json',
      frameworks: frameworks.length > 0 ? frameworks : ['Node.js'],
      testFrameworks: testFrameworks.length > 0 ? testFrameworks : ['Node Test Runner'],
      keyDependencies: keyDependencies.length > 0 ? keyDependencies : Object.keys(pkg.dependencies || {}).slice(0, 8),
      rawSummary: `Node/TS: ${frameworks.join(', ') || 'Standard'}, Dependencies: ${Object.keys(pkg.dependencies || {}).slice(0, 6).join(', ')}`
    };
  } catch {
    // Not a node project or unreadable, check others
  }

  // Check Cargo.toml (Rust)
  try {
    const cargoUri = vscode.Uri.joinPath(rootUri, 'Cargo.toml');
    const contentBytes = await vscode.workspace.fs.readFile(cargoUri);
    const text = new TextDecoder().decode(contentBytes);

    const frameworks: string[] = [];
    if (text.includes('axum')) frameworks.push('Axum');
    if (text.includes('actix-web')) frameworks.push('Actix-Web');
    if (text.includes('tokio')) frameworks.push('Tokio');
    if (text.includes('diesel')) frameworks.push('Diesel');
    if (text.includes('sqlx')) frameworks.push('SQLx');

    return {
      type: 'rust',
      manifestPath: 'Cargo.toml',
      frameworks: frameworks.length > 0 ? frameworks : ['Rust Standard'],
      testFrameworks: ['cargo test'],
      keyDependencies: frameworks,
      rawSummary: `Rust project with Cargo.toml (Frameworks: ${frameworks.join(', ') || 'crates'})`
    };
  } catch {}

  // Check pyproject.toml / requirements.txt (Python)
  try {
    const pyUri = vscode.Uri.joinPath(rootUri, 'pyproject.toml');
    const contentBytes = await vscode.workspace.fs.readFile(pyUri);
    const text = new TextDecoder().decode(contentBytes);

    const frameworks: string[] = [];
    if (text.includes('fastapi')) frameworks.push('FastAPI');
    if (text.includes('django')) frameworks.push('Django');
    if (text.includes('flask')) frameworks.push('Flask');
    if (text.includes('sqlalchemy')) frameworks.push('SQLAlchemy');
    if (text.includes('pydantic')) frameworks.push('Pydantic');

    return {
      type: 'python',
      manifestPath: 'pyproject.toml',
      frameworks: frameworks.length > 0 ? frameworks : ['Python Standard'],
      testFrameworks: text.includes('pytest') ? ['pytest'] : ['unittest'],
      keyDependencies: frameworks,
      rawSummary: `Python project with pyproject.toml (${frameworks.join(', ') || 'standard'})`
    };
  } catch {}

  // Check go.mod (Go)
  try {
    const goUri = vscode.Uri.joinPath(rootUri, 'go.mod');
    const contentBytes = await vscode.workspace.fs.readFile(goUri);
    const text = new TextDecoder().decode(contentBytes);

    const frameworks: string[] = [];
    if (text.includes('gin-gonic')) frameworks.push('Gin');
    if (text.includes('gofiber')) frameworks.push('Fiber');
    if (text.includes('labstack/echo')) frameworks.push('Echo');
    if (text.includes('gorm')) frameworks.push('GORM');

    return {
      type: 'go',
      manifestPath: 'go.mod',
      frameworks: frameworks.length > 0 ? frameworks : ['Go Standard'],
      testFrameworks: ['go test'],
      keyDependencies: frameworks,
      rawSummary: `Go project with go.mod (${frameworks.join(', ') || 'standard library'})`
    };
  } catch {}

  // Check pom.xml (Java / Maven)
  try {
    const pomUri = vscode.Uri.joinPath(rootUri, 'pom.xml');
    const contentBytes = await vscode.workspace.fs.readFile(pomUri);
    const text = new TextDecoder().decode(contentBytes);
    return parseJavaManifest('pom.xml', text, 'Maven');
  } catch {}

  // Check build.gradle / build.gradle.kts (Java / Kotlin / Gradle)
  for (const gradleFile of ['build.gradle.kts', 'build.gradle']) {
    try {
      const gradleUri = vscode.Uri.joinPath(rootUri, gradleFile);
      const contentBytes = await vscode.workspace.fs.readFile(gradleUri);
      const text = new TextDecoder().decode(contentBytes);
      return parseJavaManifest(gradleFile, text, 'Gradle');
    } catch {}
  }

  return undefined;
}

function parseJavaManifest(
  manifestPath: string,
  text: string,
  buildTool: 'Maven' | 'Gradle'
): ProjectManifestInfo {
  const lower = text.toLowerCase();
  const frameworks: string[] = [];
  const testFrameworks: string[] = [];
  const keyDependencies: string[] = [];

  if (lower.includes('spring-boot')) frameworks.push('Spring Boot');
  if (lower.includes('spring-webmvc') || lower.includes('spring-boot-starter-web')) frameworks.push('Spring Web MVC');
  if (lower.includes('spring-webflux') || lower.includes('starter-webflux')) frameworks.push('Spring WebFlux');
  if (lower.includes('thymeleaf')) {
    frameworks.push('Thymeleaf');
    keyDependencies.push('thymeleaf');
  }
  if (lower.includes('thymeleaf-layout-dialect')) keyDependencies.push('thymeleaf-layout-dialect');
  if (lower.includes('spring-security') || lower.includes('starter-security')) {
    frameworks.push('Spring Security');
    keyDependencies.push('spring-security');
  }
  if (lower.includes('spring-data-jpa') || lower.includes('hibernate')) {
    frameworks.push('Spring Data JPA');
    keyDependencies.push('spring-data-jpa');
  }
  if (lower.includes('lombok')) keyDependencies.push('lombok');
  if (lower.includes('mapstruct')) keyDependencies.push('mapstruct');
  if (lower.includes('flyway')) keyDependencies.push('flyway');
  if (lower.includes('liquibase')) keyDependencies.push('liquibase');
  if (lower.includes('starter-validation') || lower.includes('jakarta.validation')) keyDependencies.push('bean-validation');
  if (lower.includes('htmx')) keyDependencies.push('htmx');

  if (lower.includes('junit') || lower.includes('spring-boot-starter-test')) testFrameworks.push('JUnit 5');
  if (lower.includes('mockito')) testFrameworks.push('Mockito');
  if (lower.includes('spock')) testFrameworks.push('Spock');
  if (testFrameworks.length === 0) {
    testFrameworks.push(buildTool === 'Maven' ? 'mvn test' : 'gradle test');
  }

  return {
    type: 'java',
    manifestPath,
    frameworks: frameworks.length > 0 ? frameworks : [`Java (${buildTool})`],
    testFrameworks,
    keyDependencies: keyDependencies.length > 0 ? keyDependencies : [buildTool.toLowerCase()],
    rawSummary: `Java (${buildTool}) with ${manifestPath} (${frameworks.join(', ') || 'standard'})`
  };
}

async function extractShallowTree(rootFolder?: vscode.WorkspaceFolder): Promise<string[]> {
  if (!rootFolder) {
    return [];
  }

  try {
    const entries = await vscode.workspace.fs.readDirectory(rootFolder.uri);
    const filtered = entries
      .filter(([name]: [string, vscode.FileType]) => !name.startsWith('.') && name !== 'node_modules' && name !== 'dist' && name !== 'target' && name !== 'vendor')
      .map(([name, type]: [string, vscode.FileType]) => (type === vscode.FileType.Directory ? `${name}/` : name))
      .sort();
    return filtered.slice(0, 25);
  } catch {
    return [];
  }
}

async function extractGitBranch(rootFolder?: vscode.WorkspaceFolder): Promise<string | undefined> {
  if (!rootFolder) {
    return undefined;
  }

  try {
    const headUri = vscode.Uri.joinPath(rootFolder.uri, '.git', 'HEAD');
    const headBytes = await vscode.workspace.fs.readFile(headUri);
    const headText = new TextDecoder().decode(headBytes).trim();
    if (headText.startsWith('ref: refs/heads/')) {
      return headText.replace('ref: refs/heads/', '');
    }
  } catch {
    // Git repository might not exist or .git is hidden
  }
  return undefined;
}
