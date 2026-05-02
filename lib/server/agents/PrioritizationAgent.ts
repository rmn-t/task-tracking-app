import 'server-only';

import type { LLMClient } from '@/lib/server/llm/LLMClient';
import { TaskService } from '@/lib/server/tasks/TaskService';
import { runAgentLoop } from './runtime/runAgentLoop';
import { buildToolRegistry, type ToolRegistry } from './runtime/toolRegistry';
import type { AgentDefinition } from './runtime/types';
import { eventsToSteps } from './eventToStep';
import {
  prioritizationResultSchema,
  type AgentRunResult,
  type PrioritizationResult,
} from '@/lib/shared/agents/types';

const PRIORITIZATION_SYSTEM_PROMPT = `You are PRIORITIZATION-AGENT — a planning agent for an engineering team.
Goal: pick 3-5 tasks the team should work on right now and explain each pick concretely.

You have one tool, list_tasks, with these filters: status, priority, assigneeId, since (e.g. "7d"),
staleFor (e.g. "5d"). Returned records are full — title, description, subtasks, all timestamps.
Read what comes back; don't decide from titles alone.

Strategy:
1. Query slices of the board: in-progress tasks, high-priority todos, and items stuck via staleFor.
2. Cross-reference findings — a task can be high-priority but already moving, which lowers urgency.
3. Bias toward fewer, focused picks. 3 strong picks beats 5 mediocre ones.
4. Each rationale must reference what you actually saw — no generic advice.

Signals to label each pick:
- "stuck"      — in-progress with no movement (statusChangedAt > 5d).
- "high-prio"  — flagged high priority and still open.
- "aging"      — todo that's been waiting unusually long.
- "momentum"   — already in-flight, near completion (subtasks mostly done).
- "unblocking" — finishing this would unblock other work.

Commit to a final ranked list (most urgent first). Keep the summary to 1-2 sentences.`;

const prioritizationDefinition: AgentDefinition<undefined, PrioritizationResult> = {
  name: 'prioritize',
  systemPrompt: PRIORITIZATION_SYSTEM_PROMPT,
  outputSchema: prioritizationResultSchema,
  tools: ['list_tasks'],
  buildUserMessage: () =>
    'Pick the top 3-5 tasks to work on today. Investigate the board first, then commit.',
};

export class PrioritizationAgent {
  private readonly registry: ToolRegistry;

  constructor(
    private readonly llm: LLMClient,
    service: TaskService,
  ) {
    this.registry = buildToolRegistry({ service });
  }

  async run(): Promise<AgentRunResult<PrioritizationResult>> {
    const out = await runAgentLoop({
      llm: this.llm,
      registry: this.registry,
      definition: prioritizationDefinition,
      input: undefined,
    });
    return {
      provider: this.llm.providerName,
      steps: eventsToSteps(out.events),
      result: out.result,
    };
  }
}
