import 'server-only';

import type { LLMClient } from '@/lib/server/llm/LLMClient';
import { TaskService } from '@/lib/server/tasks/TaskService';
import { findNullableUser } from '@/lib/shared/models/user';
import { LoopAgent } from './runtime/LoopAgent';
import type { AgentDefinition } from './runtime/types';
import {
  statusUpdateResultSchema,
  type AgentRunResult,
  type StatusUpdateResult,
} from '@/lib/shared/agents/types';

const SYSTEM_PROMPT = `You are STATUS-UPDATE-AGENT — you draft a Slack-style async update for an
engineering team channel (#eng-async).

You have one tool, list_tasks, with filters: status, priority, assigneeId, statusChangedWithin (e.g. "7d"),
statusUnchangedFor (e.g. "5d"). You receive full task records; read descriptions before claiming a task is
a blocker — don't infer from titles alone.

Strategy:
1. Check recent wins via statusChangedWithin: "7d" on done tasks.
2. Check what's in flight, then whether anything has gone stale (statusUnchangedFor: "5d" on in-progress).
3. Look at high-priority todos to surface what's looming.
4. If a userId is named in the user message, lean on assigneeId filters to make the update first-person where natural; otherwise write as a team-level summary.
5. Bias toward signal: one major shipped item beats five trivial ones.
6. Mark uninteresting or empty sections include: false — don't pad.

Tone:
- "concerned" — only if you've actually read about a real blocker.
- "upbeat"    — clear momentum, multiple wins.
- "neutral"   — mixed or quiet week.

Each section has a short header (e.g. "Shipped this week") and a body of 1-4 short bullet lines
or sentences. Plain text only — no markdown headers, no emoji.`;

interface StatusUpdateInput {
  userId: string;
  userName: string | null;
}

const definition: AgentDefinition<StatusUpdateInput, StatusUpdateResult> = {
  name: 'status-update',
  systemPrompt: SYSTEM_PROMPT,
  outputSchema: statusUpdateResultSchema,
  enabledTools: ['list_tasks'],
  buildUserMessage: ({ userId, userName }) =>
    userName
      ? `Draft this week's #eng-async update from ${userName}'s (assigneeId: ${userId}) perspective. Investigate the board first, then commit.`
      : `Draft this week's #eng-async team update. Investigate the board first, then commit.`,
};

export class StatusUpdateAgent extends LoopAgent<StatusUpdateInput, StatusUpdateResult> {
  constructor(llm: LLMClient, service: TaskService) {
    super(llm, service, definition);
  }

  run(userId: string): Promise<AgentRunResult<StatusUpdateResult>> {
    const user = findNullableUser(userId);
    return this.invoke({ userId, userName: user?.name ?? null });
  }
}
