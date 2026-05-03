import { HttpClient } from './HttpClient';
import type {
  AgentRunResult,
  DecompositionResult,
  OrganizeApplyResponse,
  OrganizeProposal,
  OrganizeResult,
  PrioritizationResult,
  StatusUpdateResult,
} from '@/lib/shared/agents/types';

export class AgentClient extends HttpClient {
  prioritize = (userId: string) =>
    this.request<AgentRunResult<PrioritizationResult>>('/agents/prioritize', {
      method: 'POST',
      json: { userId },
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

  organizePlan = (prompt: string, userId: string) =>
    this.request<AgentRunResult<OrganizeResult>>('/agents/organize/plan', {
      method: 'POST',
      json: { prompt, userId },
    });

  organizeApply = (proposals: OrganizeProposal[]) =>
    this.request<OrganizeApplyResponse>('/agents/organize/apply', {
      method: 'POST',
      json: { proposals },
    });
}
