import 'server-only';
import { TaskRepository, type TaskListOptions } from '@/lib/repositories/TaskRepository';
import {
  createTaskSchema,
  updateTaskSchema,
  type CreateTaskInput,
  type UpdateTaskInput,
  type Task,
} from '@/lib/models/task';
import { NotFoundError, ValidationError } from '@/lib/errors';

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
    const parsed = createTaskSchema.safeParse(input);
    if (!parsed.success) throw new ValidationError(parsed.error.message);

    const id = await this.repo.nextId();
    const now = Date.now();
    return this.repo.insert({
      id,
      ...parsed.data,
      assigneeId: parsed.data.assigneeId ?? null,
      createdAt: now,
      updatedAt: now,
      statusChangedAt: now,
    });
  }

  async update(id: string, input: UpdateTaskInput): Promise<Task> {
    const parsed = updateTaskSchema.safeParse(input);
    if (!parsed.success) throw new ValidationError(parsed.error.message);

    // todo: conditional update if possible to avoid 2 calls
    const patch: Partial<Task> = { ...parsed.data };
    if (parsed.data.status !== undefined) {
      const existing = await this.repo.findById(id);
      if (!existing) throw new NotFoundError(`Task ${id} not found`);
      if (existing.status !== parsed.data.status) {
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

  stats() {
    return this.repo.stats();
  }
}
