import { tasks } from '@/lib/server/db/schema';
import type { DB } from '@/lib/server/db/client';
import { SEED_TASKS } from './seed-data';

export function runSeed(db: DB): { inserted: number } {
  return db.transaction((tx) => {
    let inserted = 0;
    for (const task of SEED_TASKS) {
      tx.insert(tasks).values(task).onConflictDoNothing().run();
      inserted++;
    }
    return { inserted };
  });
}
