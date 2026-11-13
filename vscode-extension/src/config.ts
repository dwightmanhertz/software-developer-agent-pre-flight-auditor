import * as vscode from 'vscode';
import { ExtensionConfig } from './types';

export const API_KEY_SECRET_STORAGE_KEY = 'agentPreflight.apiKey';

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

export interface EndpointValidationResult {
  valid: boolean;
  normalized?: string;
  hostname?: string;
  isLoopback?: boolean;
  error?: string;
}

/**
 * Validates that the configured LLM endpoint uses a safe HTTP(S) URL.
 * Plain HTTP is permitted exclusively for loopback addresses so credentials
 * and source code are never transmitted in cleartext over the network.
 */
export function validateEndpointUrl(rawUrl: string): EndpointValidationResult {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, error: 'Endpoint URL cannot be empty.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: 'Endpoint must be a valid URL (e.g. http://localhost:11434/v1 or https://api.openai.com/v1).' };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, error: 'Endpoint URL must not embed credentials in the URL.' };
  }

  const isLoopback = LOOPBACK_HOSTS.has(parsed.hostname.toLowerCase());

  if (parsed.protocol === 'https:') {
    return {
      valid: true,
      normalized: trimmed.replace(/\/+$/, ''),
      hostname: parsed.hostname,
      isLoopback,
    };
  }

  if (parsed.protocol === 'http:' && isLoopback) {
    return {
      valid: true,
      normalized: trimmed.replace(/\/+$/, ''),
      hostname: parsed.hostname,
      isLoopback: true,
    };
  }

  if (parsed.protocol === 'http:') {
    return {
      valid: false,
      error: 'Non-localhost endpoints must use HTTPS to protect source code and API keys in transit.',
    };
  }

  return {
    valid: false,
    error: `Unsupported URL protocol "${parsed.protocol}". Use HTTPS or localhost HTTP.`,
  };
}

/**
 * Retrieves the current configuration for Agent Pre-Flight Auditor,
 * reading any API key strictly from VS Code's encrypted SecretStorage.
 */
export async function getExtensionConfig(secrets: vscode.SecretStorage): Promise<ExtensionConfig> {
  const cfg = vscode.workspace.getConfiguration('agentPreflight');

  const rawEndpoint = cfg.get<string>('endpoint', 'http://localhost:11434/v1');
  const validation = validateEndpointUrl(rawEndpoint);
  if (!validation.valid || !validation.normalized) {
    throw new Error(validation.error || 'Invalid agentPreflight.endpoint configuration.');
  }

  const storedKey = await secrets.get(API_KEY_SECRET_STORAGE_KEY);
  const rawTemp = cfg.get<number>('temperature', 0.2);
  const clampedTemp = Number.isFinite(rawTemp) ? Math.min(1, Math.max(0, rawTemp)) : 0.2;
  const rawMaxTokens = cfg.get<number>('maxTokens', 8192);
  const clampedMaxTokens = Number.isFinite(rawMaxTokens) ? Math.min(32768, Math.max(1024, Math.round(rawMaxTokens))) : 8192;
  const rawReasoning = cfg.get<string>('reasoningEffort', 'low');
  const reasoningEffort: ExtensionConfig['reasoningEffort'] =
    rawReasoning === 'low' || rawReasoning === 'medium' || rawReasoning === 'high' || rawReasoning === 'default'
      ? rawReasoning
      : 'low';
  const rawTimeout = cfg.get<number>('timeoutSeconds', 120);
  const clampedTimeout = Number.isFinite(rawTimeout) ? Math.min(600, Math.max(10, rawTimeout)) : 120;

  const rawIncludeActive = cfg.get<string>('includeActiveFile', 'selectionOnly');
  const includeActiveFile: ExtensionConfig['includeActiveFile'] =
    rawIncludeActive === 'selectionOnly' || rawIncludeActive === 'always' || rawIncludeActive === 'never'
      ? rawIncludeActive
      : 'selectionOnly';

  const rawMaxInitial = cfg.get<number>('maxInitialQuestions', 4);
  const maxInitialQuestions = Number.isFinite(rawMaxInitial) ? Math.min(8, Math.max(1, Math.round(rawMaxInitial))) : 4;

  const rawMaxFollowup = cfg.get<number>('maxFollowupQuestions', 2);
  const maxFollowupQuestions = Number.isFinite(rawMaxFollowup) ? Math.min(6, Math.max(0, Math.round(rawMaxFollowup))) : 2;

  const rawFollowupMode = cfg.get<string>('followupMode', 'onCustomInput');
  const followupMode: ExtensionConfig['followupMode'] =
    rawFollowupMode === 'onCustomInput' ||
    rawFollowupMode === 'alwaysAsk' ||
    rawFollowupMode === 'auto' ||
    rawFollowupMode === 'off'
      ? rawFollowupMode
      : 'onCustomInput';

  return {
    endpoint: validation.normalized,
    apiKey: storedKey || (validation.isLoopback ? 'ollama' : ''),
    model: cfg.get<string>('model', 'qwen2.5-coder:latest'),
    temperature: clampedTemp,
    maxTokens: clampedMaxTokens,
    reasoningEffort,
    timeoutSeconds: clampedTimeout,
    outputFormat: cfg.get<'markdown' | 'cursorrules' | 'claude-code' | 'aider'>('outputFormat', 'markdown'),
    autoClipboard: cfg.get<boolean>('autoClipboard', true),
    openSpecSplit: cfg.get<boolean>('openSpecSplit', true),
    includeActiveFile,
    maxInitialQuestions,
    maxFollowupQuestions,
    followupMode,
  };
}
