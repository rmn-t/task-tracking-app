'use client';

import { useMemo } from 'react';
import { ChevronDown, ChevronUp, Edit, MoreHorizontal, Sparkles, Trash } from 'lucide-react';
import { TASK_STATUSES, TASK_STATUS_META, type Task, type TaskStatus } from '@/lib/shared/models/task';
import type { User } from '@/lib/shared/models/user';
import {
  Avatar,
  Dropdown,
  DropdownItem,
  DropdownSeparator,
  PriorityBadge,
  StatusBadge,
  statusIconFor,
} from '@/components/ui/primitives';
import { formatRelative } from '@/lib/shared/labels';

export type SortKey = 'priority' | 'createdAt' | 'status' | 'subtasks' | 'assignee' | 'id' | 'title';
export type SortState = { key: SortKey; dir: 'asc' | 'desc' };

interface TableViewProps {
  tasks: Task[];
  users: readonly User[];
  onOpen: (id: string, action?: 'decompose') => void;
  onUpdate: (id: string, patch: Partial<Task>) => void;
  onDelete: (id: string) => void;
  selected: string[];
  setSelected: (ids: string[]) => void;
  sort: SortState;
  setSort: (s: SortState) => void;
  pendingIds: ReadonlySet<string>;
}

const HEADERS: { key: SortKey | 'actions'; label: string; w?: number; sortable?: boolean }[] = [
  { key: 'id', label: 'ID', w: 88 },
  { key: 'title', label: 'Title' },
  { key: 'status', label: 'Status', w: 130 },
  { key: 'priority', label: 'Priority', w: 110 },
  { key: 'assignee', label: 'Assignee', w: 130 },
  { key: 'subtasks', label: 'Subtasks', w: 100 },
  { key: 'createdAt', label: 'Created', w: 100 },
  { key: 'actions', label: '', w: 44, sortable: false },
];

export function TableView({
  tasks,
  users,
  onOpen,
  onUpdate,
  onDelete,
  selected,
  setSelected,
  sort,
  setSort,
  pendingIds,
}: TableViewProps) {
  const userById = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);

  const toggleSort = (key: SortKey) => {
    if (key === sort.key) setSort({ key, dir: sort.dir === 'asc' ? 'desc' : 'asc' });
    else setSort({ key, dir: key === 'createdAt' || key === 'priority' ? 'desc' : 'asc' });
  };

  const toggleSel = (id: string) => {
    setSelected(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  };

  const allSel = tasks.length > 0 && tasks.every((t) => selected.includes(t.id));
  const someSel = !allSel && tasks.some((t) => selected.includes(t.id));

  const moveStatuses = TASK_STATUSES;

  return (
    <div className="card overflow-hidden">
      <div className="max-h-[calc(100vh-250px)] overflow-auto">
        <table className="table">
          <thead>
            <tr>
              <th className="w-9 cursor-default! pr-0!">
                <input
                  type="checkbox"
                  checked={allSel}
                  ref={(el) => {
                    if (el) el.indeterminate = someSel;
                  }}
                  onChange={() => setSelected(allSel ? [] : tasks.map((t) => t.id))}
                  className="accent-[var(--ai)]"
                />
              </th>
              {HEADERS.map((h) => (
                <th
                  key={h.key}
                  className={h.w ? `col-${h.key}` : undefined}
                  onClick={() => h.sortable !== false && toggleSort(h.key as SortKey)}
                >
                  <span className="inline-flex items-center gap-1">
                    {h.label}
                    {sort.key === h.key &&
                      (sort.dir === 'asc' ? <ChevronUp size={11} /> : <ChevronDown size={11} />)}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tasks.length === 0 && (
              <tr>
                <td colSpan={HEADERS.length + 1}>
                  <div className="text-muted-foreground py-12 text-center">
                    No tasks match these filters.
                  </div>
                </td>
              </tr>
            )}
            {tasks.map((t) => {
              const user = t.assigneeId ? userById.get(t.assigneeId) ?? null : null;
              const subDone = t.subtasks.filter((s) => s.done).length;
              const subTotal = t.subtasks.length;
              const pending = pendingIds.has(t.id);
              return (
                <tr
                  key={t.id}
                  data-selected={selected.includes(t.id)}
                  data-pending={pending || undefined}
                  aria-busy={pending || undefined}
                  onClick={() => onOpen(t.id)}
                  className="cursor-pointer"
                >
                  <td className="pr-0!" onClick={(e) => { e.stopPropagation(); toggleSel(t.id); }}>
                    <input
                      type="checkbox"
                      checked={selected.includes(t.id)}
                      onChange={() => {}}
                      className="accent-[var(--ai)]"
                    />
                  </td>
                  <td><span className="mono text-muted text-[11.5px]">{t.id}</span></td>
                  <td>
                    <span className="text-foreground font-medium">{t.title}</span>
                  </td>
                  <td><StatusBadge value={t.status} /></td>
                  <td><PriorityBadge value={t.priority} /></td>
                  <td>
                    {user ? (
                      <div className="flex items-center gap-1.5">
                        <Avatar user={user} />
                        <span className="text-[12.5px]">{user.name.split(' ')[0]}</span>
                      </div>
                    ) : (
                      <span className="text-muted text-[12.5px]">—</span>
                    )}
                  </td>
                  <td>
                    {subTotal > 0 ? (
                      <span className="text-muted mono text-[12.5px]">{subDone}/{subTotal}</span>
                    ) : (
                      <span className="text-muted text-[12.5px]">—</span>
                    )}
                  </td>
                  <td><span className="text-muted text-[12.5px]">{formatRelative(t.createdAt)}</span></td>
                  <td onClick={(e) => e.stopPropagation()}>
                    <Dropdown
                      trigger={
                        <button type="button" className="btn btn-ghost btn-icon btn-sm">
                          <MoreHorizontal size={14} />
                        </button>
                      }
                    >
                      <DropdownItem icon={Edit} onClick={() => onOpen(t.id)}>Edit</DropdownItem>
                      <DropdownItem icon={Sparkles} onClick={() => onOpen(t.id, 'decompose')}>
                        Decompose with AI
                      </DropdownItem>
                      <DropdownSeparator />
                      {moveStatuses
                        .filter((s) => s !== t.status)
                        .map((s) => {
                          const Icon = statusIconFor(s);
                          return (
                            <DropdownItem key={s} icon={Icon} onClick={() => onUpdate(t.id, { status: s })}>
                              Move to {TASK_STATUS_META[s].label}
                            </DropdownItem>
                          );
                        })}
                      <DropdownSeparator />
                      <DropdownItem icon={Trash} destructive onClick={() => onDelete(t.id)}>
                        Delete
                      </DropdownItem>
                    </Dropdown>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
