import 'server-only';

// todo: rework later, temp file

import type { LLMClient } from '@/lib/llm/LLMClient';
import { TaskService } from '@/lib/services/TaskService';
import { findUser } from '@/lib/models/user';
import {
  statusUpdateResultSchema,
  type AgentRunResult,
  type AgentStep,
  type StatusUpdateResult,
} from './types';

const WEEK = 7 * 86_400_000;
const TWO_DAYS = 2 * 86_400_000;

export class StatusUpdateAgent {
  constructor(
    private readonly llm: LLMClient,
    private readonly tasks: TaskService,
  ) {}

  async run(userId: string): Promise<AgentRunResult<StatusUpdateResult>> {
    const all = await this.tasks.list();
    const user = findUser(userId);
    const now = Date.now();
    const mine = all.filter((t) => t.assigneeId === userId);

    const steps: AgentStep[] = [
      { kind: 'thought', text: `Pulling ${user?.name ?? userId}'s tasks (${mine.length} total).` },
    ];

    const shipped = mine.filter((t) => t.status === 'done' && now - t.updatedAt < WEEK);
    const inflight = mine.filter((t) => t.status === 'in-progress');
    const next = mine.filter((t) => t.status === 'todo').slice(0, 2);
    const blockers = inflight.filter((t) => now - t.updatedAt > TWO_DAYS);

    steps.push({
      kind: 'thought',
      text: `Shipped this week: ${shipped.length}. In-flight: ${inflight.length}. Up next: ${next.length}.`,
    });
    if (blockers.length > 0) {
      steps.push({
        kind: 'warn',
        text: `${blockers.length} in-progress task(s) haven't moved in 2+ days — flagging as blocker.`,
      });
    }
    steps.push({ kind: 'thought', text: 'Drafting Slack-style update — low ceremony, no marketing-speak.' });

    const parts: string[] = ['Quick async update.'];
    if (shipped.length > 0) {
      parts.push('\n*Shipped:*\n' + shipped.map((t) => `• ${t.title} (${t.id})`).join('\n'));
    }
    if (inflight.length > 0) {
      parts.push(
        '\n*In-flight:*\n' +
          inflight
            .map((t) => {
              const done = t.subtasks.filter((s) => s.done).length;
              const total = t.subtasks.length;
              const pct = total > 0 ? ` — ${done}/${total} subtasks` : '';
              return `• ${t.title} (${t.id})${pct}`;
            })
            .join('\n'),
      );
    }
    if (next.length > 0) {
      parts.push('\n*Picking up next:*\n' + next.map((t) => `• ${t.title} (${t.id})`).join('\n'));
    }
    if (blockers.length > 0) {
      const b = blockers[0];
      parts.push(`\n*Heads up:* ${b.id} hasn't moved in 2+ days — could use a second pair of eyes.`);
    }
    parts.push('\nPing me if anything here blocks you.');

    const result = statusUpdateResultSchema.parse({ message: parts.join('\n') });
    return { provider: this.llm.providerName, steps, result };
  }
}
