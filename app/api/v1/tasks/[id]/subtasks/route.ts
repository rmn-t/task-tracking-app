import { z } from 'zod';
import { getTaskService } from '@/lib/server/tasks/factory';
import { handle } from '../../../_lib/handle';

const addSubtasksSchema = z.object({
  titles: z.array(z.string().min(1).max(200)).min(1),
});

const toggleSubtaskSchema = z.object({
  subtaskId: z.string().min(1),
});

interface Ctx {
  params: Promise<{ id: string }>;
}

export const POST = handle<Ctx>(async (req, { params }) => {
  const { id } = await params;
  const { titles } = addSubtasksSchema.parse(await req.json());
  return getTaskService().addSubtasks(id, titles);
});

export const PATCH = handle<Ctx>(async (req, { params }) => {
  const { id } = await params;
  const { subtaskId } = toggleSubtaskSchema.parse(await req.json());
  return getTaskService().toggleSubtask(id, subtaskId);
});
