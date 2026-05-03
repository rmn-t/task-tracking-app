'use client';

import { useEffect, useState, useTransition } from 'react';
import { Plus } from 'lucide-react';
import { PRIORITIES, STATUSES, type Task, type TaskPriority, type TaskStatus } from '@/lib/shared/models/task';
import type { User } from '@/lib/shared/models/user';
import { Dialog } from '@/components/ui/primitives';
import { taskClient } from '@/lib/client';

interface NewTaskDialogProps {
  open: boolean;
  onClose: () => void;
  onCreated: (task: Task) => void;
  users: readonly User[];
  currentUser: User;
}

interface Draft {
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  assigneeId: string;
}

function makeDraft(currentUser: User): Draft {
  return {
    title: '',
    description: '',
    status: STATUSES.TODO,
    priority: PRIORITIES.MEDIUM,
    assigneeId: currentUser.id,
  };
}

export function NewTaskDialog({ open, onClose, onCreated, users, currentUser }: NewTaskDialogProps) {
  const [draft, setDraft] = useState<Draft>(() => makeDraft(currentUser));
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (open) {
      setDraft(makeDraft(currentUser));
      setError(null);
    }
  }, [open, currentUser]);

  const submit = () => {
    if (!draft.title.trim()) return;
    startTransition(async () => {
      try {
        const created = await taskClient.create({
          title: draft.title.trim(),
          description: draft.description,
          status: draft.status,
          priority: draft.priority,
          assigneeId: draft.assigneeId || null,
          subtasks: [],
        });
        onCreated(created);
        onClose();
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Unknown error');
      }
    });
  };

  return (
    <Dialog open={open} onClose={onClose}>
      <div className="border-b border-border px-[22px] pb-3.5 pt-[18px]">
        <div className="text-base font-semibold">Create task</div>
        <div className="text-muted text-[12.5px]">
          Add a task to the backlog. AI can break it down once it&apos;s saved.
        </div>
      </div>
      <div className="flex flex-col gap-3.5 overflow-y-auto p-[22px]">
        <Field label="Title">
          <input
            className="input"
            autoFocus
            value={draft.title}
            placeholder="Short, action-oriented title"
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
          />
        </Field>
        <Field label="Description">
          <textarea
            className="textarea"
            rows={4}
            placeholder="Context, links, acceptance criteria…"
            value={draft.description}
            onChange={(e) => setDraft({ ...draft, description: e.target.value })}
          />
        </Field>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Status">
            <select
              className="select"
              value={draft.status}
              onChange={(e) => setDraft({ ...draft, status: e.target.value as TaskStatus })}
            >
              <option value="todo">Todo</option>
              <option value="in-progress">In progress</option>
              <option value="done">Done</option>
            </select>
          </Field>
          <Field label="Priority">
            <select
              className="select"
              value={draft.priority}
              onChange={(e) => setDraft({ ...draft, priority: e.target.value as TaskPriority })}
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </Field>
          <Field label="Assignee">
            <select
              className="select"
              value={draft.assigneeId}
              onChange={(e) => setDraft({ ...draft, assigneeId: e.target.value })}
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
            </select>
          </Field>
        </div>
        {error && (
          <div className="rounded-lg border border-[var(--destructive)] p-2.5 text-[12.5px] text-[var(--destructive)]">
            {error}
          </div>
        )}
      </div>
      <div className="flex justify-end gap-2 border-t border-border px-[22px] py-3.5">
        <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button
          type="button"
          className="btn btn-primary"
          onClick={submit}
          disabled={!draft.title.trim() || pending}
        >
          <Plus size={13} />
          {pending ? 'Creating…' : 'Create task'}
        </button>
      </div>
    </Dialog>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="text-muted mb-1.5 block text-[11px] font-medium">{label}</label>
      {children}
    </div>
  );
}
