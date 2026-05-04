import { getDb } from '@/lib/server/db/client';
import { runSeed } from '@/lib/server/tasks/seed';

const db = getDb();
const result = runSeed(db);
console.log(`[seed] inserted ${result.inserted} tasks`);
process.exit(0);
