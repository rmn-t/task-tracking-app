import { sql } from 'drizzle-orm';
import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';
import { PRIORITIES, STATUSES, TASK_STATUSES, TASK_PRIORITIES, type Subtask } from '@/lib/shared/models/task';

export const tasks = sqliteTable('tasks', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  description: text('description').notNull().default(''),
  status: text('status', { enum: TASK_STATUSES }).notNull().default(STATUSES.TODO),
  priority: text('priority', { enum: TASK_PRIORITIES }).notNull().default(PRIORITIES.MEDIUM),
  assigneeId: text('assignee_id'),
  subtasks: text('subtasks', { mode: 'json' })
    .$type<Subtask[]>()
    .notNull()
    .default(sql`'[]'`),
  // All task timestamps are unix epoch milliseconds (matches Date.now()).
  createdAt: integer('created_at').notNull().default(sql`(unixepoch() * 1000)`),
  updatedAt: integer('updated_at').notNull().default(sql`(unixepoch() * 1000)`),
  statusChangedAt: integer('status_changed_at').notNull().default(sql`(unixepoch() * 1000)`),
});
