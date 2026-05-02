import { HttpClient } from './HttpClient';
import type {
  AgentRunResult,
  DecompositionResult,
  PrioritizationResult,
  StatusUpdateResult,
} from '@/lib/shared/agents/types';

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
}
