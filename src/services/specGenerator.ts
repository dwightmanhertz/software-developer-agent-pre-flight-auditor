import { AuditResult, UserClarifications, WorkspaceFile, ProjectManifest, ExtensionConfig } from '../types';

export function generateSpec(
  prompt: string,
  activeFile: WorkspaceFile,
  selectedCode: string | undefined,
  manifest: ProjectManifest,
  auditResult: AuditResult,
  clarifications: UserClarifications,
  config: ExtensionConfig
): string {
  const timestamp = new Date().toISOString().replace('T', ' ').slice(0, 19);

  switch (config.outputFormat) {
    case 'cursorrules':
      return generateCursorRulesFormat(prompt, activeFile, auditResult, clarifications);
    case 'claude-code':
      return generateClaudeCodeFormat(prompt, activeFile, selectedCode, manifest, auditResult, clarifications);
    case 'aider':
      return generateAiderFormat(prompt, activeFile, auditResult, clarifications);
    case 'markdown':
    default:
      return generateStandardMarkdown(prompt, activeFile, selectedCode, manifest, auditResult, clarifications, timestamp);
  }
}

function generateStandardMarkdown(
  prompt: string,
  activeFile: WorkspaceFile,
  selectedCode: string | undefined,
  manifest: ProjectManifest,
  auditResult: AuditResult,
  clarifications: UserClarifications,
  timestamp: string
): string {
  const lines: string[] = [];

  lines.push(`# Task Specification: ${prompt}`);
  lines.push(`> ✈️ **Pre-Flight Spec** produced by *Agent Pre-Flight Auditor* on \`${timestamp}\`\n`);

  lines.push(`## 1. 🎯 Objective & Problem Statement`);
  lines.push(`- **Developer Intent:** "${prompt}"`);
  lines.push(`- **Primary Target File:** \`${activeFile.path}\` (${activeFile.language})`);
  lines.push(`- **Ecosystem:** \`${manifest.type.toUpperCase()}\` (Frameworks: ${manifest.frameworks.join(', ') || 'Standard'})`);
  lines.push('');

  lines.push(`## 2. 📂 Workspace & File Context`);
  lines.push(`- **Project Manifest:** \`${manifest.manifestPath}\` (${manifest.rawSummary})`);
  lines.push(`- **Test Runner:** \`${manifest.testFrameworks.join(', ')}\``);
  lines.push(`- **Key Dependencies:** ${manifest.keyDependencies.join(', ')}`);

  if (selectedCode) {
    lines.push(`\n### Contextual Code Anchor (\`${activeFile.path}\`):`);
    lines.push(`\`\`\`${activeFile.language}`);
    lines.push(selectedCode.slice(0, 1500));
    lines.push(`\`\`\`\n`);
  } else {
    lines.push(`\n### Active File Scope (\`${activeFile.path}\`):`);
    lines.push(`\`\`\`${activeFile.language}`);
    lines.push(activeFile.content.slice(0, 1000));
    lines.push(`\`\`\`\n`);
  }

  lines.push(`## 3. ⚡ Clarified Architectural Decisions`);
  lines.push(`*The following implicit decisions have been audited and locked to prevent agent drift:*`);
  const decisionKeys = Object.keys(clarifications);
  if (decisionKeys.length > 0) {
    for (const key of decisionKeys) {
      const item = clarifications[key];
      lines.push(`- **${item.question}**`);
      lines.push(`  → **Locked Decision:** \`${item.answer}\``);
    }
  } else {
    lines.push(`- Standard engineering defaults accepted.`);
  }
  lines.push('');

  lines.push(`## 4. 🛡️ Invariants & Blast Radius Constraints`);
  lines.push(`*The agent MUST adhere strictly to these constraints:*`);
  if (auditResult.blast_radius_risks && auditResult.blast_radius_risks.length > 0) {
    for (const risk of auditResult.blast_radius_risks) {
      lines.push(`- ⚠️ **Protected Boundary:** ${risk}`);
    }
  }
  if (auditResult.detected_assumptions && auditResult.detected_assumptions.length > 0) {
    for (const assumption of auditResult.detected_assumptions) {
      lines.push(`- 📌 **Audited Blindspot:** ${assumption}`);
    }
  }
  lines.push('- Do NOT alter unrelated public exports or external webhook interfaces.');
  lines.push('- Do NOT introduce unhandled exceptions or blocking operations on the primary thread.');
  lines.push('');

  lines.push(`## 5. 🧪 Verification & Acceptance Criteria`);
  lines.push(`- [ ] Core requirement for "${prompt.slice(0, 60)}" is cleanly implemented.`);
  lines.push(`- [ ] Tests created or updated using \`${manifest.testFrameworks[0] || 'vitest'}\`.`);
  lines.push(`- [ ] Happy path and edge-case boundary conditions are verified.`);
  lines.push(`- [ ] Type checks (\`tsc\`) and lint checks pass without suppression warnings.`);
  lines.push('');

  lines.push(`## 6. 🤖 Autonomous Agent Directive`);
  lines.push(`1. Read the entirety of \`${activeFile.path}\` before proposing edits.`);
  lines.push(`2. Implement the locked decisions in Section 3 without deviation.`);
  lines.push(`3. Confirm all verification steps in Section 5 before declaring completion.`);

  return lines.join('\n');
}

function generateCursorRulesFormat(
  prompt: string,
  activeFile: WorkspaceFile,
  auditResult: AuditResult,
  clarifications: UserClarifications
): string {
  const lines: string[] = [];
  lines.push(`---`);
  lines.push(`description: Pre-Flight Spec for ${prompt.slice(0, 50)}`);
  lines.push(`globs: "${activeFile.path}"`);
  lines.push(`---`);
  lines.push('');
  lines.push(`# TASK: ${prompt}`);
  lines.push('');
  lines.push(`## ARCHITECTURAL INVARIANTS:`);
  Object.values(clarifications).forEach(c => {
    lines.push(`- ${c.question} = ${c.answer}`);
  });
  lines.push('');
  lines.push(`## PROTECTED BOUNDARIES:`);
  auditResult.blast_radius_risks.forEach(risk => {
    lines.push(`- GUARD: ${risk}`);
  });
  lines.push('');
  lines.push(`## INSTRUCTIONS:`);
  lines.push(`Implement the changes directly in ${activeFile.path}. Verify all invariants.`);
  return lines.join('\n');
}

function generateClaudeCodeFormat(
  prompt: string,
  activeFile: WorkspaceFile,
  selectedCode: string | undefined,
  manifest: ProjectManifest,
  auditResult: AuditResult,
  clarifications: UserClarifications
): string {
  const lines: string[] = [];
  lines.push(`<task_prompt>\n${prompt}\n</task_prompt>\n`);
  lines.push(`<workspace_context>`);
  lines.push(`Target File: ${activeFile.path}`);
  lines.push(`Frameworks: ${manifest.frameworks.join(', ')}`);
  lines.push(`Test Suite: ${manifest.testFrameworks.join(', ')}`);
  if (selectedCode) {
    lines.push(`\n<focused_snippet>\n${selectedCode.slice(0, 1000)}\n</focused_snippet>`);
  }
  lines.push(`</workspace_context>\n`);

  lines.push(`<architectural_decisions>`);
  Object.values(clarifications).forEach(c => {
    lines.push(`  <decision question="${c.question}">${c.answer}</decision>`);
  });
  lines.push(`</architectural_decisions>\n`);

  lines.push(`<invariants_and_blast_radius>`);
  auditResult.blast_radius_risks.forEach(risk => {
    lines.push(`  <protected_risk>${risk}</protected_risk>`);
  });
  lines.push(`</invariants_and_blast_radius>\n`);

  lines.push(`<directive>Implement this task with zero regressions. Run ${manifest.testFrameworks[0] || 'tests'} to verify.</directive>`);
  return lines.join('\n');
}

function generateAiderFormat(
  prompt: string,
  activeFile: WorkspaceFile,
  auditResult: AuditResult,
  clarifications: UserClarifications
): string {
  const lines: string[] = [];
  lines.push(`/add ${activeFile.path}\n`);
  lines.push(`Task: ${prompt}\n`);
  lines.push(`Architectural Constraints:`);
  Object.values(clarifications).forEach(c => {
    lines.push(`- ${c.question}: ${c.answer}`);
  });
  lines.push(`\nDo not break:`);
  auditResult.blast_radius_risks.forEach(risk => {
    lines.push(`- ${risk}`);
  });
  return lines.join('\n');
}
