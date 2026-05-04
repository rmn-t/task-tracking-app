import { getTaskService } from '@/lib/server/tasks/factory';
import { isAIAvailable } from '@/lib/server/llm/factory';
import { CURRENT_USER_ID, USERS } from '@/lib/shared/models/user';
import { AppShell } from '@/components/AppShell';

// Opts the home page out of static prerender. Without this, Next 16 caches the
// build-time DB snapshot — page reloads then show stale data because mutations
// go through /api/* and we no longer call `revalidatePath('/')`.
export const dynamic = 'force-dynamic';

export default async function HomePage() {
  // RSC reads the service directly — same trust boundary as a route handler;
  // routing the initial fetch through /api/tasks would be a wasteful self-roundtrip.
  // Client mutations and refetches go through `lib/client` (HTTP).
  const tasks = await getTaskService().list();
  const currentUser = USERS.find((u) => u.id === CURRENT_USER_ID) ?? USERS[0];
  return (
    <AppShell
      initialTasks={tasks}
      users={USERS}
      currentUser={currentUser}
      aiAvailable={isAIAvailable()}
    />
  );
}
