import JSZip from 'jszip';

import pkgJsonRaw from '../../vscode-extension/package.json?raw';
import extensionTsRaw from '../../vscode-extension/src/extension.ts?raw';
import contextExtractorTsRaw from '../../vscode-extension/src/contextExtractor.ts?raw';
import auditorTsRaw from '../../vscode-extension/src/auditor.ts?raw';
import quickPickHandlerTsRaw from '../../vscode-extension/src/quickPickHandler.ts?raw';
import specGeneratorTsRaw from '../../vscode-extension/src/specGenerator.ts?raw';
import typesTsRaw from '../../vscode-extension/src/types.ts?raw';
import configTsRaw from '../../vscode-extension/src/config.ts?raw';
import tsconfigJsonRaw from '../../vscode-extension/tsconfig.json?raw';
import readmeMdRaw from '../../vscode-extension/README.md?raw';
import licenseRaw from '../../vscode-extension/LICENSE?raw';
import vscodeignoreRaw from '../../vscode-extension/.vscodeignore?raw';
import iconPngUrl from '../../vscode-extension/icon.png';

export interface ExtensionFileEntry {
  path: string;
  content: string;
  language: string;
  description: string;
}

export const EXTENSION_SOURCE_FILES: ExtensionFileEntry[] = [
  {
    path: 'package.json',
    language: 'json',
    description: 'Extension manifest, application-scoped settings, untrustedWorkspaces policy, commands, and keybindings',
    content: pkgJsonRaw,
  },
  {
    path: 'src/extension.ts',
    language: 'typescript',
    description: 'Extension entry point: enforces Workspace Trust, SecretStorage, AbortController cancellation, and command orchestration',
    content: extensionTsRaw,
  },
  {
    path: 'src/contextExtractor.ts',
    language: 'typescript',
    description: 'Workspace inspector: sensitive file filtering, secret redaction, active document, manifest parser, and directory summary',
    content: contextExtractorTsRaw,
  },
  {
    path: 'src/auditor.ts',
    language: 'typescript',
    description: 'LLM interrogation client with URL validation, prompt-injection boundaries, timeouts, and strict JSON schema validation',
    content: auditorTsRaw,
  },
  {
    path: 'src/quickPickHandler.ts',
    language: 'typescript',
    description: 'Presents questions via VS Code QuickPick with [Default] tags, custom write-ins, and one-click all defaults option',
    content: quickPickHandlerTsRaw,
  },
  {
    path: 'src/specGenerator.ts',
    language: 'typescript',
    description: 'Generates Markdown, .cursorrules, Claude Code, and Aider specs with YAML/XML escaping and safe Markdown fences',
    content: specGeneratorTsRaw,
  },
  {
    path: 'src/types.ts',
    language: 'typescript',
    description: 'TypeScript interfaces and data contracts',
    content: typesTsRaw,
  },
  {
    path: 'src/config.ts',
    language: 'typescript',
    description: 'Configuration accessor using encrypted VS Code SecretStorage and strict HTTP(S) endpoint URL validation',
    content: configTsRaw,
  },
  {
    path: 'tsconfig.json',
    language: 'json',
    description: 'TypeScript configuration for compiling the extension with esbuild/tsc',
    content: tsconfigJsonRaw,
  },
  {
    path: 'README.md',
    language: 'markdown',
    description: 'Extension documentation, keybindings, security model, and installation guide',
    content: readmeMdRaw,
  },
  {
    path: 'LICENSE',
    language: 'plaintext',
    description: 'MIT License for the VS Code extension',
    content: licenseRaw,
  },
  {
    path: '.vscodeignore',
    language: 'plaintext',
    description: 'Excludes node_modules, unbundled TypeScript sources, and dev files from .vsix packages',
    content: vscodeignoreRaw,
  },
];

export async function downloadExtensionZip(): Promise<void> {
  const zip = new JSZip();

  EXTENSION_SOURCE_FILES.forEach((file) => {
    zip.file(file.path, file.content);
  });

  try {
    const iconResp = await fetch(iconPngUrl);
    if (iconResp.ok) {
      zip.file('icon.png', await iconResp.arrayBuffer());
    }
  } catch {
    // Non-fatal if icon asset fetch fails
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'agent-preflight-vscode-extension.zip';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
