import { sql } from 'drizzle-orm';
import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';
import { TASK_STATUSES, TASK_PRIORITIES, type Subtask } from '@/lib/shared/models/task';

export const tasks = sqliteTable('tasks', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  description: text('description').notNull().default(''),
  status: text('status', { enum: TASK_STATUSES }).notNull().default('todo'),
  priority: text('priority', { enum: TASK_PRIORITIES }).notNull().default('medium'),
  assigneeId: text('assignee_id'),
  subtasks: text('subtasks', { mode: 'json' })
    .$type<Subtask[]>()
    .notNull()
    .default(sql`'[]'`),
  // todo: review for consistency and might need to change this
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
  statusChangedAt: integer('status_changed_at')
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
});
