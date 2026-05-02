'use client';

import { Clock, Layers, Plus } from 'lucide-react';
import type { Task, TaskStatus } from '@/lib/models/task';
import type { User } from '@/lib/models/user';
import { Avatar, PriorityBadge, statusIconFor } from '@/components/ui/primitives';
import { STATUS_LABEL, formatRelative } from '@/lib/ui/labels';

const COLUMNS: TaskStatus[] = ['todo', 'in-progress', 'done'];

const STATUS_ICON_COLOR: Record<TaskStatus, string> = {
  todo: 'var(--muted-foreground)',
  'in-progress': 'oklch(0.55 0.13 240)',
  done: 'oklch(0.55 0.13 155)',
};

export function KanbanView({
  tasks,
  users,
  onOpen,
  onNew,
}: {
  tasks: Task[];
  users: readonly User[];
  onOpen: (id: string) => void;
  onNew: () => void;
}) {
  const userById = new Map(users.map((u) => [u.id, u]));

  return (
    <div className="kanban h-[calc(100vh-240px)]">
      {COLUMNS.map((status) => {
        const StatusIcon = statusIconFor(status);
        const colTasks = tasks.filter((t) => t.status === status);
        return (
          <div key={status} className="kanban-col">
            <div className="kanban-col-header">
              <div className="kanban-col-title">
                <StatusIcon size={14} style={{ color: STATUS_ICON_COLOR[status] }} />
                {STATUS_LABEL[status]}
                <span className="kanban-col-count">{colTasks.length}</span>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-icon btn-sm"
                title="Add task"
                onClick={onNew}
              >
                <Plus size={14} />
              </button>
            </div>
            <div className="kanban-list">
              {colTasks.length === 0 && (
                <div className="text-muted-foreground px-2 py-6 text-center text-xs">
                  No tasks here.
                </div>
              )}
              {colTasks.map((t) => {
                const user = t.assigneeId ? userById.get(t.assigneeId) ?? null : null;
                const subDone = t.subtasks.filter((s) => s.done).length;
                const subTotal = t.subtasks.length;
                return (
                  <div key={t.id} className="kanban-card" onClick={() => onOpen(t.id)}>
                    <div className="mb-2 flex items-center justify-between">
                      <span className="mono text-muted text-[11.5px]">{t.id}</span>
                      <PriorityBadge value={t.priority} />
                    </div>
                    <div className="mb-2 text-[13.5px] font-medium leading-[1.4]">
                      {t.title}
                    </div>
                    <div className="mt-1.5 flex items-center justify-between">
                      <div className="text-muted-foreground flex items-center gap-2.5 text-[11.5px]">
                        {subTotal > 0 && (
                          <span className="inline-flex items-center gap-1">
                            <Layers size={11} />
                            <span className="mono">{subDone}/{subTotal}</span>
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1">
                          <Clock size={11} />
                          {formatRelative(t.updatedAt)}
                        </span>
                      </div>
                      {user && <Avatar user={user} size={20} />}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
