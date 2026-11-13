# ✈️ Agent Pre-Flight Auditor (`agent-preflight`)

> **Stop letting autonomous coding agents guess your architecture.**  
> Intercepts vague developer prompts, inspects active workspace context, audits implicit assumptions using a local LLM (e.g. Qwen 2.5 Coder via Ollama), asks 2–4 high-leverage multiple-choice questions, and generates an airtight Markdown spec for **Cursor**, **Claude Code**, **Aider**, and **Windsurf**.

---

## 💡 The Problem: The "Curse of Knowledge"

Experienced engineers know their system so well that they omit crucial architectural details when prompting AI coding agents:
- *"Add rate limiting to billing endpoint"*
  - *Did you want Redis or in-memory?*
  - *Should unauthenticated requests fail open or closed?*
  - *Are Stripe webhook callbacks affected?*
  - *What HTTP status and retry header format?*

The coding agent makes arbitrary assumptions, hallucinating an in-memory map or breaking third-party webhook integrations, forcing you into expensive manual cleanup.

---

## 🚀 How It Works

```
[ Developer Prompt ] ("Add rate limiting to billing endpoint")
         │
         ▼
[ Workspace Context Extractor ]
  ├── Active file: src/api/billing.ts (TypeScript)
  ├── Cursor position & selected code
  ├── Manifest: package.json (Express, Prisma, Vitest)
  └── Workspace directory structure
         │
         ▼
[ Staff Engineer LLM Interrogation Engine ]
  (Local Qwen 27B / Ollama @ http://localhost:11434/v1)
  ├── Detects implicit blind spots
  ├── Identifies blast radius & backward compatibility risks
  └── Formulates 2–4 high-leverage multiple-choice questions
         │
         ▼
[ Native VS Code QuickPick Questionnaire ]
  ├── 1. Backend: Redis / Upstash (Distributed) [Default]
  ├── 2. Policy: Fail-open with telemetry [Default]
  └── 3. Scope: Apply only to /v1/billing/* [Default]
         │
         ▼
[ Battle-Tested Spec Generated & Copied to Clipboard ]
  -> Paste directly into Cursor Composer or Claude Code!
```

---

## ⌨️ Invocation & Keybindings

| Action | macOS Shortcut | Windows/Linux Shortcut | Command Palette |
| :--- | :--- | :--- | :--- |
| **Audit Task Prompt** | `Cmd + Alt + P` | `Ctrl + Alt + P` | `Agent Pre-Flight: Audit Task Prompt` |
| **Audit Selection** | Context Menu | Context Menu | `Agent Pre-Flight: Audit Selected Code` |
| **Configure LLM** | — | — | `Agent Pre-Flight: Configure Local LLM Endpoint` |

---

## ⚙️ Extension Settings

| Setting | Default | Description |
| :--- | :--- | :--- |
| `agentPreflight.endpoint` | `http://localhost:11434/v1` | Application-scoped OpenAI-compatible endpoint (HTTPS required for non-localhost) |
| `agentPreflight.model` | `qwen2.5-coder:latest` | Local LLM model identifier |
| `agentPreflight.temperature` | `0.2` | Sampling temperature for strict engineering analysis |
| `agentPreflight.timeoutSeconds` | `120` | Request timeout in seconds (increase for large local models on cold start) |
| `agentPreflight.outputFormat` | `markdown` | Spec style: `markdown`, `cursorrules`, `claude-code`, or `aider` |
| `agentPreflight.autoClipboard` | `true` | Automatically copy completed spec to clipboard |
| `agentPreflight.openSpecSplit` | `true` | Open generated spec side-by-side in editor |

> **API Key Storage:** Remote API keys are never stored in plaintext `settings.json`. Use **`Agent Pre-Flight: Configure Local LLM Endpoint`** to store API keys in VS Code's encrypted `SecretStorage`.

---

## 📦 Installation & Setup (Terminal)

### 1. Package & Install from the Terminal *(Recommended)*
```bash
cd vscode-extension

# Install dependencies and bundle into agent-preflight-1.0.0.vsix
npm install
npx @vscode/vsce package

# Install into VS Code
code --install-extension agent-preflight-1.0.0.vsix

# Or install into Cursor
cursor --install-extension agent-preflight-1.0.0.vsix

# Verify installation
code --list-extensions | grep agent-preflight
```

> **macOS tip:** If `code` is not in your `PATH`, open VS Code, press `Cmd+Shift+P`, and run **`Shell Command: Install 'code' command in PATH`**.

### 2. Start Your Local LLM (Ollama Default)
By default, the extension queries `http://localhost:11434/v1` with `qwen2.5-coder:latest` (no API key required):
```bash
ollama pull qwen2.5-coder:latest
ollama serve
```
To use LM Studio, OpenAI, or another HTTPS OpenAI-compatible endpoint, run **`Agent Pre-Flight: Configure Local LLM Endpoint`** from the Command Palette (`Cmd+Shift+P` / `Ctrl+Shift+P`).

### 3. Run in Extension Development Host (`F5`)
```bash
cd vscode-extension
npm install
npm run compile
code .
# Press F5 in VS Code to launch a sandboxed Extension Development Host window
```

---

## 🔒 100% Offline & Private
By default, this extension queries your local Ollama or llama-server instance. Zero prompt data or source code leaves your machine.
