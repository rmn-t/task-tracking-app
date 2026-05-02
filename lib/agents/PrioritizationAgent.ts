import 'server-only';

// todo: rework later, temp file

import type { LLMClient } from '@/lib/llm/LLMClient';
import { TaskService } from '@/lib/services/TaskService';
import { PRIORITY_RANK, daysOld } from '@/lib/ui/labels';
import type { Task } from '@/lib/models/task';
import {
  prioritizationResultSchema,
  type AgentRunResult,
  type AgentStep,
  type PrioritizationResult,
} from './types';

const TWO_DAYS = 2 * 86_400_000;

function scoreTask(t: Task, now: number): number {
  const pr = PRIORITY_RANK[t.priority];
  const ageBoost = Math.min(daysOld(t.createdAt, now) * 0.15, 1.5);
  const statusW = t.status === 'in-progress' ? 1.4 : t.status === 'todo' ? 1.0 : 0;
  const stale = t.status === 'in-progress' && now - t.updatedAt > TWO_DAYS ? 0.6 : 0;
  return pr * statusW + ageBoost + stale;
}

export class PrioritizationAgent {
  constructor(
    private readonly llm: LLMClient,
    private readonly tasks: TaskService,
  ) {}

  async run(): Promise<AgentRunResult<PrioritizationResult>> {
    const all = await this.tasks.list();
    const now = Date.now();
    const open = all.filter((t) => t.status !== 'done');
    const wip = open.filter((t) => t.status === 'in-progress');
    const stale = wip.filter((t) => now - t.updatedAt > TWO_DAYS);

    const steps: AgentStep[] = [
      { kind: 'thought', text: `Scanning ${all.length} tasks across all statuses…` },
      { kind: 'thought', text: `Filtering out ${all.length - open.length} done task(s).` },
      { kind: 'thought', text: `${open.length} open. Computing weighted score: priority × status × age-debt.` },
    ];
    if (wip.length >= 3) {
      steps.push({
        kind: 'warn',
        text: `${wip.length} tasks already in-progress — that's high WIP. Boosting score on stale ones.`,
      });
    }
    if (stale.length > 0) {
      steps.push({
        kind: 'thought',
        text: `Found ${stale.length} stale in-progress task(s) (no update in 2+ days). These get priority over fresh todos.`,
      });
    }

    const ranked = [...open].sort((a, b) => scoreTask(b, now) - scoreTask(a, now)).slice(0, 4);
    steps.push({ kind: 'thought', text: 'Top 4 ranked. Generating per-item rationale…' });

    const recs = ranked.map((t, i) => {
      const reasons: string[] = [];
      if (t.priority === 'high') reasons.push('high priority');
      if (t.status === 'in-progress') reasons.push('already in-flight');
      const age = daysOld(t.createdAt, now);
      if (age >= 5) reasons.push(`open ${age}d`);
      if (t.status === 'in-progress' && now - t.updatedAt > TWO_DAYS) reasons.push('stalled in-progress');
      if (reasons.length === 0) reasons.push('next in queue');
      return { taskId: t.id, rank: i + 1, reasons };
    });

    const result = prioritizationResultSchema.parse({ recs });
    return { provider: this.llm.providerName, steps, result };
  }
}
