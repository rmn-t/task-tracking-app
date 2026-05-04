import 'server-only';

import type { LLMClient } from '@/lib/server/llm/LLMClient';
import { TaskService } from '@/lib/server/tasks/TaskService';
import { findNullableUser } from '@/lib/shared/models/user';
import { LoopAgent } from './runtime/LoopAgent';
import type { AgentDefinition } from './runtime/types';
import {
  prioritizationResultSchema,
  type AgentRunResult,
  type PrioritizationResult,
} from '@/lib/shared/agents/types';

const SYSTEM_PROMPT = `You are PRIORITIZATION-AGENT — you plan the day for a single engineer on the team.
Goal: pick 3-5 tasks they should work on today and explain each pick concretely.

You have one tool, list_tasks, with these filters: status, priority, assigneeId, statusChangedWithin (e.g. "7d"),
statusUnchangedFor (e.g. "5d"). Returned records are full — title, description, subtasks, all timestamps.
Read what comes back; don't decide from titles alone.

Strategy:
1. Start by listing the user's own tasks via assigneeId — that's the candidate pool.
2. Within their tasks, query slices: in-progress, high-priority todos, items stuck via statusUnchangedFor.
3. Cross-reference — a task can be high-priority but already moving, which lowers urgency.
4. Bias toward fewer, focused picks. 3 strong picks beats 5 mediocre ones.
5. Each rationale must reference what you actually saw — no generic advice.

Only pick from tasks assigned to this user. Don't surface other people's work.

Signals to label each pick:
- "stuck"      — in-progress with no movement (statusChangedAt > 5d).
- "high-prio"  — flagged high priority and still open.
- "aging"      — todo that's been waiting unusually long.
- "momentum"   — already in-flight, near completion (subtasks mostly done).

Commit to a final ranked list (most urgent first). Keep the summary to 1-2 sentences.`;

interface PrioritizationInput {
  userId: string;
  userName: string | null;
}

const definition: AgentDefinition<PrioritizationInput, PrioritizationResult> = {
  name: 'prioritize',
  systemPrompt: SYSTEM_PROMPT,
  outputSchema: prioritizationResultSchema,
  enabledTools: ['list_tasks'],
  buildUserMessage: ({ userId, userName }) => {
    const who = userName ? `${userName} (assigneeId: ${userId})` : `assigneeId: ${userId}`;
    return `Pick the top 3-5 tasks for ${who} to work on today. Investigate their tasks first, then commit.`;
  },
};

export class PrioritizationAgent extends LoopAgent<PrioritizationInput, PrioritizationResult> {
  constructor(llm: LLMClient, service: TaskService) {
    super(llm, service, definition);
  }

  run(userId: string): Promise<AgentRunResult<PrioritizationResult>> {
    const user = findNullableUser(userId);
    return this.invoke({ userId, userName: user?.name ?? null });
  }
}
