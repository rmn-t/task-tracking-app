import 'server-only';

import type { LLMClient } from '@/lib/server/llm/LLMClient';
import { TaskService } from '@/lib/server/tasks/TaskService';
import { runAgentLoop } from './runAgentLoop';
import { buildToolRegistry, type ToolRegistry } from './toolRegistry';
import type { AgentDefinition, AgentEvent } from './types';
import type { AgentRunResult, AgentStep } from '@/lib/shared/agents/types';

/**
 * Base class for loop-based agents, subclasses need agent definition and use invoke for executing the loop.
 */
export abstract class LoopAgent<TInput, TResult> {
  protected readonly registry: ToolRegistry;

  constructor(
    protected readonly llm: LLMClient,
    service: TaskService,
    protected readonly definition: AgentDefinition<TInput, TResult>,
  ) {
    this.registry = buildToolRegistry({ service });
  }

  protected async invoke(input: TInput): Promise<AgentRunResult<TResult>> {
    const out = await runAgentLoop({
      llm: this.llm,
      registry: this.registry,
      definition: this.definition,
      input,
    });
    return {
      provider: this.llm.providerName,
      steps: this.eventsToSteps(out.events),
      result: out.result,
    };
  }

  /** Map runtime tool-call events to UI-facing trace steps. `final` events are dropped since it's not a step. */
  protected eventsToSteps(events: AgentEvent<TResult>[]): AgentStep[] {
    const steps: AgentStep[] = [];
    for (const e of events) {
      if (e.type === 'tool_call') {
        steps.push({ kind: 'tool_call', tool: e.name, text: `${e.name}(${e.argsLabel})` });
      } else if (e.type === 'tool_result') {
        steps.push({ kind: 'tool_result', tool: e.name, text: `→ ${e.summary}` });
      }
    }
    return steps;
  }
}
