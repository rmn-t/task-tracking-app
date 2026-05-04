'use client';

import { useEffect, useMemo, useState, useTransition } from 'react';
import {
  Check,
  ChevronRight,
  Edit,
  Flame,
  MessageSquare,
  MoreHorizontal,
  RefreshCw,
  Sparkles,
  Trash,
  X,
} from 'lucide-react';
import type { Task } from '@/lib/shared/models/task';
import type { User } from '@/lib/shared/models/user';
import {
  Avatar,
  Dropdown,
  DropdownItem,
  DropdownSeparator,
  PriorityBadge,
  StatusBadge,
} from '@/components/ui/primitives';
import { formatDate, formatRelative } from '@/lib/shared/labels';
import { agentClient, taskClient } from '@/lib/client';
import type { AgentRunResult, AgentStep, DecompositionResult } from '@/lib/shared/agents/types';
import { useStepReveal } from '@/components/ui/useStepReveal';

interface TaskSheetProps {
  task: Task;
  users: readonly User[];
  onClose: () => void;
  onChanged: (task: Task) => void;
  onDeleted: (id: string) => void;
  openAction: 'decompose' | null;
  aiAvailable: boolean;
}

type DecomposeRun = AgentRunResult<DecompositionResult> | null;

export function TaskSheet({
  task,
  users,
  onClose,
  onChanged,
  onDeleted,
  openAction,
  aiAvailable,
}: TaskSheetProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Task>(task);
  const [run, setRun] = useState<DecomposeRun>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [answers, setAnswers] = useState<string[]>([]);
  const [chosen, setChosen] = useState<Record<number, boolean>>({});
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    setDraft(task);
    setEditing(false);
    setRun(null);
    setRunning(false);
    setError(null);
    setAnswers([]);
    setChosen({});
  }, [task.id]);

  useEffect(() => {
    if (openAction === 'decompose' && aiAvailable) {
      void runDecompose();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openAction, task.id, aiAvailable]);

  const user = useMemo(() => users.find((u) => u.id === task.assigneeId) ?? null, [users, task.assigneeId]);

  const runDecompose = async (withAnswers?: string[]) => {
    setRunning(true);
    setError(null);
    setRun(null);
    setChosen({});
    try {
      const data = await agentClient.decompose(task.id, withAnswers);
      setRunning(false);
      setRun(data);
      if (data.result.kind === 'questions') {
        setAnswers(new Array(data.result.questions.length).fill(''));
      }
    } catch (e) {
      setRunning(false);
      setError(e instanceof Error ? e.message : 'Unknown error');
    }
  };

  const submitAnswers = () => {
    void runDecompose(answers);
  };

  const acceptSubtasks = () => {
    if (!run || run.result.kind !== 'subtasks') return;
    const titles = run.result.subtasks.filter((_, i) => chosen[i] !== false);
    startTransition(async () => {
      try {
        const updated = await taskClient.addSubtasks(task.id, titles);
        onChanged(updated);
        setRun(null);
        setChosen({});
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Unknown error');
      }
    });
  };

  const save = () => {
    startTransition(async () => {
      try {
        const updated = await taskClient.update(task.id, {
          title: draft.title,
          description: draft.description,
          status: draft.status,
          priority: draft.priority,
          assigneeId: draft.assigneeId,
        });
        onChanged(updated);
        setEditing(false);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Unknown error');
      }
    });
  };

  const updateField = <K extends keyof Task>(key: K, value: Task[K]) => {
    startTransition(async () => {
      try {
        const updated = await taskClient.update(task.id, { [key]: value });
        onChanged(updated);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Unknown error');
      }
    });
  };

  const toggleSub = (sid: string) => {
    startTransition(async () => {
      try {
        const updated = await taskClient.toggleSubtask(task.id, sid);
        onChanged(updated);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Unknown error');
      }
    });
  };

  const onDelete = () => {
    startTransition(async () => {
      try {
        await taskClient.remove(task.id);
        onDeleted(task.id);
        onClose();
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Unknown error');
      }
    });
  };

  const traceSteps: AgentStep[] | null = run ? run.steps : running ? [] : null;
  const reveal = useStepReveal(traceSteps);

  return (
    <>
      {/* Header */}
      <div className="flex items-center gap-3 border-b border-border px-5 py-4">
        <span className="mono text-muted text-[12.5px]">{task.id}</span>
        {pending && (
          <span className="ai-loading text-muted text-[11.5px]" aria-live="polite">
            Saving…
          </span>
        )}
        <div className="flex-1" />
        <Dropdown
          trigger={
            <button type="button" className="btn btn-ghost btn-icon btn-sm">
              <MoreHorizontal size={14} />
            </button>
          }
        >
          <DropdownItem icon={Trash} destructive onClick={onDelete}>Delete</DropdownItem>
          <DropdownSeparator />
          <DropdownItem icon={Edit} onClick={() => setEditing(true)}>Edit</DropdownItem>
        </Dropdown>
        <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={onClose}>
          <X size={14} />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto px-5 pb-8 pt-5">
        {editing ? (
          <input
            className="input mb-3.5 h-10! text-lg! font-semibold!"
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
          />
        ) : (
          <h2 className="m-0 mb-3.5 text-lg font-semibold leading-[1.35]">
            {task.title}
          </h2>
        )}

        {/* Properties */}
        <div className="mb-5 grid grid-cols-[110px_1fr] items-center gap-x-3 gap-y-2.5 text-[13px]">
          <span className="text-muted">Status</span>
          {editing ? (
            <select
              className="select"
              value={draft.status}
              onChange={(e) => setDraft({ ...draft, status: e.target.value as Task['status'] })}
            >
              <option value="todo">Todo</option>
              <option value="in-progress">In progress</option>
              <option value="done">Done</option>
            </select>
          ) : (
            <select
              className="select w-auto! max-w-[200px]"
              value={task.status}
              onChange={(e) => updateField('status', e.target.value as Task['status'])}
            >
              <option value="todo">Todo</option>
              <option value="in-progress">In progress</option>
              <option value="done">Done</option>
            </select>
          )}

          <span className="text-muted">Priority</span>
          {editing ? (
            <select
              className="select"
              value={draft.priority}
              onChange={(e) => setDraft({ ...draft, priority: e.target.value as Task['priority'] })}
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          ) : (
            <div><PriorityBadge value={task.priority} /></div>
          )}

          <span className="text-muted">Assignee</span>
          {editing ? (
            <select
              className="select"
              value={draft.assigneeId ?? ''}
              onChange={(e) => setDraft({ ...draft, assigneeId: e.target.value || null })}
            >
              <option value="">Unassigned</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
            </select>
          ) : (
            <div className="flex items-center gap-2">
              {user ? (
                <>
                  <Avatar user={user} />
                  {user.name}
                </>
              ) : (
                <span className="text-muted">Unassigned</span>
              )}
            </div>
          )}

          <span className="text-muted">Created</span>
          <span className="text-[12.5px]">
            {formatDate(task.createdAt)} <span className="text-muted">· {formatRelative(task.createdAt)}</span>
          </span>
        </div>

        {/* Description */}
        <div className="mb-5">
          <div className="text-muted mb-1.5 text-[11px] uppercase tracking-[0.04em]">
            Description
          </div>
          {editing ? (
            <textarea
              className="textarea"
              rows={5}
              value={draft.description}
              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
            />
          ) : (
            <p className="m-0 leading-[1.6]">
              {task.description || <span className="text-muted">No description.</span>}
            </p>
          )}
        </div>

        {/* Subtasks */}
        <div className="mb-4">
          <div className="mb-2 flex items-center justify-between">
            <div className="text-muted text-[11px] uppercase tracking-[0.04em]">
              Subtasks{' '}
              {task.subtasks.length > 0 && (
                <span className="mono">
                  ({task.subtasks.filter((s) => s.done).length}/{task.subtasks.length})
                </span>
              )}
            </div>
            {!running && !run && (
              <button
                type="button"
                className="btn btn-ai btn-sm disabled:cursor-not-allowed disabled:opacity-60"
                onClick={() => runDecompose()}
                disabled={!aiAvailable}
                title={aiAvailable ? undefined : 'Set OPENAI_API_KEY in .env.local to enable AI features'}
              >
                <Sparkles size={12} />
                Decompose with AI
              </button>
            )}
          </div>
          {task.subtasks.length === 0 && !running && !run && (
            <div className="text-muted py-3 text-[12.5px]">
              {aiAvailable
                ? 'No subtasks yet. Let an agent break it down.'
                : 'No subtasks yet. Set OPENAI_API_KEY in .env.local to enable AI decomposition.'}
            </div>
          )}
          {task.subtasks.map((s) => (
            <label
              key={s.id}
              className="flex cursor-pointer items-center gap-2.5 py-1.5"
            >
              <input
                type="checkbox"
                checked={s.done}
                onChange={() => toggleSub(s.id)}
                className="accent-[var(--ai)]"
              />
              <span
                className={`text-[13.5px] ${s.done ? 'text-muted-foreground line-through' : 'text-foreground'}`}
              >
                {s.title}
              </span>
            </label>
          ))}
        </div>

        {/* AI decomposition trace */}
        {(running || run) && (
          <div className="ai-panel mt-3 p-3.5">
            <div className="mb-2.5 flex items-center gap-1.5">
              <Sparkles
                size={13}
                className={`text-ai ${running ? 'ai-loading' : ''}`}
              />
              <span className="text-ai-foreground text-[12.5px] font-medium">
                Decomposition agent
              </span>
              {running && (
                <span className="ai-loading text-muted text-[11.5px]">thinking…</span>
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              {reveal.visibleSteps.map((s, i) => (
                <div
                  key={i}
                  className="ai-step flex items-start gap-2 text-[12.5px]"
                >
                  {s.kind === 'warn' ? (
                    <Flame size={12} className="mt-1 text-[var(--warning)]" />
                  ) : s.kind === 'question' ? (
                    <MessageSquare size={12} className="mt-1 text-[var(--info)]" />
                  ) : (
                    <ChevronRight size={12} className="text-muted-foreground mt-1" />
                  )}
                  <span
                    className={`leading-normal ${s.kind === 'warn' ? 'text-foreground' : 'text-muted-foreground'}`}
                  >
                    {s.text}
                  </span>
                </div>
              ))}
            </div>

            {run && reveal.done && run.result.kind === 'questions' && (
              <div className="ai-step ai-divider-top mt-3 pt-3">
                <div className="mb-2 text-[12.5px] font-medium">Clarifying questions</div>
                <div className="flex flex-col gap-2.5">
                  {run.result.questions.map((q, i) => (
                    <div key={i}>
                      <div className="mb-1 text-[12.5px]">{q}</div>
                      <input
                        className="input"
                        placeholder="Your answer (optional)…"
                        value={answers[i] ?? ''}
                        onChange={(e) => {
                          const next = [...answers];
                          next[i] = e.target.value;
                          setAnswers(next);
                        }}
                      />
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex gap-2">
                  <button type="button" className="btn btn-ai btn-sm" onClick={submitAnswers}>
                    <Sparkles size={12} />
                    Continue
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRun(null)}>
                    Dismiss
                  </button>
                </div>
              </div>
            )}

            {run && reveal.done && run.result.kind === 'subtasks' && (
              <div className="ai-step ai-divider-top mt-3 pt-3">
                <div className="mb-2 text-[12.5px] font-medium">
                  Proposed subtasks — pick which to keep
                </div>
                <div className="flex flex-col gap-1.5">
                  {run.result.subtasks.map((s, i) => (
                    <label
                      key={i}
                      className="flex cursor-pointer items-center gap-2.5"
                    >
                      <input
                        type="checkbox"
                        checked={chosen[i] !== false}
                        onChange={(e) => setChosen({ ...chosen, [i]: e.target.checked })}
                        className="accent-[var(--ai)]"
                      />
                      <span className="text-[13px]">{s}</span>
                    </label>
                  ))}
                </div>
                <div className="mt-3 flex gap-2">
                  <button type="button" className="btn btn-ai btn-sm" onClick={acceptSubtasks}>
                    <Check size={12} />
                    Add selected
                  </button>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => runDecompose()}>
                    <RefreshCw size={12} />
                    Try again
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRun(null)}>
                    Dismiss
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {error && (
          <div className="mt-3 rounded-lg border border-[var(--destructive)] p-2.5 text-[12.5px] text-[var(--destructive)]">
            {error}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="bg-card flex justify-end gap-2 border-t border-border px-5 py-3">
        {editing ? (
          <>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                setDraft(task);
                setEditing(false);
              }}
            >
              Cancel
            </button>
            <button type="button" className="btn btn-primary" onClick={save}>
              <Check size={13} />
              Save
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn btn-ghost" onClick={onClose}>Close</button>
            <button type="button" className="btn btn-outline" onClick={() => setEditing(true)}>
              <Edit size={13} />
              Edit
            </button>
          </>
        )}
      </div>
    </>
  );
}
