import * as vscode from 'vscode';
import * as path from 'path';
import { extractWorkspaceContext, redactSecrets } from './contextExtractor';
import { interrogatePrompt, runFollowupAudit } from './auditor';
import { promptClarifyingQuestions } from './quickPickHandler';
import { generateSpec } from './specGenerator';
import { AuditResult, UserClarifications } from './types';
import {
  getExtensionConfig,
  validateEndpointUrl,
  API_KEY_SECRET_STORAGE_KEY
} from './config';

let statusBarItem: vscode.StatusBarItem;
let outputChannel: vscode.OutputChannel;

function logMessage(message: string) {
  if (!outputChannel) return;
  const timestamp = new Date().toISOString();
  outputChannel.appendLine(`[${timestamp}] ${message}`);
}

export function activate(context: vscode.ExtensionContext) {
  // 0. Output Channel for diagnostics & transparency
  outputChannel = vscode.window.createOutputChannel('Agent Pre-Flight');
  context.subscriptions.push(outputChannel);

  // 1. Status Bar Item
  statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
  statusBarItem.command = 'agent-preflight.audit';
  statusBarItem.text = '$(rocket) Pre-Flight';
  statusBarItem.tooltip = 'Agent Pre-Flight Auditor: Audit task prompt before agent delegation (Cmd+Alt+P)';
  statusBarItem.show();
  context.subscriptions.push(statusBarItem);

  // 2. Command: agent-preflight.audit
  const auditCommand = vscode.commands.registerCommand('agent-preflight.audit', async () => {
    await runPreflightAudit(context.secrets);
  });
  context.subscriptions.push(auditCommand);

  // 3. Command: agent-preflight.quickAudit (from selection)
  const quickAuditCommand = vscode.commands.registerCommand('agent-preflight.quickAudit', async () => {
    const editor = vscode.window.activeTextEditor;
    let initialPrompt = '';
    if (editor && !editor.selection.isEmpty) {
      const fileName = path.basename(editor.document.fileName);
      initialPrompt = `Refactor selected code in ${fileName}: `;
    }
    await runPreflightAudit(context.secrets, initialPrompt, true);
  });
  context.subscriptions.push(quickAuditCommand);

  // 4. Command: agent-preflight.configure
  const configureCommand = vscode.commands.registerCommand('agent-preflight.configure', async () => {
    await configureEndpoint(context.secrets);
  });
  context.subscriptions.push(configureCommand);
}

interface PromptInputOutcome {
  prompt: string;
  includeActiveFile: boolean;
}

async function showPromptInputWithContextToggle(
  initialValue: string,
  activeFilePolicy: 'selectionOnly' | 'always' | 'never',
  forceIncludeActiveFile: boolean
): Promise<PromptInputOutcome | undefined> {
  const editor = vscode.window.activeTextEditor;
  const hasEditor = Boolean(editor);
  const hasSelection = Boolean(editor && !editor.selection.isEmpty);
  const fileName = editor ? path.basename(editor.document.fileName) : '';

  let includeActiveFile = false;
  if (hasEditor) {
    if (forceIncludeActiveFile || activeFilePolicy === 'always') {
      includeActiveFile = true;
    } else if (activeFilePolicy === 'selectionOnly') {
      includeActiveFile = hasSelection;
    } else {
      includeActiveFile = false;
    }
  }

  return new Promise<PromptInputOutcome | undefined>((resolve) => {
    const inputBox = vscode.window.createInputBox();
    inputBox.title = 'Agent Pre-Flight Auditor';
    inputBox.placeholder = "Describe the feature or bugfix (e.g., 'Create a base Thymeleaf layout template')...";
    inputBox.value = initialValue;
    inputBox.ignoreFocusOut = true;

    const refreshScopeUi = () => {
      if (!hasEditor) {
        inputBox.prompt = 'Describe the feature or bugfix before sending to your coding agent (workspace context)';
        inputBox.buttons = [];
        return;
      }

      if (includeActiveFile) {
        const modeNote = hasSelection ? 'selected code' : 'cursor context';
        inputBox.prompt = `Scope: Including "${fileName}" (${modeNote}) — click top-right icon to exclude`;
        inputBox.buttons = [
          {
            iconPath: new vscode.ThemeIcon('file-code'),
            tooltip: `Including active file (${fileName}). Click to switch to workspace-only.`
          }
        ];
      } else {
        inputBox.prompt = `Scope: Workspace-wide only (excluding "${fileName}") — click top-right icon to include`;
        inputBox.buttons = [
          {
            iconPath: new vscode.ThemeIcon('root-folder'),
            tooltip: `Workspace-only mode (${fileName} excluded). Click to include active file.`
          }
        ];
      }
    };

    refreshScopeUi();

    let settled = false;
    const finish = (outcome: PromptInputOutcome | undefined) => {
      if (settled) return;
      settled = true;
      disposables.forEach((d) => d.dispose());
      inputBox.dispose();
      resolve(outcome);
    };

    const disposables: vscode.Disposable[] = [
      inputBox.onDidTriggerButton(() => {
        includeActiveFile = !includeActiveFile;
        refreshScopeUi();
      }),
      inputBox.onDidChangeValue((val) => {
        if (inputBox.validationMessage && val.trim().length >= 3) {
          inputBox.validationMessage = undefined;
        }
      }),
      inputBox.onDidAccept(() => {
        const trimmed = inputBox.value.trim();
        if (trimmed.length < 3) {
          inputBox.validationMessage = 'Please enter a task description with at least 3 characters.';
          return;
        }
        finish({ prompt: trimmed, includeActiveFile });
      }),
      inputBox.onDidHide(() => {
        finish(undefined);
      })
    ];

    inputBox.show();
  });
}

/**
 * Main execution flow for Pre-Flight Audit.
 */
async function runPreflightAudit(
  secrets: vscode.SecretStorage,
  initialValue?: string,
  forceIncludeActiveFile = false
) {
  // Guard: Workspace Trust
  if (!vscode.workspace.isTrusted) {
    const trustAction = await vscode.window.showWarningMessage(
      'Agent Pre-Flight Auditor is disabled in untrusted workspaces to protect your files and credentials.',
      'Manage Workspace Trust'
    );
    if (trustAction === 'Manage Workspace Trust') {
      await vscode.commands.executeCommand('workbench.action.manageTrust');
    }
    return;
  }

  let config;
  try {
    config = await getExtensionConfig(secrets);
  } catch (cfgErr: any) {
    const action = await vscode.window.showErrorMessage(
      `Invalid Pre-Flight configuration: ${sanitizeErrorMessage(cfgErr)}`,
      'Configure Endpoint'
    );
    if (action === 'Configure Endpoint') {
      await configureEndpoint(secrets);
    }
    return;
  }

  const endpointCheck = validateEndpointUrl(config.endpoint);
  if (!endpointCheck.valid || !endpointCheck.hostname) {
    const action = await vscode.window.showErrorMessage(
      endpointCheck.error || 'Invalid LLM endpoint URL.',
      'Configure Endpoint'
    );
    if (action === 'Configure Endpoint') {
      await configureEndpoint(secrets);
    }
    return;
  }

  // Step A: Prompt InputBox with active-file context toggle
  const promptOutcome = await showPromptInputWithContextToggle(
    initialValue || '',
    config.includeActiveFile,
    forceIncludeActiveFile
  );

  if (!promptOutcome) {
    return; // Cancelled
  }

  const { prompt, includeActiveFile } = promptOutcome;

  // Step B & C: Context Extraction & LLM Interrogation with Progress UI & AbortController
  try {
    const auditResult = await vscode.window.withProgress(
      {
        location: vscode.ProgressLocation.Notification,
        title: 'Agent Pre-Flight Auditor',
        cancellable: true
      },
      async (progress: vscode.Progress<{ message?: string; increment?: number }>, token: vscode.CancellationToken) => {
        const abortController = new AbortController();
        const cancelListener = token.onCancellationRequested(() => {
          abortController.abort();
        });

        try {
          progress.report({
            message: includeActiveFile
              ? 'Inspecting workspace & active file context...'
              : 'Inspecting workspace context (active file excluded)...'
          });
          const workspaceContext = await extractWorkspaceContext({ includeActiveFile });

          if (token.isCancellationRequested) {
            throw new Error('Pre-Flight audit was cancelled by user.');
          }

          if (workspaceContext.activeDoc?.sensitiveFileSkipped) {
            vscode.window.showInformationMessage(
              'Sensitive file detected: code contents were excluded from LLM context for security.'
            );
          }

          progress.report({
            message: `Querying Staff Engineer auditor (${config.model} @ ${endpointCheck.hostname}, timeout ${config.timeoutSeconds}s)...`
          });

          logMessage(`--- Starting Pre-Flight Audit ---`);
          logMessage(
            `Endpoint: ${config.endpoint} | Model: ${config.model} | MaxTokens: ${config.maxTokens} | ReasoningEffort: ${config.reasoningEffort} | Timeout: ${config.timeoutSeconds}s | IncludeActiveFile: ${includeActiveFile} | MaxInitialQ: ${config.maxInitialQuestions} | MaxFollowupQ: ${config.maxFollowupQuestions} | FollowupMode: ${config.followupMode}`
          );
          logMessage(
            `Context: root=${workspaceContext.rootName}, manifest=${
              workspaceContext.manifest?.rawSummary || 'none detected'
            }, activeDoc=${workspaceContext.activeDoc?.relativePath || 'excluded/none'} (${
              workspaceContext.activeDoc?.selectedCode?.length || 0
            } chars)`
          );

          const result = await interrogatePrompt(
            prompt.trim(),
            workspaceContext,
            config,
            abortController.signal,
            (msg) => logMessage(msg)
          );
          return { workspaceContext, result };
        } finally {
          cancelListener.dispose();
        }
      }
    );

    const { workspaceContext, result } = auditResult;

    let finalAuditResult: AuditResult = result;
    let clarifications: UserClarifications | undefined;

    if (result.usedFallback) {
      logMessage(`AUDIT PARSE WARNING: ${result.fallbackReason || 'Unknown parse failure'}`);
      if (result.rawResponsePreview) {
        logMessage(`Unparsed response preview:\n${result.rawResponsePreview}`);
      }

      const fallbackChoice = await vscode.window.showWarningMessage(
        `Model "${config.model}" did not return structured clarifying questions (${result.fallbackReason || 'invalid JSON output'}). Check the 'Agent Pre-Flight' Output log to inspect the raw response.`,
        'Show Output Log',
        'Open Extension Settings',
        'Generate Spec Anyway'
      );

      if (fallbackChoice === 'Show Output Log') {
        outputChannel?.show(true);
        return;
      }
      if (fallbackChoice === 'Open Extension Settings') {
        await vscode.commands.executeCommand('workbench.action.openSettings', 'agentPreflight');
        return;
      }
      if (fallbackChoice !== 'Generate Spec Anyway') {
        return;
      }
      clarifications = {};
    } else if (result.questions.length === 0) {
      logMessage('Audit returned 0 clarifying questions (no ambiguities detected). Skipping QuickPick.');
      vscode.window.showInformationMessage(
        'Pre-Flight Audit: No architectural ambiguities detected. Generating spec from workspace context...'
      );
      clarifications = {};
    } else {
      logMessage(`Audit generated ${result.questions.length} initial question(s). Opening QuickPick...`);
      // Step D1: Native QuickPick Questionnaire (with instant conditional follow-ups)
      const round1Outcome = await promptClarifyingQuestions(result.questions, {
        maxFollowups: config.maxFollowupQuestions
      });

      if (!round1Outcome) {
        vscode.window.showInformationMessage('Pre-Flight audit cancelled.');
        return;
      }

      clarifications = { ...round1Outcome.clarifications };
      const remainingFollowupBudget = Math.max(
        0,
        config.maxFollowupQuestions - round1Outcome.conditionalFollowupsAsked
      );

      // Step D2: Optional Round 2 Follow-Up Audit Pass
      let shouldRunFollowupPass = false;
      if (remainingFollowupBudget > 0 && config.followupMode !== 'off') {
        if (config.followupMode === 'auto') {
          shouldRunFollowupPass = true;
        } else if (
          config.followupMode === 'alwaysAsk' ||
          (config.followupMode === 'onCustomInput' && round1Outcome.usedCustomInput)
        ) {
          const gateReason = round1Outcome.usedCustomInput
            ? 'You entered custom requirements — check if they open follow-up questions?'
            : 'Check if your architectural selections open follow-up questions?';

          const followupGate = await vscode.window.showQuickPick(
            [
              {
                label: '$(check) Compile Spec Now',
                description: 'Generate final spec immediately using current answers',
                action: 'compile' as const
              },
              {
                label: `$(sparkle) Check for Follow-Up Questions (up to ${remainingFollowupBudget})`,
                description: 'Run Round 2 audit with your locked choices & refresh risks/criteria',
                action: 'followup' as const
              }
            ],
            {
              title: 'Pre-Flight Auditor: Follow-Up Check',
              placeHolder: gateReason,
              ignoreFocusOut: true
            }
          );

          if (!followupGate) {
            vscode.window.showInformationMessage('Pre-Flight audit cancelled.');
            return;
          }

          shouldRunFollowupPass = followupGate.action === 'followup';
        }
      }

      if (shouldRunFollowupPass) {
        logMessage(`--- Starting Round 2 Follow-Up Audit (budget=${remainingFollowupBudget}) ---`);
        const followupResult = await vscode.window.withProgress(
          {
            location: vscode.ProgressLocation.Notification,
            title: 'Agent Pre-Flight Auditor',
            cancellable: true
          },
          async (progress, token) => {
            const abortController = new AbortController();
            const cancelListener = token.onCancellationRequested(() => {
              abortController.abort();
            });
            try {
              progress.report({
                message: `Evaluating Round 1 choices for follow-up questions (${config.model})...`
              });
              return await runFollowupAudit(
                prompt.trim(),
                workspaceContext,
                clarifications!,
                remainingFollowupBudget,
                config,
                abortController.signal,
                (msg) => logMessage(msg)
              );
            } finally {
              cancelListener.dispose();
            }
          }
        );

        if (!followupResult.usedFallback) {
          finalAuditResult = {
            ...finalAuditResult,
            detected_assumptions:
              followupResult.detected_assumptions.length > 0
                ? followupResult.detected_assumptions
                : finalAuditResult.detected_assumptions,
            blast_radius_risks:
              followupResult.blast_radius_risks.length > 0
                ? followupResult.blast_radius_risks
                : finalAuditResult.blast_radius_risks,
            architectural_notes:
              followupResult.architectural_notes && followupResult.architectural_notes.length > 0
                ? followupResult.architectural_notes
                : finalAuditResult.architectural_notes,
            verification_criteria:
              followupResult.verification_criteria && followupResult.verification_criteria.length > 0
                ? followupResult.verification_criteria
                : finalAuditResult.verification_criteria
          };

          if (followupResult.questions.length > 0) {
            logMessage(`Round 2 generated ${followupResult.questions.length} follow-up question(s).`);
            const round2Outcome = await promptClarifyingQuestions(followupResult.questions, {
              maxFollowups: 0,
              roundLabel: 'Follow-Up'
            });

            if (!round2Outcome) {
              vscode.window.showInformationMessage('Pre-Flight audit cancelled.');
              return;
            }

            clarifications = {
              ...clarifications,
              ...round2Outcome.clarifications
            };
          } else {
            logMessage('Round 2 confirmed no additional follow-up questions needed.');
          }
        } else {
          logMessage(`Round 2 follow-up parse skipped (${followupResult.fallbackReason || 'invalid response'}); keeping Round 1 audit.`);
        }
      }
    }

    if (!clarifications) {
      vscode.window.showInformationMessage('Pre-Flight audit cancelled.');
      return;
    }

    // Step E: Compile Battle-Tested Spec
    const compiledSpec = generateSpec(prompt.trim(), workspaceContext, finalAuditResult, clarifications, config);

    // Step F: Actionable Output
    if (config.autoClipboard) {
      await vscode.env.clipboard.writeText(compiledSpec);
    }

    // Open in editor split
    if (config.openSpecSplit) {
      const document = await vscode.workspace.openTextDocument({
        content: compiledSpec,
        language: 'markdown'
      });
      await vscode.window.showTextDocument(document, {
        viewColumn: vscode.ViewColumn.Beside,
        preview: false
      });
    }

    // User Notification Toast
    const resolvedCount = Object.keys(clarifications).length;
    const clipboardNote = config.autoClipboard ? ' Copied to clipboard!' : '';
    const action = await vscode.window.showInformationMessage(
      `Pre-Flight Spec generated (${resolvedCount} decision${resolvedCount === 1 ? '' : 's'} locked).${clipboardNote}`,
      'Open Markdown Preview',
      'Copy to Clipboard'
    );

    if (action === 'Open Markdown Preview') {
      await vscode.commands.executeCommand('markdown.showPreviewToSide');
    } else if (action === 'Copy to Clipboard') {
      await vscode.env.clipboard.writeText(compiledSpec);
      vscode.window.showInformationMessage('Copied spec to clipboard.');
    }
  } catch (error: any) {
    const errMsg = sanitizeErrorMessage(error);
    logMessage(`ERROR: ${errMsg}`);
    const action = await vscode.window.showErrorMessage(
      `Pre-Flight Auditor failed: ${errMsg}`,
      'Check Endpoint Settings',
      'Open Extension Settings',
      'Show Output Log'
    );

    if (action === 'Check Endpoint Settings') {
      await configureEndpoint(secrets);
    } else if (action === 'Open Extension Settings') {
      await vscode.commands.executeCommand('workbench.action.openSettings', 'agentPreflight');
    } else if (action === 'Show Output Log') {
      outputChannel?.show(true);
    }
  }
}

/**
 * Interactive helper to securely update the LLM endpoint, model, and SecretStorage API key.
 */
async function configureEndpoint(secrets: vscode.SecretStorage) {
  const wsConfig = vscode.workspace.getConfiguration('agentPreflight');
  const currentEndpoint = wsConfig.get<string>('endpoint', 'http://localhost:11434/v1');
  const currentModel = wsConfig.get<string>('model', 'qwen2.5-coder:latest');

  const endpointChoice = await vscode.window.showQuickPick([
    {
      label: '$(server) Ollama Local (Default)',
      description: 'http://localhost:11434/v1',
      detail: 'Recommended for local offline Qwen2.5-Coder / Llama 3',
      endpoint: 'http://localhost:11434/v1',
      model: 'qwen2.5-coder:latest',
      needsApiKey: false
    },
    {
      label: '$(vm) LM Studio / llama-server',
      description: 'http://localhost:1234/v1',
      detail: 'Local GGUF models running in LM Studio',
      endpoint: 'http://localhost:1234/v1',
      model: 'qwen2.5-coder-7b-instruct',
      needsApiKey: false
    },
    {
      label: '$(cloud) OpenAI (HTTPS)',
      description: 'https://api.openai.com/v1',
      detail: 'API key stored in encrypted VS Code SecretStorage',
      endpoint: 'https://api.openai.com/v1',
      model: 'gpt-4o',
      needsApiKey: true
    },
    {
      label: '$(edit) Custom Endpoint URL...',
      description: currentEndpoint,
      endpoint: '__CUSTOM__',
      model: currentModel,
      needsApiKey: true
    }
  ], {
    title: 'Configure Agent Pre-Flight LLM Endpoint',
    placeHolder: 'Select your local or remote LLM service'
  });

  if (!endpointChoice) return;

  let selectedEndpoint = endpointChoice.endpoint;
  let selectedModel = endpointChoice.model;

  if (selectedEndpoint === '__CUSTOM__') {
    const customUrl = await vscode.window.showInputBox({
      title: 'Enter Endpoint Base URL',
      value: currentEndpoint,
      prompt: 'HTTPS required for remote hosts; HTTP allowed only for localhost/127.0.0.1',
      validateInput: (val: string) => {
        const res = validateEndpointUrl(val);
        return res.valid ? null : (res.error || 'Invalid URL');
      }
    });
    if (!customUrl) return;
    selectedEndpoint = validateEndpointUrl(customUrl).normalized || customUrl.trim();

    const customModel = await vscode.window.showInputBox({
      title: 'Enter Model Identifier',
      value: currentModel,
      prompt: 'e.g. qwen2.5-coder:latest, mistral-nemo, gpt-4o'
    });
    if (!customModel) return;
    selectedModel = customModel.trim();
  }

  if (endpointChoice.needsApiKey) {
    const apiKeyInput = await vscode.window.showInputBox({
      title: 'Enter API Key (Stored Encrypted)',
      password: true,
      ignoreFocusOut: true,
      prompt: 'Leave blank to keep existing key or use local default without authentication'
    });
    if (apiKeyInput && apiKeyInput.trim()) {
      await secrets.store(API_KEY_SECRET_STORAGE_KEY, apiKeyInput.trim());
    }
  } else {
    await secrets.delete(API_KEY_SECRET_STORAGE_KEY);
  }

  await wsConfig.update('endpoint', selectedEndpoint, vscode.ConfigurationTarget.Global);
  await wsConfig.update('model', selectedModel, vscode.ConfigurationTarget.Global);

  vscode.window.showInformationMessage(
    `Pre-Flight Auditor updated: Endpoint is "${selectedEndpoint}" using model "${selectedModel}".`
  );
}

function sanitizeErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  return redactSecrets(raw)
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [REDACTED]')
    .replace(/(https?:\/\/)[^@\s/]+@/gi, '$1[REDACTED]@')
    .slice(0, 300);
}

export function deactivate() {
  if (statusBarItem) {
    statusBarItem.dispose();
  }
  if (outputChannel) {
    outputChannel.dispose();
  }
}
