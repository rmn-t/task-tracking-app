import { SeedService } from '@/lib/server/tasks/SeedService';
import { handle } from '../_lib/handle';

export const POST = handle(async () => new SeedService().reset());
