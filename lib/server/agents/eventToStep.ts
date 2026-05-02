import type { AgentEvent } from './runtime/types';
import type { AgentStep } from '@/lib/shared/agents/types';

/**
 * Map runtime `AgentEvent` stream to UI-facing `AgentStep[]`.
 * `final` events are dropped — the result is what's surfaced separately.
 */
export function eventsToSteps<T>(events: AgentEvent<T>[]): AgentStep[] {
  const steps: AgentStep[] = [];
  for (const e of events) {
    if (e.type === 'tool_call') {
      steps.push({
        kind: 'tool_call',
        tool: e.name,
        text: `${e.name}(${e.argsLabel})`,
      });
    } else if (e.type === 'tool_result') {
      steps.push({
        kind: 'tool_result',
        tool: e.name,
        text: `→ ${e.summary}`,
      });
    }
  }
  return steps;
}
