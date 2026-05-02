import 'server-only';
import { TaskRepository } from '@/lib/repositories/TaskRepository';
import { getDb, type DB } from '@/lib/db/client';
import { runSeed } from '@/lib/db/seed';

export class SeedService {
  constructor(
    private readonly repo: TaskRepository = new TaskRepository(),
    private readonly db: DB = getDb(),
  ) {}

  async reset(): Promise<{ inserted: number }> {
    await this.repo.deleteAll();
    return runSeed(this.db);
  }
}
