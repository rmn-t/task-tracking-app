import 'server-only';

import { LLMError } from '@/lib/shared/errors';
import type { LLMClient } from '@/lib/server/llm/LLMClient';
import { TaskService } from '@/lib/server/tasks/TaskService';
import { zodToJsonSchema } from './runtime/zodToJsonSchema';
import {
  decompositionResultSchema,
  type AgentRunResult,
  type AgentStep,
  type DecompositionResult,
} from '@/lib/shared/agents/types';

const DECOMPOSE_SYSTEM_PROMPT = `You are DECOMPOSE-AGENT — you break engineering tasks into actionable subtasks.

You receive a task's title, description, and (optionally) a Q&A appendix from a previous round.

Decision:
- If the task is concrete enough to break down well — return kind: "subtasks" with 3-6 short,
  imperative subtasks that together complete the task. Each subtask is one clear action.
- If the task is too vague to decompose well AND no Q&A is attached — return kind: "questions"
  with 2-3 specific clarifying questions. Don't ask generic questions ("what's the deadline?");
  ask things grounded in the actual title/description.
- If Q&A is attached, you MUST return kind: "subtasks". Use the answers to ground them.

Subtask titles: imperative voice, no leading bullet, 4-12 words. No fluff.`;

export class DecompositionAgent {
  constructor(
    private readonly llm: LLMClient,
    private readonly tasks: TaskService,
  ) {}

  async run(taskId: string, answers?: string[]): Promise<AgentRunResult<DecompositionResult>> {
    const task = await this.tasks.get(taskId);
    const steps: AgentStep[] = [
      { kind: 'thought', text: `Reading ${task.id}: "${task.title}"` },
    ];

    const qaSection = formatQA(task.description, answers);
    if (qaSection.qaAttached) {
      steps.push({
        kind: 'thought',
        text: `Incorporating ${qaSection.qaCount} clarification(s).`,
      });
    } else {
      steps.push({
        kind: 'thought',
        text: 'Deciding whether the description is concrete enough to decompose.',
      });
    }

    const userMessage = buildUserMessage(task.title, task.description, answers);
    const result = await this.callLLM(userMessage);

    if (result.kind === 'questions' && qaSection.qaAttached) {
      steps.push({
        kind: 'warn',
        text: 'Model asked for clarification despite Q&A attached — retrying with stronger guidance.',
      });
      const retried = await this.callLLM(`${userMessage}\n\nReturn kind: "subtasks". Do not ask further questions.`);
      if (retried.kind === 'questions') {
        throw new LLMError('decompose-agent kept asking questions despite Q&A attached');
      }
      steps.push({ kind: 'thought', text: `Drafted ${retried.subtasks.length} subtasks.` });
      return { provider: this.llm.providerName, steps, result: retried };
    }

    if (result.kind === 'questions') {
      steps.push({
        kind: 'question',
        text: `Posting ${result.questions.length} clarifying question(s) back.`,
      });
    } else {
      steps.push({ kind: 'thought', text: `Drafted ${result.subtasks.length} subtasks.` });
    }

    return { provider: this.llm.providerName, steps, result };
  }

  private async callLLM(userMessage: string): Promise<DecompositionResult> {
    const r = await this.llm.chat({
      messages: [
        { role: 'system', content: DECOMPOSE_SYSTEM_PROMPT },
        { role: 'user', content: userMessage },
      ],
      responseFormat: {
        type: 'json_schema',
        name: 'decompose',
        // OpenAI strict json_schema requires the root to be type: "object";
        // DecompositionResult is a discriminated union, so wrap it in a
        // `result` envelope and unwrap below. (oneOf → anyOf rewriting
        // happens inside zodToJsonSchema.)
        schema: {
          type: 'object',
          properties: { result: zodToJsonSchema(decompositionResultSchema) },
          required: ['result'],
          additionalProperties: false,
        },
      },
    });
    let parsed: unknown;
    try {
      parsed = JSON.parse(r.content);
    } catch (err) {
      throw new LLMError('decompose-agent returned non-JSON content', err);
    }
    const inner = (parsed as { result?: unknown })?.result;
    const validated = decompositionResultSchema.safeParse(inner);
    if (!validated.success) {
      throw new LLMError(
        `decompose-agent output failed schema validation: ${validated.error.message}`,
      );
    }
    return validated.data;
  }
}

function formatQA(description: string, answers?: string[]): { qaAttached: boolean; qaCount: number } {
  if (!answers) return { qaAttached: false, qaCount: 0 };
  const real = answers.filter((a) => a && a.trim().length > 0);
  return { qaAttached: real.length > 0, qaCount: real.length };
}

function buildUserMessage(title: string, description: string, answers?: string[]): string {
  const lines = [`Task title: ${title}`, `Description: ${description || '(empty)'}`];
  if (answers && answers.length > 0) {
    const real = answers.filter((a) => a && a.trim().length > 0);
    if (real.length > 0) {
      lines.push('', 'User answers to prior clarifying questions:');
      real.forEach((a, i) => lines.push(`${i + 1}. ${a}`));
    }
  }
  return lines.join('\n');
}
