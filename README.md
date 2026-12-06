# Agent Pre-Flight Auditor (`agent-preflight`)

> **Stop letting autonomous coding agents guess your architecture.**  
> Agent Pre-Flight Auditor is a VS Code / Cursor extension (paired with an interactive web workbench preview) that intercepts vague developer prompts, inspects workspace context, runs a Staff Engineer audit via a local or HTTPS OpenAI-compatible LLM, asks high-leverage clarifying and follow-up questions, and compiles a battle-tested specification ready for **Cursor**, **Claude Code**, **Aider**, and **Windsurf**.

---

## Repository Structure

```text
.
├── vscode-extension/       # Production VS Code / Cursor extension source, manifest, & VSIX packaging
│   ├── src/
│   │   ├── extension.ts        # Commands, InputBox scope toggle, Output Channel, Round 1 & 2 orchestration
│   │   ├── contextExtractor.ts # Workspace/manifest parser (Node, Java/Maven/Gradle, Rust, Python, Go) & secret redaction
│   │   ├── auditor.ts          # OpenAI-compatible LLM client (json_schema, thinking-model & follow-up support)
│   │   ├── quickPickHandler.ts # Native QuickPick walkthrough, instant conditional follow-ups, custom inputs
│   │   ├── specGenerator.ts    # Markdown, .cursorrules, Claude Code XML, and Aider spec compilers
│   │   ├── config.ts           # Application-scoped settings, SecretStorage API keys, strict URL validation
│   │   └── types.ts            # Shared TypeScript interfaces
│   ├── package.json
│   ├── .vscodeignore
│   └── icon.png
└── src/                    # Interactive React/Vite VS Code workbench simulator & ZIP exporter
```

---

## How It Works

1. **Prompt & Scope Control (`Cmd+Alt+P` / `Ctrl+Alt+P` or `Pre-Flight` Status Bar):**
   - Enter your raw task prompt in the VS Code InputBox.
   - By default (`selectionOnly`), the active editor file is **excluded** unless text is highlighted (or you invoke **Audit Selected Code** from the right-click menu). Click the top-right toggle icon in the InputBox to include or exclude the active file on the fly.
2. **Workspace Context Extraction:**
   - Detects your stack, frameworks, dependencies, and test runners from `package.json`, `pom.xml`, `build.gradle` / `build.gradle.kts` (Spring Boot, Thymeleaf, Spring Security, JPA, Flyway, JUnit/Mockito), `Cargo.toml`, `pyproject.toml`, and `go.mod`, plus shallow directory structure and current Git branch.
3. **Staff Engineer Audit & Hybrid Follow-Up Questions:**
   - Queries your local LLM (Ollama, LM Studio / `llama-server`) or HTTPS OpenAI-compatible endpoint using structured output (`json_schema` → `json_object` → plain fallback).
   - Presents up to `maxInitialQuestions` domain-specific multiple-choice questions with `[Default]` recommendations and custom write-in support.
   - **Cascading Follow-Ups:** Built-in choices can trigger zero-latency conditional follow-ups inline, and custom write-in answers (or opt-in Round 2 checks) can trigger a capped Round 2 pass (`maxFollowupQuestions`) that asks only genuinely new questions and refreshes risks and acceptance criteria.
4. **Actionable Spec Output:**
   - Compiles your locked decisions, blast-radius invariants, and task-specific verification criteria into **Markdown**, **`.cursorrules`**, **Claude Code XML**, or **Aider** format, opens it side-by-side, and copies it to your clipboard.
5. **Transparent Diagnostics:**
   - Full request metadata, stack detection summary, completion `finish_reason`, and redacted response previews are logged to the **`Agent Pre-Flight`** Output Channel (`Cmd+Shift+U` / `Ctrl+Shift+U`).

---

## Commands & Keybindings

| Action | macOS | Windows / Linux | Command Palette |
| :--- | :--- | :--- | :--- |
| **Audit Task Prompt** | `Cmd + Alt + P` | `Ctrl + Alt + P` | `Agent Pre-Flight: Audit Task Prompt` |
| **Audit Selected Code** | Editor Context Menu | Editor Context Menu | `Agent Pre-Flight: Audit Selected Code` |
| **Configure LLM Endpoint** | — | — | `Agent Pre-Flight: Configure Local LLM Endpoint` |

---

## Extension Settings

All settings are **application-scoped** (cannot be overridden by untrusted repository `.vscode/settings.json` files):

| Setting | Default | Description |
| :--- | :--- | :--- |
| `agentPreflight.endpoint` | `http://localhost:11434/v1` | OpenAI-compatible base URL (HTTPS required for remote hosts; HTTP allowed only for `localhost`/`127.0.0.1`) |
| `agentPreflight.model` | `qwen2.5-coder:latest` | Model identifier (e.g., `qwen2.5-coder:latest`, `qwen/qwen3.8-27b`, `gpt-4o`) |
| `agentPreflight.temperature` | `0.2` | Sampling temperature (`0`–`1`) |
| `agentPreflight.maxTokens` | `8192` | Maximum completion tokens (`1024`–`32768`; includes reasoning/thinking tokens on models like Qwen3 or DeepSeek-R1) |
| `agentPreflight.reasoningEffort` | `low` | Reasoning budget hint for thinking-capable models: `low`, `medium`, `high`, or `default` (omitted) |
| `agentPreflight.timeoutSeconds` | `120` | Request timeout in seconds (`10`–`600`; increase for large local models on cold start) |
| `agentPreflight.includeActiveFile` | `selectionOnly` | When to attach the active file: `selectionOnly` (only when text is selected), `always`, or `never` |
| `agentPreflight.maxInitialQuestions` | `4` | Maximum clarifying questions in the initial audit pass (`1`–`8`) |
| `agentPreflight.maxFollowupQuestions` | `2` | Maximum follow-up questions across conditional branches and Round 2 (`0`–`6`; `0` disables follow-ups) |
| `agentPreflight.followupMode` | `onCustomInput` | Round 2 trigger mode: `onCustomInput`, `alwaysAsk`, `auto`, or `off` |
| `agentPreflight.outputFormat` | `markdown` | Output format: `markdown`, `cursorrules`, `claude-code`, or `aider` |
| `agentPreflight.autoClipboard` | `true` | Automatically copy the generated spec to the system clipboard |
| `agentPreflight.openSpecSplit` | `true` | Open the generated spec in a side-by-side editor tab |

---

## Packaging & Installing the VS Code Extension

### 1. Build & Install from Terminal
```bash
cd vscode-extension

# Install extension dependencies and bundle into agent-preflight-1.0.0.vsix
npm install
npx @vscode/vsce package

# Install (or update) in VS Code
code --install-extension agent-preflight-1.0.0.vsix --force

# Or install in Cursor
cursor --install-extension agent-preflight-1.0.0.vsix --force
```
After installing or updating, run **`Developer: Reload Window`** in VS Code (`Cmd+Shift+P` / `Ctrl+Shift+P`).

> **macOS note:** If `code` is not in your `PATH`, open VS Code and run **`Shell Command: Install 'code' command in PATH`**.

### 2. Configure Your LLM Backend
- **Ollama (default):**
  ```bash
  ollama pull qwen2.5-coder:latest
  ollama serve
  ```
- **LM Studio / `llama-server` / OpenAI:** Run **`Agent Pre-Flight: Configure Local LLM Endpoint`** from the Command Palette. API keys for remote endpoints are stored exclusively in VS Code's encrypted `SecretStorage`.

### 3. Develop in Extension Development Host (`F5`)
```bash
cd vscode-extension
npm install
npm run compile
code .
# Press F5 in VS Code to launch an Extension Development Host
```

---

## Running the Interactive Web Workbench

The root directory also includes a React/Vite workbench preview for exploring the workflow and downloading the extension source bundle:

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

---

## Security & Privacy Model

- **Offline-First by Default:** Targets `http://localhost:11434/v1` with zero telemetry.
- **Workspace Trust & Scoped Config:** Auditing is disabled in untrusted workspaces (`capabilities.untrustedWorkspaces: "limited"`), and all settings use `"scope": "application"` so cloned repos cannot redirect your LLM endpoint.
- **Encrypted Credentials & Strict Transport:** API keys are stored via `vscode.SecretStorage` (never `settings.json`). Non-loopback endpoints require HTTPS, URL-embedded credentials are rejected, and HTTP redirects are blocked (`redirect: 'error'`).
- **Sensitive File Exclusion & Secret Redaction:** Skips `.env*`, private keys/certs (`.pem`, `.key`, `.p8`, `.p12`, `.jks`, `.gpg`, SSH keys), `.tfvars`, `kubeconfig`, `application-{prod,staging,secret,local}.{properties,yml}`, and credential files. Extracted snippets, logs, and error messages are scrubbed for private keys, provider tokens, Bearer headers, URI credentials, and quoted/unquoted secret assignments.
- **Prompt-Injection & Output Escaping:** Workspace context is wrapped in `<UNTRUSTED_WORKSPACE_DATA>` with boundary-tag escaping and dynamic backtick fences (`makeSafeFence`). Generated outputs apply YAML/XML escaping, block dangerous Markdown URI schemes (`command:`, `javascript:`, `data:`), and neutralize leading `/` slash commands in Aider output.

---

## License

MIT — see [`vscode-extension/LICENSE`](vscode-extension/LICENSE).
