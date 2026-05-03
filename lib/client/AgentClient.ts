import { HttpClient } from './HttpClient';
import type {
  AgentRunResult,
  DecompositionResult,
  OrganizeProposal,
  OrganizeResult,
  PrioritizationResult,
  StatusUpdateResult,
} from '@/lib/shared/agents/types';
import type { Task } from '@/lib/shared/models/task';

export interface OrganizeApplyOutcome {
  taskId: string;
  ok: boolean;
  error: string | null;
  task: Task | null;
}

export interface OrganizeApplyResponse {
  results: OrganizeApplyOutcome[];
}

export class AgentClient extends HttpClient {
  prioritize = () =>
    this.request<AgentRunResult<PrioritizationResult>>('/agents/prioritize', {
      method: 'POST',
    });

  decompose = (taskId: string, answers?: string[]) =>
    this.request<AgentRunResult<DecompositionResult>>('/agents/decompose', {
      method: 'POST',
      json: { taskId, answers },
    });

  statusUpdate = (userId: string) =>
    this.request<AgentRunResult<StatusUpdateResult>>('/agents/status-update', {
      method: 'POST',
      json: { userId },
    });

  organizePlan = (prompt: string) =>
    this.request<AgentRunResult<OrganizeResult>>('/agents/organize/plan', {
      method: 'POST',
      json: { prompt },
    });

  organizeApply = (proposals: OrganizeProposal[]) =>
    this.request<OrganizeApplyResponse>('/agents/organize/apply', {
      method: 'POST',
      json: { proposals },
    });
}
