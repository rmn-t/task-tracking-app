import 'server-only';
import { TaskRepository, type TaskListOptions } from '@/lib/server/tasks/TaskRepository';
import {
  type CreateTaskInput,
  type UpdateTaskInput,
  type Task,
} from '@/lib/shared/models/task';
import type { OrganizeApplyOutcome, OrganizeProposal } from '@/lib/shared/agents/types';
import { NotFoundError, ValidationError } from '@/lib/shared/errors';

export class TaskService {
  constructor(private readonly repo: TaskRepository = new TaskRepository()) {}

  list(opts: TaskListOptions = {}): Promise<Task[]> {
    return this.repo.list(opts);
  }

  async get(id: string): Promise<Task> {
    const task = await this.repo.findById(id);
    if (!task) throw new NotFoundError(`Task ${id} not found`);
    return task;
  }

  async create(input: CreateTaskInput): Promise<Task> {
    const id = await this.repo.nextId();
    const now = Date.now();
    return this.repo.insert({
      id,
      ...input,
      assigneeId: input.assigneeId ?? null,
      createdAt: now,
      updatedAt: now,
      statusChangedAt: now,
    });
  }

  async update(id: string, input: UpdateTaskInput): Promise<Task> {
    // todo: conditional update if possible to avoid 2 calls
    const patch: Partial<Task> = { ...input };
    if (input.status !== undefined) {
      const existing = await this.repo.findById(id);
      if (!existing) throw new NotFoundError(`Task ${id} not found`);
      if (existing.status !== input.status) {
        patch.statusChangedAt = Date.now();
      }
    }

    const updated = await this.repo.update(id, patch);
    if (!updated) throw new NotFoundError(`Task ${id} not found`);
    return updated;
  }

  async delete(id: string): Promise<void> {
    const ok = await this.repo.delete(id);
    if (!ok) throw new NotFoundError(`Task ${id} not found`);
  }

  async addSubtasks(id: string, titles: string[]): Promise<Task> {
    const task = await this.get(id);
    const cleaned = titles.map((t) => t.trim()).filter(Boolean);
    if (cleaned.length === 0) {
      throw new ValidationError('No valid subtask titles provided');
    }
    const stamp = Date.now();
    const newSubs = cleaned.map((title, i) => ({
      id: `ai-${stamp}-${i}`,
      title,
      done: false,
    }));
    return this.update(id, { subtasks: [...task.subtasks, ...newSubs] });
  }

  async toggleSubtask(id: string, subtaskId: string): Promise<Task> {
    const task = await this.get(id);
    if (!task.subtasks.some((s) => s.id === subtaskId)) {
      throw new NotFoundError(`Subtask ${subtaskId} not found`);
    }
    const subtasks = task.subtasks.map((s) =>
      s.id === subtaskId ? { ...s, done: !s.done } : s,
    );
    return this.update(id, { subtasks });
  }

  stats() {
    return this.repo.stats();
  }

  /**
   * Applies all proposed updates individually, intentionally not as transaction, so we can 
   * report to UI that some of the updates failed. Rolling back 20 changes due to 1 failed
   * update wouldn't make much sense.
   */
  async applyPatches(proposals: OrganizeProposal[]): Promise<OrganizeApplyOutcome[]> {
    const results: OrganizeApplyOutcome[] = [];
    for (const proposal of proposals) {
      try {
        const { patch } = proposal;
        const update: UpdateTaskInput = {};
        if (patch.status !== null) update.status = patch.status;
        if (patch.priority !== null) update.priority = patch.priority;
        if (patch.title !== null) update.title = patch.title;
        const append = patch.descriptionAppend?.trim() ?? '';
        if (append.length > 0) {
          const existing = await this.get(proposal.taskId);
          update.description = existing.description.trim().length > 0
            ? `${existing.description}\n\n${append}`
            : append;
        }
        const task = await this.update(proposal.taskId, update);
        results.push({ taskId: proposal.taskId, error: null, task });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error';
        results.push({ taskId: proposal.taskId, error: message, task: null });
      }
    }
    return results;
  }
}
