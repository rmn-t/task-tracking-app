import { TaskService } from '@/lib/services/TaskService';
import { TaskList } from '@/components/tasks/TaskList';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const service = new TaskService();
  const [tasks, stats] = await Promise.all([service.list(), service.stats()]);

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-10">
      <header className="mb-8">
        <h1 className="text-2xl font-semibold tracking-tight">DevLog</h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          {stats.total} total · {stats.todo} todo · {stats.inProgress} in progress · {stats.done} done
        </p>
      </header>

      <TaskList tasks={tasks} />

      <footer className="mt-10 text-xs text-zinc-400">
        Smoke-check baseline · UI polish + AI features land in the next session.
      </footer>
    </main>
  );
}
