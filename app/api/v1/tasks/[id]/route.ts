import { getTaskService } from '@/lib/server/tasks/factory';
import { updateTaskSchema } from '@/lib/shared/models/task';
import { handle } from '../../_lib/handle';

interface Ctx {
  params: Promise<{ id: string }>;
}

export const PATCH = handle<Ctx>(async (req, { params }) => {
  const { id } = await params;
  const patch = updateTaskSchema.parse(await req.json());
  return getTaskService().update(id, patch);
});

export const DELETE = handle<Ctx>(async (_req, { params }) => {
  const { id } = await params;
  await getTaskService().delete(id);
  return { id };
});
