import { z } from 'zod';

// todo: create objects?
export const TASK_STATUSES = ['todo', 'in-progress', 'done'] as const;
export const TASK_PRIORITIES = ['low', 'medium', 'high'] as const;

export type TaskStatus = (typeof TASK_STATUSES)[number];
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export const taskStatusSchema = z.enum(TASK_STATUSES);
export const taskPrioritySchema = z.enum(TASK_PRIORITIES);

export const subtaskSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1).max(200),
  done: z.boolean(),
});

export const taskSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1).max(200),
  description: z.string().max(4000),
  status: taskStatusSchema,
  priority: taskPrioritySchema,
  // todo: consider, maybe just drop it
  assigneeId: z.string().nullable(),
  subtasks: z.array(subtaskSchema),
  createdAt: z.number(),
  updatedAt: z.number(),
  statusChangedAt: z.number(),
});

// todo: review fields and defaults
export const createTaskSchema = taskSchema
  .omit({ id: true, createdAt: true, updatedAt: true, statusChangedAt: true })
  .extend({
    description: z.string().max(4000).default(''),
    status: taskStatusSchema.default('todo'),
    priority: taskPrioritySchema.default('medium'),
    assigneeId: z.string().nullable().optional(),
    subtasks: z.array(subtaskSchema).default([]),
  });

// Derived from `taskSchema`, NOT `createTaskSchema` — `partial()` doesn't strip
// `.default(...)`, so building this off `createTaskSchema` would silently fill
// in defaults for any field the client didn't send and overwrite DB columns.
export const updateTaskSchema = taskSchema
  .omit({ id: true, createdAt: true, updatedAt: true, statusChangedAt: true })
  .partial();

export const taskFilterSchema = z.object({
  status: z.union([taskStatusSchema, z.literal('all')]).optional(),
  priority: z.union([taskPrioritySchema, z.literal('all')]).optional(),
  assigneeId: z.union([z.string(), z.literal('all')]).optional(),
});

export type Subtask = z.infer<typeof subtaskSchema>;
export type Task = z.infer<typeof taskSchema>;
export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type TaskFilterInput = z.infer<typeof taskFilterSchema>;
