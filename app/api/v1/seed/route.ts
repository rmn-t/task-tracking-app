import { SeedService } from '@/lib/services/SeedService';
import { handle } from '../_lib/handle';

export const POST = handle(async () => new SeedService().reset());
