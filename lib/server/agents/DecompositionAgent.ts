import 'server-only';

import { z } from 'zod';
import type { LLMClient } from '@/lib/server/llm/LLMClient';
import { TaskService } from '@/lib/server/tasks/TaskService';
import { LoopAgent } from './runtime/LoopAgent';
import type { AgentDefinition } from './runtime/types';
import {
  decompositionResultSchema,
  type AgentRunResult,
  type DecompositionResult,
} from '@/lib/shared/agents/types';

// OpenAI strict json_schema requires the root to be `type: "object"`, but
// DecompositionResult is a discriminated union. Wrap it in a `payload` envelope
// for the wire format and unwrap inside `run()`.
const envelopeSchema = z.object({ payload: decompositionResultSchema });
type Envelope = z.infer<typeof envelopeSchema>;

const SYSTEM_PROMPT = `You are DECOMPOSE-AGENT — you break engineering tasks into actionable subtasks.

You receive a taskId. First, call get_task with that id to read the task's title, description, and any prior subtasks. Then decide:

- If the task is concrete enough to break down well — return kind: "subtasks" with 3-6 short, imperative subtasks that together complete the task. Each subtask is one clear action.
- If the task is too vague to decompose well AND no clarifying answers are attached — return kind: "questions" with 2-3 specific clarifying questions. Don't ask generic questions ("what's the deadline?"); ask things grounded in the actual title/description.
- If clarifying answers ARE attached in the user message, you MUST return kind: "subtasks". Use the answers to ground them. Do not ask further questions.

Subtask titles: imperative voice, no leading bullet, 4-12 words. No fluff.`;

interface DecompositionInput {
  taskId: string;
  answers?: string[];
}

const definition: AgentDefinition<DecompositionInput, Envelope> = {
  name: 'decompose',
  systemPrompt: SYSTEM_PROMPT,
  outputSchema: envelopeSchema,
  enabledTools: ['get_task'],
  buildUserMessage: ({ taskId, answers }) => {
    const filledAnswers = answers?.filter((a) => a && a.trim().length > 0) ?? [];
    const lines = [
      `Decompose the task with id: ${taskId}.`,
      'Call get_task first to read it, then decide.',
    ];
    if (filledAnswers.length > 0) {
      lines.push(
        '',
        'The user has provided clarifying answers below. You MUST return kind: "subtasks" — do not ask further questions. Use the answers to ground the decomposition.',
        'User answers:',
        ...filledAnswers.map((a, i) => `${i + 1}. ${a}`),
      );
    }
    return lines.join('\n');
  },
};

export class DecompositionAgent extends LoopAgent<DecompositionInput, Envelope> {
  constructor(llm: LLMClient, service: TaskService) {
    super(llm, service, definition);
  }

  async run(taskId: string, answers?: string[]): Promise<AgentRunResult<DecompositionResult>> {
    const out = await this.invoke({ taskId, answers });
    // forced, OpenAI requires the JSON-schema root to be an object, but our schema is a union due to different flows — so we wrapped it in { payload } and strip that wrapper here.
    return {
      provider: out.provider,
      steps: out.steps,
      result: out.result.payload,
    };
  }
}
