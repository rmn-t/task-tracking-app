import { getDb } from '@/lib/db/client';
import { runSeed } from '@/lib/db/seed';

const db = getDb();
const result = runSeed(db);
console.log(`[seed] inserted ${result.inserted} tasks`);
process.exit(0);
