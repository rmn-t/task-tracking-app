import type { Task } from '@/lib/models/task';
import { findUser } from '@/lib/models/user';
import { AssigneeAvatar } from '@/components/AssigneeAvatar';
import { StatusBadge, PriorityBadge } from '@/components/tasks/task-badges';

export function TaskListItem({ task }: { task: Task }) {
  const assignee = findUser(task.assigneeId);
  const subtaskCount = task.subtasks?.length ?? 0;
  const subtaskDone = task.subtasks?.filter((s) => s.done).length ?? 0;

  return (
    <li className="flex items-start gap-4 px-5 py-4">
      <span className="mt-1 font-mono text-xs text-zinc-400">{task.id}</span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="truncate text-sm font-medium">{task.title}</span>
          <StatusBadge status={task.status} />
          <PriorityBadge priority={task.priority} />
          {subtaskCount > 0 && (
            <span className="text-[11px] text-zinc-500">
              {subtaskDone}/{subtaskCount} subtasks
            </span>
          )}
        </div>
        {task.description && (
          <p className="mt-1 line-clamp-2 text-sm text-zinc-600 dark:text-zinc-400">{task.description}</p>
        )}
      </div>
      {assignee && <AssigneeAvatar user={assignee} />}
    </li>
  );
}
