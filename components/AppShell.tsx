'use client';

import { useCallback, useEffect, useMemo, useState, useTransition } from 'react';
import {
  ArrowUpDown,
  HelpCircle,
  Kanban,
  Layers,
  Plus,
  Search,
  Sparkles,
  Table as TableIcon,
  X,
} from 'lucide-react';
import type { Task, TaskPriority, TaskStatus } from '@/lib/shared/models/task';
import type { User } from '@/lib/shared/models/user';
import { Avatar, Dropdown, DropdownItem, Sheet, Tooltip } from '@/components/ui/primitives';
import { TableView, type SortKey, type SortState } from '@/components/TableView';
import { KanbanView } from '@/components/KanbanView';
import { TaskSheet } from '@/components/TaskSheet';
import { NewTaskDialog } from '@/components/NewTaskDialog';
import { AgentPanel } from '@/components/AgentPanel';
import { TweaksPanel } from '@/components/TweaksPanel';
import { PRIORITY_RANK } from '@/lib/shared/labels';
import { seedClient, taskClient } from '@/lib/client';

type View = 'table' | 'kanban';
type StatusFilter = TaskStatus | 'all';
type PriorityFilter = TaskPriority | 'all';
type AssigneeFilter = string | 'all';

interface AppShellProps {
  initialTasks: Task[];
  users: readonly User[];
  currentUser: User;
  aiAvailable: boolean;
}

export function AppShell({ initialTasks, users, currentUser, aiAvailable }: AppShellProps) {
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [view, setView] = useState<View>('table');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('all');
  const [assigneeFilter, setAssigneeFilter] = useState<AssigneeFilter>('all');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SortState>({ key: 'priority', dir: 'desc' });
  const [openTaskId, setOpenTaskId] = useState<string | null>(null);
  const [openTaskAction, setOpenTaskAction] = useState<'decompose' | null>(null);
  const [agentPanelOpen, setAgentPanelOpen] = useState(false);
  const [newTaskOpen, setNewTaskOpen] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [, startTransition] = useTransition();

  useEffect(() => {
    setTasks(initialTasks);
  }, [initialTasks]);

  const upsertTask = useCallback((next: Task) => {
    setTasks((prev) => {
      const idx = prev.findIndex((t) => t.id === next.id);
      if (idx === -1) return [next, ...prev];
      const copy = [...prev];
      copy[idx] = next;
      return copy;
    });
  }, []);

  const removeTask = useCallback((id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
    setSelected((prev) => prev.filter((x) => x !== id));
    setOpenTaskId((cur) => (cur === id ? null : cur));
  }, []);

  const filtered = useMemo(() => {
    let list = tasks.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
      if (assigneeFilter !== 'all' && t.assigneeId !== assigneeFilter) return false;
      const q = search.trim().toLowerCase();
      if (q) {
        if (
          !t.title.toLowerCase().includes(q) &&
          !t.id.toLowerCase().includes(q) &&
          !(t.description ?? '').toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
    const dir = sort.dir === 'asc' ? 1 : -1;
    list = [...list].sort((a, b) => {
      const av = sortValue(a, sort.key);
      const bv = sortValue(b, sort.key);
      if (av < bv) return -1 * dir;
      if (av > bv) return 1 * dir;
      return 0;
    });
    return list;
  }, [tasks, statusFilter, priorityFilter, assigneeFilter, search, sort]);

  const stats = useMemo(
    () => ({
      total: tasks.length,
      todo: tasks.filter((t) => t.status === 'todo').length,
      inProgress: tasks.filter((t) => t.status === 'in-progress').length,
      done: tasks.filter((t) => t.status === 'done').length,
    }),
    [tasks],
  );

  const tasksById = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);
  const openedTask = openTaskId ? tasksById.get(openTaskId) ?? null : null;

  const onUpdateTask = (id: string, patch: Partial<Task>) => {
    startTransition(async () => {
      try {
        const updated = await taskClient.update(id, {
          title: patch.title,
          description: patch.description,
          status: patch.status,
          priority: patch.priority,
          assigneeId: patch.assigneeId,
          subtasks: patch.subtasks,
        });
        upsertTask(updated);
      } catch (e) {
        console.error('[updateTask]', e);
      }
    });
  };

  const onDeleteTask = (id: string) => {
    startTransition(async () => {
      try {
        await taskClient.remove(id);
        removeTask(id);
      } catch (e) {
        console.error('[deleteTask]', e);
      }
    });
  };

  const onOpenTask = (id: string, action?: 'decompose') => {
    setOpenTaskId(id);
    setOpenTaskAction(action ?? null);
  };

  const closeTaskSheet = () => {
    setOpenTaskId(null);
    setOpenTaskAction(null);
  };

  const bulkMarkDone = () => {
    selected.forEach((id) => onUpdateTask(id, { status: 'done' }));
    setSelected([]);
  };

  const bulkDelete = () => {
    selected.forEach((id) => onDeleteTask(id));
    setSelected([]);
  };

  const onResetSeed = () => {
    startTransition(async () => {
      try {
        await seedClient.reset();
        setTasks([]);
        setOpenTaskId(null);
        setSelected([]);
        setTimeout(() => location.reload(), 50);
      } catch (e) {
        console.error('[resetSeed]', e);
      }
    });
  };

  // Keyboard shortcuts
  const overlayOpen = newTaskOpen || agentPanelOpen || openTaskId !== null;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (overlayOpen) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (target?.isContentEditable) return;
      if (e.key === 'c') {
        e.preventDefault();
        setNewTaskOpen(true);
      } else if (e.key === 'a') {
        e.preventDefault();
        setAgentPanelOpen((o) => !o);
      } else if (e.key === '1') {
        e.preventDefault();
        setView('table');
      } else if (e.key === '2') {
        e.preventDefault();
        setView('kanban');
      } else if (e.key === 's') {
        e.preventDefault();
        document.getElementById('search-input')?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [overlayOpen]);

  return (
    <div className="flex min-h-screen flex-col">
      {/* Top nav */}
      <header className="bg-card sticky top-0 z-20 flex h-14 items-center gap-4 border-b border-border px-6">
        <div className="flex items-center gap-2.5">
          <div className="brand-logo">
            <Layers size={15} />
          </div>
          <div>
            <div className="text-sm font-semibold leading-[1.1]">DevLog</div>
            <div className="text-muted text-[11.5px] leading-[1.1]">
              Platform Engineering
            </div>
          </div>
        </div>

        <div className="flex-1" />

        <div className="relative w-[280px]">
          <Search
            size={13}
            className="text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2"
          />
          <input
            id="search-input"
            className="input pl-[30px]! pr-[58px]!"
            placeholder="Search tasks…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Tooltip
            placement="bottom"
            align="end"
            className="absolute right-8 top-1/2 -translate-y-1/2"
            content={
              <>
                <div className="tooltip-heading">What search matches</div>
                <ul className="tooltip-list">
                  <li>Title</li>
                  <li>
                    Task ID (e.g. <span className="tooltip-code">TASK-014</span>)
                  </li>
                  <li>Description</li>
                </ul>
                <div className="tooltip-hint">
                  Use the filters for status, priority, or assignee.
                </div>
              </>
            }
          >
            <button type="button" className="search-help" aria-label="Search help">
              <HelpCircle size={13} />
            </button>
          </Tooltip>
          <span className="kbd absolute right-2 top-1/2 -translate-y-1/2">S</span>
        </div>

        <Avatar user={currentUser} size={28} />
      </header>

      {/* Main */}
      <main className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col px-7 py-6">
          {/* Page header + stats */}
          <div className="mb-5 flex items-start justify-between gap-6">
            <div>
              <h1 className="m-0 mb-1.5 text-[22px] font-semibold leading-[1.3]">
                All tasks
              </h1>
              <p className="text-muted m-0 text-[12.5px]">
                {stats.total} total · {stats.todo} todo · {stats.inProgress} in progress · {stats.done} done
              </p>
            </div>
            <div className="flex gap-2">
              <button type="button" className="btn btn-ai" onClick={() => setAgentPanelOpen(true)}>
                <Sparkles size={13} />
                Ask agent
                <span className="kbd ml-0.5">A</span>
              </button>
              <button type="button" className="btn btn-primary" onClick={() => setNewTaskOpen(true)}>
                <Plus size={13} />
                Create task
                <span className="kbd ml-0.5">C</span>
              </button>
            </div>
          </div>

          {/* Toolbar */}
          <div className="mb-4 flex flex-wrap items-center gap-2.5">
            <div className="tabs">
              <button
                type="button"
                className="tab"
                data-active={view === 'table'}
                onClick={() => setView('table')}
              >
                <TableIcon size={13} />
                Table
              </button>
              <button
                type="button"
                className="tab"
                data-active={view === 'kanban'}
                onClick={() => setView('kanban')}
              >
                <Kanban size={13} />
                Kanban
              </button>
            </div>

            <span className="bg-border h-[22px] w-px" />

            <select
              className="select w-auto!"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            >
              <option value="all">All statuses</option>
              <option value="todo">Todo</option>
              <option value="in-progress">In progress</option>
              <option value="done">Done</option>
            </select>

            <select
              className="select w-auto!"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as PriorityFilter)}
            >
              <option value="all">All priorities</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>

            <select
              className="select w-auto!"
              value={assigneeFilter}
              onChange={(e) => setAssigneeFilter(e.target.value as AssigneeFilter)}
            >
              <option value="all">All assignees</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
            </select>

            <Dropdown
              trigger={
                <button type="button" className="btn btn-outline btn-sm h-8!">
                  <ArrowUpDown size={13} />
                  Sort: {sortLabel(sort.key)} {sort.dir === 'asc' ? '↑' : '↓'}
                </button>
              }
            >
              <DropdownItem onClick={() => setSort({ key: 'priority', dir: 'desc' })}>
                Priority (high → low)
              </DropdownItem>
              <DropdownItem onClick={() => setSort({ key: 'createdAt', dir: 'desc' })}>
                Newest first
              </DropdownItem>
              <DropdownItem onClick={() => setSort({ key: 'createdAt', dir: 'asc' })}>
                Oldest first
              </DropdownItem>
              <DropdownItem onClick={() => setSort({ key: 'status', dir: 'asc' })}>Status</DropdownItem>
            </Dropdown>

            <div className="flex-1" />

            {selected.length > 0 && (
              <div className="bg-ai-soft bulk-action-bar flex h-8 items-center gap-2 rounded-lg px-3">
                <span className="text-ai-foreground text-[12.5px] font-medium">
                  {selected.length} selected
                </span>
                <button type="button" className="btn btn-ghost btn-xs" onClick={bulkMarkDone}>
                  Mark done
                </button>
                <button type="button" className="btn btn-ghost btn-xs" onClick={bulkDelete}>
                  Delete
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-icon btn-xs"
                  onClick={() => setSelected([])}
                >
                  <X size={11} />
                </button>
              </div>
            )}
          </div>

          {/* View */}
          <div className="min-h-0 flex-1">
            {view === 'table' ? (
              <TableView
                tasks={filtered}
                users={users}
                onOpen={onOpenTask}
                onUpdate={onUpdateTask}
                onDelete={onDeleteTask}
                selected={selected}
                setSelected={setSelected}
                sort={sort}
                setSort={setSort}
              />
            ) : (
              <KanbanView
                tasks={filtered}
                users={users}
                onOpen={(id) => onOpenTask(id)}
                onNew={() => setNewTaskOpen(true)}
              />
            )}
          </div>
        </div>
      </main>

      {/* Task sheet */}
      <Sheet open={!!openedTask} onClose={closeTaskSheet} width={520}>
        {openedTask && (
          <TaskSheet
            task={openedTask}
            users={users}
            onClose={closeTaskSheet}
            onChanged={upsertTask}
            onDeleted={removeTask}
            openAction={openTaskAction}
            aiAvailable={aiAvailable}
          />
        )}
      </Sheet>

      {/* AI Agent panel */}
      <Sheet open={agentPanelOpen} onClose={() => setAgentPanelOpen(false)} width={460}>
        <AgentPanel
          tasksById={tasksById}
          currentUser={currentUser}
          aiAvailable={aiAvailable}
          onClose={() => setAgentPanelOpen(false)}
          onOpen={(id) => {
            setAgentPanelOpen(false);
            onOpenTask(id);
          }}
          onTaskUpdated={upsertTask}
        />
      </Sheet>

      {/* Create task dialog */}
      <NewTaskDialog
        open={newTaskOpen}
        onClose={() => setNewTaskOpen(false)}
        onCreated={upsertTask}
        users={users}
        currentUser={currentUser}
      />

      {/* Tweaks panel */}
      <TweaksPanel onResetSeed={onResetSeed} />
    </div>
  );
}

function sortLabel(key: SortKey): string {
  switch (key) {
    case 'priority':
      return 'Priority';
    case 'createdAt':
      return 'Created';
    case 'status':
      return 'Status';
    case 'subtasks':
      return 'Subtasks';
    case 'assignee':
      return 'Assignee';
    case 'title':
      return 'Title';
    case 'id':
      return 'ID';
  }
}

function sortValue(t: Task, key: SortKey): string | number {
  switch (key) {
    case 'priority':
      return PRIORITY_RANK[t.priority];
    case 'createdAt':
      return t.createdAt;
    case 'status':
      return t.status;
    case 'subtasks':
      return t.subtasks.length;
    case 'assignee':
      return t.assigneeId ?? '';
    case 'title':
      return t.title.toLowerCase();
    case 'id':
      return t.id;
  }
}
