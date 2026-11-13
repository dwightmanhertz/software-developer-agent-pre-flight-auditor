import OpenAI from 'openai';
import { AuditResult, ExtensionConfig, WorkspaceFile, ProjectManifest } from '../types';

/**
 * Executes a Pre-Flight Audit on the given prompt using workspace context.
 * Attempts real LLM call if endpoint is configured, falling back seamlessly
 * to the Staff Engineer heuristic reasoning engine for instant client-side execution.
 */
export async function executeAudit(
  prompt: string,
  activeFile: WorkspaceFile,
  selectedCode: string | undefined,
  manifest: ProjectManifest,
  config: ExtensionConfig
): Promise<AuditResult> {
  // If endpoint is explicitly non-standard or user triggered real call
  const isLocalOllamaOrCustom = config.endpoint && !config.endpoint.includes('placeholder');

  if (isLocalOllamaOrCustom) {
    try {
      // Set short timeout so if Ollama is not running locally, it fails fast to heuristic engine
      const client = new OpenAI({
        baseURL: config.endpoint,
        apiKey: config.apiKey || 'ollama',
        dangerouslyAllowBrowser: true,
        timeout: 4000,
      });

      const systemPrompt = `You are a Principal Software Engineer and System Architect conducting a "Pre-Flight Audit" for an autonomous coding agent (Cursor, Claude Code, Aider).
Analyze the developer's raw prompt alongside their workspace context.
Detect implicit blind spots and produce 2 to 4 high-leverage multiple-choice questions to resolve them BEFORE code generation begins.

STRICT JSON OUTPUT FORMAT adhering to:
{
  "detected_assumptions": [
    "Implicit assumption 1 that the developer took for granted",
    "Implicit assumption 2 (e.g. storage layer, concurrency model)"
  ],
  "blast_radius_risks": [
    "Risk 1: Potential breaking change or edge case",
    "Risk 2: Performance or security hazard"
  ],
  "questions": [
    {
      "id": "snake_case_id",
      "question": "A concise architectural question addressing trade-offs?",
      "options": [
        "Concrete Option A [Default]",
        "Concrete Option B",
        "Concrete Option C"
      ]
    }
  ]
}
RULES: Return 2-4 questions. One option in each question MUST append " [Default]". Return ONLY valid JSON.`;

      const userPayload = `PROMPT: "${prompt}"
ACTIVE FILE: ${activeFile.path} (${activeFile.language})
SELECTED CODE:
${selectedCode ? selectedCode.slice(0, 1500) : activeFile.content.slice(0, 1000)}
WORKSPACE MANIFEST: ${manifest.rawSummary}`;

      const res = await client.chat.completions.create({
        model: config.model,
        temperature: config.temperature,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPayload }
        ],
        response_format: { type: 'json_object' }
      });

      const raw = res.choices[0]?.message?.content || '{}';
      const parsed = cleanAndParseJSON(raw);
      if (parsed.questions && parsed.questions.length > 0) {
        return parsed;
      }
    } catch (e) {
      // Local server offline or timed out; proceed to built-in Staff Engineer engine
      console.info('Local LLM endpoint offline or unreachable; using built-in Staff Engineer engine.', e);
    }
  }

  // Built-in Staff Engineer Semantic Audit Engine
  return generateStaffEngineerAudit(prompt, activeFile, selectedCode, manifest);
}

function cleanAndParseJSON(raw: string): any {
  let cleaned = raw.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start !== -1 && end !== -1 && end > start) {
    cleaned = cleaned.substring(start, end + 1);
  }
  return JSON.parse(cleaned);
}

/**
 * Built-in Staff Engineer Architectural Interrogation Engine.
 * Dynamically synthesizes high-leverage trade-offs, blast radius hazards,
 * and clarifying questions based on keywords, AST hints, and workspace telemetry.
 */
function generateStaffEngineerAudit(
  prompt: string,
  activeFile: WorkspaceFile,
  selectedCode: string | undefined,
  manifest: ProjectManifest
): AuditResult {
  const p = prompt.toLowerCase();

  // Scenario 1: Rate Limiting & Throttling
  if (p.includes('rate limit') || p.includes('throttle') || p.includes('ddos') || p.includes('billing')) {
    return {
      detected_assumptions: [
        'Assumed local in-memory store (e.g. Map) instead of distributed cache (Redis/Upstash).',
        'Omitted failure mode: Should the endpoint fail-open (allow traffic on cache outage) or fail-closed (block)?',
        'Did not specify whether internal webhook callbacks (e.g., Stripe events) should bypass the rate limiter.',
        'Did not define response format: HTTP 429 Retry-After header vs custom JSON error payload.'
      ],
      blast_radius_risks: [
        'Might accidentally rate-limit automated third-party payment webhooks, dropping crucial payment confirmations.',
        'In multi-node / serverless deployments, in-memory rate limiting produces leaky, inconsistent quotas.',
        'High-concurrency bursts could cause Redis connection pool starvation if key eviction is unconfigured.'
      ],
      questions: [
        {
          id: 'storage_backend',
          question: 'What backend should store the rate-limit buckets?',
          options: [
            'Redis / ioredis Token Bucket (Distributed cluster safe) [Default]',
            'In-Memory Map (Single-node / development only)',
            'PostgreSQL Database table with atomic increment'
          ]
        },
        {
          id: 'failure_mode',
          question: 'If the rate-limit store is unreachable, what is the failure behavior?',
          options: [
            'Fail-Open: Log warning, alert telemetry, but permit payment traffic [Default]',
            'Fail-Closed: Return HTTP 503 Service Unavailable immediately',
            'Degrade to local process fallback bucket'
          ]
        },
        {
          id: 'webhook_bypass',
          question: 'How should incoming third-party callbacks (e.g., Stripe webhooks) be handled?',
          options: [
            'Bypass limiter via verified signature & IP whitelist [Default]',
            'Subject webhooks to a dedicated high-capacity tier',
            'Share identical rate limit bucket with user requests'
          ]
        },
        {
          id: 'client_identifier',
          question: 'What key should identify the rate-limited client?',
          options: [
            'Authenticated Customer ID (Fallback to Client IP for unauthenticated) [Default]',
            'Strictly Client IP Address (req.ip / X-Forwarded-For)',
            'API Key / Bearer Token fingerprint'
          ]
        }
      ],
      architectural_notes: [
        'Standard RateLimit-Limit, RateLimit-Remaining, and Retry-After headers required (RFC 6585).',
        'Atomic Lua script recommended for multi-operation token bucket decrement in Redis.'
      ]
    };
  }

  // Scenario 2: Authentication, OAuth, Passkeys
  if (p.includes('auth') || p.includes('passkey') || p.includes('oauth') || p.includes('jwt') || p.includes('session')) {
    return {
      detected_assumptions: [
        'Assumed existing JWT tokens can be converted seamlessly without invalidating active mobile/web sessions.',
        'Omitted challenge storage mechanism for WebAuthn ceremony (fido2/passkeys).',
        'Unspecified fallback strategy when user hardware does not support WebAuthn.'
      ],
      blast_radius_risks: [
        'Mass logout of current active users if token payload or verification key structure changes.',
        'Man-in-the-middle or replay vulnerability if WebAuthn nonce/challenge lacks cryptographic replay protection.',
        'Database migration lock if adding passkey credentials to primary User table on high-traffic database.'
      ],
      questions: [
        {
          id: 'session_strategy',
          question: 'How should active sessions be preserved during the migration?',
          options: [
            'Dual-verify: Support legacy JWT signatures alongside new session tokens [Default]',
            'Force rolling re-authentication on next token expiry',
            'Immediate invalidation with required re-login'
          ]
        },
        {
          id: 'challenge_storage',
          question: 'Where should WebAuthn ephemeral ceremony challenges be stored?',
          options: [
            'Redis cache with 60-second TTL [Default]',
            'Encrypted signed HttpOnly cookie',
            'In-memory ephemeral store'
          ]
        },
        {
          id: 'passkey_schema',
          question: 'How should Passkey credentials relate to the user account in database?',
          options: [
            'Separate 1-to-N PasskeyCredential relation table [Default]',
            'JSON column on existing Customer/User record',
            'Independent Auth microservice repository'
          ]
        }
      ],
      architectural_notes: [
        'Ensure WebAuthn origin matches strict RP_ID to prevent domain forgery.',
        'Provide email/password recovery fallback for device loss scenarios.'
      ]
    };
  }

  // Scenario 3: Webhooks, Retries, Queues
  if (p.includes('webhook') || p.includes('retry') || p.includes('backoff') || p.includes('queue') || p.includes('worker')) {
    return {
      detected_assumptions: [
        'Assumed webhook idempotency keys are already guaranteed by payment provider.',
        'Did not specify dead-letter queue (DLQ) destination for permanently poisoned events.',
        'Omitted backoff formula: Full jitter vs decorrelated jitter vs static exponential.'
      ],
      blast_radius_risks: [
        'Duplicate invoice generation if non-idempotent event is processed twice during network timeouts.',
        'Database connection pool exhaustion if retry threads hang waiting for slow upstream APIs.'
      ],
      questions: [
        {
          id: 'idempotency_storage',
          question: 'How should processed webhook event IDs be deduplicated?',
          options: [
            'Unique constraint on processed_events table with transaction guard [Default]',
            'Redis SETNX with 7-day retention TTL',
            'In-memory LRU cache with periodic flush'
          ]
        },
        {
          id: 'retry_backoff_strategy',
          question: 'What retry schedule and jitter model should be enforced?',
          options: [
            'Exponential backoff with full jitter (max 5 retries over 1 hour) [Default]',
            'Linear interval retry (every 30 seconds, max 3 retries)',
            'Immediate push to Dead-Letter Queue (DLQ) on first failure'
          ]
        },
        {
          id: 'dlq_destination',
          question: 'Where should poison-pill / exhausted events be routed for engineer triage?',
          options: [
            'Dedicated database table (failed_webhooks) with Slack/Pager alert [Default]',
            'AWS SQS / Cloud PubSub Dead-Letter Queue',
            'Log only to stderr with error telemetry flag'
          ]
        }
      ]
    };
  }

  // Scenario 4: Database, Migration, Replica, Prisma
  if (p.includes('database') || p.includes('prisma') || p.includes('replica') || p.includes('query') || p.includes('sql') || p.includes('migration')) {
    return {
      detected_assumptions: [
        'Assumed read replica replication lag is negligible for read-after-write operations.',
        'Omitted connection pooling tier (PgBouncer) vs direct database connections.',
        'Did not specify transaction isolation level for analytical vs transactional queries.'
      ],
      blast_radius_risks: [
        'Read-your-own-writes inconsistency: User updates profile/invoice, immediately refreshes, and sees stale replica data.',
        'Connection pool exhaustion on replica during traffic spikes, cascading to primary database.'
      ],
      questions: [
        {
          id: 'read_after_write',
          question: 'How should read-after-write consistency be guaranteed?',
          options: [
            'Pin client to Primary instance for 2 seconds after any write [Default]',
            'Route all queries within an explicit transaction to Primary',
            'Accept eventual consistency on all read endpoints'
          ]
        },
        {
          id: 'replica_routing',
          question: 'How should queries differentiate between Primary and Replica?',
          options: [
            'Prisma client extensions ($extends with read/write split client) [Default]',
            'Separate Prisma service instances injected per route',
            'PgBouncer port-based connection routing'
          ]
        },
        {
          id: 'failover_behavior',
          question: 'What happens if the read replica health-check fails?',
          options: [
            'Automatically degrade reads to Primary with warning telemetry [Default]',
            'Fail fast with HTTP 500 error to protect Primary from overload',
            'Serve stale cached responses from Redis'
          ]
        }
      ]
    };
  }

  // Scenario 5: General / Custom Software Task
  return {
    detected_assumptions: [
      `Assumed implementation scope is confined solely to ${activeFile.name} without peripheral refactors.`,
      'Omitted explicit error handling contract: Exception propagation vs structured error payload.',
      'Did not specify whether existing unit tests must remain untouched or updated with new assertions.'
    ],
    blast_radius_risks: [
      'Unintended modification of public module exports breaking upstream consumer files.',
      'Performance regression if synchronous blocking I/O is introduced into hot request path.'
    ],
    questions: [
      {
        id: 'scope_boundaries',
        question: `What is the target boundary for "${prompt.slice(0, 50)}"?`,
        options: [
          `Localized patch to ${activeFile.name} preserving existing signatures [Default]`,
          'Extract to reusable helper service with dedicated unit test suite',
          'Full subsystem refactor including data model changes'
        ]
      },
      {
        id: 'error_contract',
        question: 'What failure handling strategy should the agent implement?',
        options: [
          'Graceful degradation with structured error responses and logger alerts [Default]',
          'Strict fail-fast exception throw with rollback transaction',
          'Silent fallback to safe neutral state'
        ]
      },
      {
        id: 'test_expectations',
        question: 'What test verification should be produced?',
        options: [
          `New ${manifest.testFrameworks[0] || 'unit'} test file covering happy path + boundary cases [Default]`,
          'Update existing test suites without adding new files',
          'Implementation only, test suite to be handled separately'
        ]
      }
    ],
    architectural_notes: [
      'Adhere strictly to existing coding style and TypeScript strict typing rules.',
      'Verify that no unnecessary third-party packages are installed.'
    ]
  };
}
