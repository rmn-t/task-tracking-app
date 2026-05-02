import 'server-only';
import { and, asc, desc, eq, gt, lt, sql, type SQL } from 'drizzle-orm';
import { tasks } from '@/lib/server/db/schema';
import { TASK_PRIORITIES, type Task, type TaskStatus, type TaskPriority } from '@/lib/shared/models/task';
import { getDb, type DB } from '@/lib/server/db/client';

export interface TaskFilter {
  status?: TaskStatus | 'all';
  priority?: TaskPriority | 'all';
  assigneeId?: string | 'all';
  /** Tasks whose status changed within the last N ms — "what's been moving recently". */
  sinceMs?: number;
  /** Tasks whose status hasn't changed for at least N ms — "what's been stuck". */
  staleForMs?: number;
}

export type SortKey = 'priority' | 'createdAt' | 'updatedAt' | 'status';
export type SortDir = 'asc' | 'desc';

export interface TaskListOptions {
  filter?: TaskFilter;
  sort?: { key: SortKey; dir: SortDir };
}

const PRIORITY_RANK: Record<TaskPriority, number> = {
  low: 1,
  medium: 2,
  high: 3,
};

const PRIORITY_RANK_SQL = sql`CASE ${tasks.priority} ${sql.join(
  TASK_PRIORITIES.map((p) => sql`WHEN ${p} THEN ${PRIORITY_RANK[p]}`),
  sql` `,
)} END`;

export class TaskRepository {
  constructor(private readonly db: DB = getDb()) {}

  async list(opts: TaskListOptions = {}): Promise<Task[]> {
    const where = this.buildWhere(opts.filter);
    const orderBy = this.buildOrderBy(opts.sort);
    const query = this.db.select().from(tasks);
    const filtered = where ? query.where(where) : query;
    return filtered.orderBy(...orderBy).all();
  }

  async findById(id: string): Promise<Task | null> {
    const row = this.db.select().from(tasks).where(eq(tasks.id, id)).get();
    return row ?? null;
  }

  async insert(task: Task): Promise<Task> {
    return this.db.insert(tasks).values(task).returning().get();
  }

  async update(id: string, patch: Partial<Task>): Promise<Task | null> {
    const row = this.db
      .update(tasks)
      .set({ ...patch, updatedAt: Date.now() })
      .where(eq(tasks.id, id))
      .returning()
      .get();
    return row ?? null;
  }

  async delete(id: string): Promise<boolean> {
    const result = this.db.delete(tasks).where(eq(tasks.id, id)).run();
    return result.changes > 0;
  }

  async deleteAll(): Promise<void> {
    this.db.delete(tasks).run();
  }

  // todo: review this, looks strange
  async nextId(): Promise<string> {
    const rows = this.db.select({ id: tasks.id }).from(tasks).all();
    const max = rows.reduce((m, { id }) => {
      const n = parseInt((id.match(/\d+/) ?? ['0'])[0], 10);
      return n > m ? n : m;
    }, 0);
    return `DEV-${max + 1}`;
  }

  async stats(): Promise<{ total: number; todo: number; inProgress: number; done: number }> {
    const all = this.db.select({ status: tasks.status }).from(tasks).all();
    return {
      total: all.length,
      todo: all.filter((t) => t.status === 'todo').length,
      inProgress: all.filter((t) => t.status === 'in-progress').length,
      done: all.filter((t) => t.status === 'done').length,
    };
  }

  private buildWhere(filter?: TaskFilter): SQL | undefined {
    if (!filter) return undefined;
    const clauses: SQL[] = [];
    if (filter.status && filter.status !== 'all') clauses.push(eq(tasks.status, filter.status));
    if (filter.priority && filter.priority !== 'all') clauses.push(eq(tasks.priority, filter.priority));
    if (filter.assigneeId && filter.assigneeId !== 'all') clauses.push(eq(tasks.assigneeId, filter.assigneeId));
    if (filter.sinceMs !== undefined && filter.sinceMs > 0) {
      clauses.push(gt(tasks.statusChangedAt, Date.now() - filter.sinceMs));
    }
    if (filter.staleForMs !== undefined && filter.staleForMs > 0) {
      clauses.push(lt(tasks.statusChangedAt, Date.now() - filter.staleForMs));
    }
    if (clauses.length === 0) return undefined;
    return clauses.length === 1 ? clauses[0] : and(...clauses);
  }

  private buildOrderBy(sort?: { key: SortKey; dir: SortDir }) {
    const direction = (sort?.dir ?? 'desc') === 'asc' ? asc : desc;

    switch (sort?.key) {
      case 'priority':
        return [direction(PRIORITY_RANK_SQL), desc(tasks.createdAt)];
      case 'createdAt':
        return [direction(tasks.createdAt)];
      case 'updatedAt':
        return [direction(tasks.updatedAt)];
      case 'status':
        return [direction(tasks.status), desc(tasks.createdAt)];
      default:
        return [desc(PRIORITY_RANK_SQL), desc(tasks.createdAt)];
    }
  }
}
