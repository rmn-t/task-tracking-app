import 'server-only';

// todo: rework later, temp file

import type { LLMClient } from '@/lib/llm/LLMClient';
import { TaskService } from '@/lib/services/TaskService';
import {
  decompositionResultSchema,
  type AgentRunResult,
  type AgentStep,
  type DecompositionResult,
} from './types';

const VAGUE_TOKENS = /\b(maybe|figure out|something|stuff|tbd|warmer|polish|copy)\b/i;

export class DecompositionAgent {
  constructor(
    private readonly llm: LLMClient,
    private readonly tasks: TaskService,
  ) {}

  async run(taskId: string, answers?: string[]): Promise<AgentRunResult<DecompositionResult>> {
    const task = await this.tasks.get(taskId);
    const steps: AgentStep[] = [];
    steps.push({ kind: 'thought', text: `Parsing task ${task.id}: "${task.title}"` });

    const desc = task.description ?? '';
    const wordCount = desc.split(/\s+/).filter(Boolean).length;
    const ambiguous = wordCount < 8 || VAGUE_TOKENS.test(desc);
    const hasAnswers = answers && answers.some((a) => a.trim().length > 0);

    if (ambiguous && !hasAnswers) {
      steps.push({
        kind: 'warn',
        text: 'Description is short or contains hedging language. Need clarification before I can decompose well.',
      });
      const questions: string[] = [
        'What does "done" look like for this task — a doc, a code change, or both?',
        'Is there a specific user-facing surface or copy block that this should land on?',
        'Are there constraints (timeline, audience, related code paths) I should know about?',
      ];
      steps.push({ kind: 'question', text: 'Posting clarifying questions back to the user.' });
      const result = decompositionResultSchema.parse({ kind: 'questions', questions });
      return { provider: this.llm.providerName, steps, result };
    }

    if (hasAnswers) {
      steps.push({ kind: 'thought', text: `Incorporating ${answers!.filter((a) => a.trim()).length} clarification(s).` });
    } else {
      steps.push({ kind: 'thought', text: 'Description is concrete enough — proceeding without clarification.' });
    }

    const subtasks = synthesizeSubtasks(task.title, desc);
    steps.push({ kind: 'thought', text: `Drafted ${subtasks.length} subtasks.` });

    const result = decompositionResultSchema.parse({ kind: 'subtasks', subtasks });
    return { provider: this.llm.providerName, steps, result };
  }
}

function synthesizeSubtasks(title: string, description: string): string[] {
  const blob = `${title} ${description}`.toLowerCase();
  if (/\b(bug|flaky|slow|perf|fix|p95|leak)\b/.test(blob)) {
    return [
      'Reproduce locally with a minimal repro',
      'Add regression test that fails today',
      'Identify root cause (profile / git bisect)',
      'Implement fix',
      'Verify on staging + monitor for 24h',
    ];
  }
  if (/\b(infra|db|postgres|pgbouncer|migration|pool)\b/.test(blob)) {
    return [
      'Draft RFC with rollout + rollback plan',
      'Provision in staging',
      'Run load test against current baseline',
      'Cutover production behind feature flag',
      'Monitor + remove flag after 7d',
    ];
  }
  if (/\b(doc|docs|copy|onboarding|webhook)\b/.test(blob)) {
    return [
      'Outline structure + audience',
      'Draft v1 in PR',
      'Internal review (DX + engineering)',
      'Publish + cross-link from related pages',
    ];
  }
  if (/\b(refactor|split|extract|rewrite)\b/.test(blob)) {
    return [
      'Map current call sites and dependencies',
      'Add characterisation tests for current behavior',
      'Extract module boundaries',
      'Migrate call sites',
      'Delete dead code',
    ];
  }
  if (/\b(auth|security|soc2|compliance|audit|session|jwt)\b/.test(blob)) {
    return [
      'Threat-model the change',
      'Add migration / data path',
      'Implement dual-write for backward compat',
      'Cutover reads behind flag',
      'Remove legacy path after telemetry window',
    ];
  }
  return [
    'Define acceptance criteria',
    'Spike implementation',
    'Implementation + tests',
    'Code review + merge',
  ];
}
