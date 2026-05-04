import { z } from 'zod';

export const STATUSES = {
  TODO: 'todo',
  IN_PROGRESS: 'in-progress',
  DONE: 'done',
} as const;

export const PRIORITIES = {
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
} as const;

export type TaskStatus = (typeof STATUSES)[keyof typeof STATUSES];
export type TaskPriority = (typeof PRIORITIES)[keyof typeof PRIORITIES];

// Verbosity to satisfy both zod / drizzle
export const TASK_STATUSES = Object.values(STATUSES) as unknown as readonly [TaskStatus, ...TaskStatus[]];
export const TASK_PRIORITIES = Object.values(PRIORITIES) as unknown as readonly [TaskPriority, ...TaskPriority[]];

export const taskStatusSchema = z.enum(TASK_STATUSES);
export const taskPrioritySchema = z.enum(TASK_PRIORITIES);

export const TASK_STATUS_META: Record<TaskStatus, { label: string; rank: number }> = {
  [STATUSES.TODO]: { label: 'Todo', rank: 0 },
  [STATUSES.IN_PROGRESS]: { label: 'In progress', rank: 1 },
  [STATUSES.DONE]: { label: 'Done', rank: 2 },
};

export const TASK_PRIORITY_META: Record<TaskPriority, { label: string; rank: number }> = {
  [PRIORITIES.LOW]: { label: 'Low', rank: 1 },
  [PRIORITIES.MEDIUM]: { label: 'Medium', rank: 2 },
  [PRIORITIES.HIGH]: { label: 'High', rank: 3 },
};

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
  assigneeId: z.string().nullable(),
  subtasks: z.array(subtaskSchema),
  // All task timestamps are unix epoch milliseconds
  createdAt: z.number(),
  updatedAt: z.number(),
  statusChangedAt: z.number(),
});

export const createTaskSchema = taskSchema
  .omit({ id: true, createdAt: true, updatedAt: true, statusChangedAt: true })
  .extend({
    description: z.string().max(4000).default(''),
    status: taskStatusSchema.default(STATUSES.TODO),
    priority: taskPrioritySchema.default(PRIORITIES.MEDIUM),
    assigneeId: z.string().nullable().optional(),
    subtasks: z.array(subtaskSchema).default([]),
  });

// Derived from `taskSchema`, to avoid in defaults for any field the client didn't send and overwrite DB columns.
export const updateTaskSchema = taskSchema
  .omit({ id: true, createdAt: true, updatedAt: true, statusChangedAt: true })
  .partial();

export type Subtask = z.infer<typeof subtaskSchema>;
export type Task = z.infer<typeof taskSchema>;
export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
