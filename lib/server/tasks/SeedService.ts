import 'server-only';
import { tasks } from '@/lib/server/db/schema';
import { getDb, type DB } from '@/lib/server/db/client';
import { runSeed } from '@/lib/server/tasks/seed';

export class SeedService {
  constructor(private readonly db: DB = getDb()) {}

  async reset(): Promise<{ inserted: number }> {
    this.db.delete(tasks).run();
    return runSeed(this.db);
  }
}
