import 'server-only';
import { and, asc, desc, eq, gt, lt, sql, type SQL } from 'drizzle-orm';
import { tasks } from '@/lib/server/db/schema';
import { STATUSES, TASK_PRIORITIES, TASK_PRIORITY_META, type Task, type TaskStatus, type TaskPriority } from '@/lib/shared/models/task';
import { getDb, type DB } from '@/lib/server/db/client';

export interface TaskFilter {
  status?: TaskStatus;
  priority?: TaskPriority;
  assigneeId?: string;
  /** Tasks whose status changed within the last N ms, basically which statuses were recently updated */
  statusChangedWithinMs?: number;
  /** Tasks whose status hasn't changed for at least N ms, basically whats stuck */
  statusUnchangedForMs?: number;
}

export type SortKey = 'priority' | 'createdAt' | 'updatedAt' | 'status';
export type SortDir = 'asc' | 'desc';

export interface TaskListOptions {
  filter?: TaskFilter;
  sort?: { key: SortKey; dir: SortDir };
}

const PRIORITY_RANK_SQL = sql`CASE ${tasks.priority} ${sql.join(
  TASK_PRIORITIES.map((p) => sql`WHEN ${p} THEN ${TASK_PRIORITY_META[p].rank}`),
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

  // todo: Used this to create user friendly IDs like "DEV-123", there is probably a better approach. Also, might be better to just use UUIDS or integer ids 
  async nextId(): Promise<string> {
    const rows = this.db.select({ id: tasks.id }).from(tasks).all();
    const max = rows.reduce((m, { id }) => {
      const n = parseInt((id.match(/\d+/) ?? ['0'])[0], 10);
      return n > m ? n : m;
    }, 0);
    return `DEV-${max + 1}`;
  }

  async stats(): Promise<{ total: number; todo: number; inProgress: number; done: number }> {
    const rows = this.db
      .select({ status: tasks.status, count: sql<number>`count(*)` })
      .from(tasks)
      .groupBy(tasks.status)
      .all();
    const out = { total: 0, todo: 0, inProgress: 0, done: 0 };
    for (const { status, count } of rows) {
      out.total += count;
      if (status === STATUSES.TODO) out.todo = count;
      else if (status === STATUSES.IN_PROGRESS) out.inProgress = count;
      else if (status === STATUSES.DONE) out.done = count;
    }
    return out;
  }

  private buildWhere(filter?: TaskFilter): SQL | undefined {
    if (!filter) return undefined;
    const clauses: SQL[] = [];
    if (filter.status) clauses.push(eq(tasks.status, filter.status));
    if (filter.priority) clauses.push(eq(tasks.priority, filter.priority));
    if (filter.assigneeId) clauses.push(eq(tasks.assigneeId, filter.assigneeId));
    if (filter.statusChangedWithinMs !== undefined && filter.statusChangedWithinMs > 0) {
      clauses.push(gt(tasks.statusChangedAt, Date.now() - filter.statusChangedWithinMs));
    }
    if (filter.statusUnchangedForMs !== undefined && filter.statusUnchangedForMs > 0) {
      clauses.push(lt(tasks.statusChangedAt, Date.now() - filter.statusUnchangedForMs));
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
