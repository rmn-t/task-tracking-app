'use server';

// todo: rework later, temp file

import { revalidatePath } from 'next/cache';
import { getTaskService } from '@/lib/services/factory';
import {
  createTaskSchema,
  updateTaskSchema,
  type CreateTaskInput,
  type Task,
  type UpdateTaskInput,
} from '@/lib/models/task';
import { runSeed } from '@/lib/db/seed';
import { getDb } from '@/lib/db/client';
import { tasks } from '@/lib/db/schema';
import { fail, ok, type ActionResult } from './result';

export async function createTaskAction(input: CreateTaskInput): Promise<ActionResult<Task>> {
  try {
    const parsed = createTaskSchema.parse(input);
    const created = await getTaskService().create(parsed);
    revalidatePath('/');
    return ok(created);
  } catch (e) {
    return fail(e);
  }
}

export async function updateTaskAction(id: string, patch: UpdateTaskInput): Promise<ActionResult<Task>> {
  try {
    const parsed = updateTaskSchema.parse(patch);
    const updated = await getTaskService().update(id, parsed);
    revalidatePath('/');
    return ok(updated);
  } catch (e) {
    return fail(e);
  }
}

export async function deleteTaskAction(id: string): Promise<ActionResult<{ id: string }>> {
  try {
    await getTaskService().delete(id);
    revalidatePath('/');
    return ok({ id });
  } catch (e) {
    return fail(e);
  }
}

export async function toggleSubtaskAction(taskId: string, subtaskId: string): Promise<ActionResult<Task>> {
  try {
    const svc = getTaskService();
    const task = await svc.get(taskId);
    const next = task.subtasks.map((s) => (s.id === subtaskId ? { ...s, done: !s.done } : s));
    const updated = await svc.update(taskId, { subtasks: next });
    revalidatePath('/');
    return ok(updated);
  } catch (e) {
    return fail(e);
  }
}

export async function addSubtasksAction(taskId: string, titles: string[]): Promise<ActionResult<Task>> {
  try {
    const svc = getTaskService();
    const task = await svc.get(taskId);
    const stamp = Date.now();
    const newSubs = titles
      .map((t) => t.trim())
      .filter(Boolean)
      .map((title, i) => ({ id: `ai-${stamp}-${i}`, title, done: false }));
    const updated = await svc.update(taskId, { subtasks: [...task.subtasks, ...newSubs] });
    revalidatePath('/');
    return ok(updated);
  } catch (e) {
    return fail(e);
  }
}

export async function resetSeedAction(): Promise<ActionResult<{ inserted: number }>> {
  try {
    const db = getDb();
    db.delete(tasks).run();
    const result = runSeed(db);
    revalidatePath('/');
    return ok(result);
  } catch (e) {
    return fail(e);
  }
}
