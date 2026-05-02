import { getTaskService } from '@/lib/server/tasks/factory';
import { createTaskSchema } from '@/lib/shared/models/task';
import { handle } from '../_lib/handle';

export const GET = handle(async () => getTaskService().list());

export const POST = handle(async (req) => {
  const input = createTaskSchema.parse(await req.json());
  const created = await getTaskService().create(input);
  return Response.json(created, { status: 201 });
});
