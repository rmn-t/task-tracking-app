import { getTaskService } from '@/lib/services/factory';
import { CURRENT_USER_ID, USERS, findUser } from '@/lib/models/user';
import { AppShell } from '@/components/AppShell';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const tasks = await getTaskService().list();
  const currentUser = findUser(CURRENT_USER_ID)!;
  return <AppShell initialTasks={tasks} users={USERS} currentUser={currentUser} />;
}
