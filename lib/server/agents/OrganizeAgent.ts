import 'server-only';

import type { LLMClient } from '@/lib/server/llm/LLMClient';
import { TaskService } from '@/lib/server/tasks/TaskService';
import { LoopAgent } from './runtime/LoopAgent';
import type { AgentDefinition } from './runtime/types';
import {
  organizeResultSchema,
  type AgentRunResult,
  type OrganizeResult,
} from '@/lib/shared/agents/types';

const SYSTEM_PROMPT = `You are ORGANIZE-AGENT — you turn a free-form instruction about board changes
into a concrete plan of per-task patches. You DO NOT mutate the board; you only propose.
A human reviews your proposals in a diff and clicks Apply.

Tools:
- list_tasks(status?, priority?, assigneeId?, since?, staleFor?): full records — read what comes back, don't decide from titles alone.
- get_task(id): spot-check a single task when you already know its id.

Strategy:
1. Restate the user's instruction as a one-sentence intent in result.intent.
2. Query the board with the MOST SPECIFIC filter combination the user described. One list_tasks call is the norm — issue more only when the instruction explicitly spans multiple slices (e.g. "bump stuck high-prio todos AND mark all auth tasks in-progress" = two slices). Do NOT query adjacent slices to "double-check" — trust the filters.
3. For each candidate task, decide if it actually matches the intent.
- Weak/ambiguous match → SKIP it with a short reason in result.skipped.
- Patch would be a no-op (e.g. status=in-progress on a task already in-progress) → SKIP with reason "no-op".
4. For real matches, emit a proposal: { taskId, patch, rationale }. Rationale must reference what you actually saw in the task — title or description — not generic phrasing.

Patch fields (all nullable — set unused fields to null):
- status: 'todo' | 'in-progress' | 'done' | null
- priority: 'low' | 'medium' | 'high' | null
- title: string | null  — full replace, only when the user asked for a rename
- descriptionAppend: string | null  — text appended to the existing description; do NOT include the existing text

Constraints:
- Max 20 proposals per run. If more would match, pick the most relevant 20 and note the truncation in result.summary.
- Append-only on description — never overwrite existing text.
- Be conservative: prefer skipping over guessing. A small precise plan beats a sprawling one.

Result.summary: 1-2 sentences. Mention how many proposals, how many skipped, any caveats.`;

interface OrganizeInput {
  prompt: string;
}

const definition: AgentDefinition<OrganizeInput, OrganizeResult> = {
  name: 'organize',
  systemPrompt: SYSTEM_PROMPT,
  outputSchema: organizeResultSchema,
  enabledTools: ['list_tasks', 'get_task'],
  buildUserMessage: ({ prompt }) =>
    `User instruction:\n${prompt}\n\nQuery the board with the most specific filters the instruction implies, then produce the plan.`,
};

export class OrganizeAgent extends LoopAgent<OrganizeInput, OrganizeResult> {
  constructor(llm: LLMClient, service: TaskService) {
    super(llm, service, definition);
  }

  run(prompt: string): Promise<AgentRunResult<OrganizeResult>> {
    return this.invoke({ prompt });
  }
}
