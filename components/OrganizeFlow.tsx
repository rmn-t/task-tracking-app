'use client';

import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Sparkles,
  Wand2,
  XCircle,
} from 'lucide-react';
import { TASK_STATUS_META, TASK_PRIORITY_META, type Task } from '@/lib/shared/models/task';
import type { User } from '@/lib/shared/models/user';
import { PriorityBadge, StatusBadge } from '@/components/ui/primitives';
import { useStepReveal } from '@/components/ui/useStepReveal';
import { agentClient } from '@/lib/client';
import type {
  AgentRunResult,
  OrganizeApplyOutcome,
  OrganizeProposal,
  OrganizeResult,
  OrganizeTaskPatch,
} from '@/lib/shared/agents/types';
import { TraceStepRow } from '@/components/ui/TraceStepRow';

type Phase = 'input' | 'planning' | 'planned' | 'applying' | 'applied';

interface OrganizeFlowProps {
  tasksById: Map<string, Task>;
  currentUser: User;
  onTaskUpdated: (task: Task) => void;
}

export function OrganizeFlow({ tasksById, currentUser, onTaskUpdated }: OrganizeFlowProps) {
  const [phase, setPhase] = useState<Phase>('input');
  const [prompt, setPrompt] = useState('');
  const [plan, setPlan] = useState<AgentRunResult<OrganizeResult> | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [applyResult, setApplyResult] = useState<OrganizeApplyOutcome[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reveal = useStepReveal(plan ? plan.steps : phase === 'planning' ? [] : null);

  const runPlan = async () => {
    if (prompt.trim().length === 0) return;
    setPhase('planning');
    setPlan(null);
    setApplyResult(null);
    setError(null);
    try {
      const data = await agentClient.organizePlan(prompt.trim(), currentUser.id);
      setPlan(data);
      setSelected(new Set(data.result.proposals.map((p) => p.taskId)));
      setPhase('planned');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unknown error');
      setPhase('input');
    }
  };

  const runApply = async () => {
    if (!plan) return;
    const picked = plan.result.proposals.filter((p) => selected.has(p.taskId));
    if (picked.length === 0) return;
    setPhase('applying');
    setError(null);
    try {
      const { results } = await agentClient.organizeApply(picked);
      setApplyResult(results);
      for (const r of results) {
        if (r.task) onTaskUpdated(r.task);
      }
      setPhase('applied');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unknown error');
      setPhase('planned');
    }
  };

  const reset = () => {
    setPhase('input');
    setPlan(null);
    setApplyResult(null);
    setSelected(new Set());
    setError(null);
  };

  return (
    <div className="flex flex-col gap-4">
      {phase === 'input' && (
        <PromptForm
          prompt={prompt}
          onChange={setPrompt}
          onSubmit={runPlan}
          error={error}
        />
      )}

      {(phase === 'planning' || phase === 'planned' || phase === 'applying' || phase === 'applied') && (
        <div className="flex flex-col gap-2">
          <PromptRecap prompt={prompt} onEdit={reset} />
          <div className="flex flex-col gap-2">
            {reveal.visibleSteps.map((s, i) => (
              <TraceStepRow key={i} step={s} />
            ))}
            {phase === 'planning' && (
              <div className="ai-step ai-loading text-muted flex items-center gap-2.5 py-1.5 text-[12.5px]">
                <Sparkles size={12} className="text-ai" />
                planning…
              </div>
            )}
          </div>
        </div>
      )}

      {error && phase !== 'input' && (
        <div className="rounded-lg border border-[var(--destructive)] p-2.5 text-[12.5px] text-[var(--destructive)]">
          {error}
        </div>
      )}

      {phase === 'planned' && plan && reveal.done && (
        <PlanReview
          plan={plan.result}
          tasksById={tasksById}
          selected={selected}
          setSelected={setSelected}
          onApply={runApply}
          onCancel={reset}
        />
      )}

      {phase === 'applying' && (
        <div className="ai-panel ai-step flex items-center gap-2 p-3.5 text-[12.5px]">
          <Sparkles size={12} className="text-ai ai-loading" />
          Applying changes…
        </div>
      )}

      {phase === 'applied' && applyResult && (
        <ApplyResults
          outcomes={applyResult}
          tasksById={tasksById}
          onAgain={reset}
        />
      )}
    </div>
  );
}

function PromptForm({
  prompt,
  onChange,
  onSubmit,
  error,
}: {
  prompt: string;
  onChange: (s: string) => void;
  onSubmit: () => void;
  error: string | null;
}) {
  return (
    <div className="flex flex-col gap-2.5">
      <div className="text-muted text-[11.5px] leading-normal">
        Describe a bulk change in plain English. The agent investigates the board, proposes
        per-task patches, and lets you review the diff before anything is applied.
      </div>
      <textarea
        className="textarea text-[12.5px]"
        placeholder='e.g. "Mark every in-progress task with no status change in the last 5 days as todo and append a Q1-replan note."'
        rows={4}
        value={prompt}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            onSubmit();
          }
        }}
      />
      <div className="flex items-center justify-between">
        <div className="text-muted text-[11px]">
          ⌘/Ctrl + Enter to plan
        </div>
        <button
          type="button"
          className="btn btn-ai btn-sm"
          disabled={prompt.trim().length === 0}
          onClick={onSubmit}
        >
          <Wand2 size={12} />
          Plan changes
        </button>
      </div>
      {error && (
        <div className="rounded-lg border border-[var(--destructive)] p-2.5 text-[12.5px] text-[var(--destructive)]">
          {error}
        </div>
      )}
    </div>
  );
}

function PromptRecap({ prompt, onEdit }: { prompt: string; onEdit: () => void }) {
  return (
    <div className="bg-muted text-muted-foreground flex items-start gap-2 rounded-lg p-2.5 text-[12px] leading-[1.45]">
      <Wand2 size={11} className="text-ai mt-0.5" />
      <div className="min-w-0 flex-1">
        <span className="line-clamp-3">{prompt}</span>
      </div>
      <button
        type="button"
        className="btn btn-ghost btn-xs shrink-0"
        onClick={onEdit}
      >
        Edit
      </button>
    </div>
  );
}

function PlanReview({
  plan,
  tasksById,
  selected,
  setSelected,
  onApply,
  onCancel,
}: {
  plan: OrganizeResult;
  tasksById: Map<string, Task>;
  selected: Set<string>;
  setSelected: (s: Set<string>) => void;
  onApply: () => void;
  onCancel: () => void;
}) {
  const toggle = (taskId: string) => {
    const next = new Set(selected);
    if (next.has(taskId)) next.delete(taskId);
    else next.add(taskId);
    setSelected(next);
  };
  const toggleAll = () => {
    if (selected.size === plan.proposals.length) setSelected(new Set());
    else setSelected(new Set(plan.proposals.map((p) => p.taskId)));
  };
  const allSelected = selected.size === plan.proposals.length && plan.proposals.length > 0;

  return (
    <div className="ai-panel ai-step p-3.5">
      <div className="mb-2 flex items-center gap-1.5 text-[12.5px] font-medium">
        <Wand2 size={13} className="text-ai" />
        Proposed changes
      </div>
      <div className="text-muted-foreground mb-3 text-[12px] leading-[1.45]">
        <span className="text-foreground">Intent:</span> {plan.intent}
      </div>
      {plan.summary && (
        <div className="text-muted mb-3 text-[11.5px] leading-[1.5] italic">
          {plan.summary}
        </div>
      )}

      {plan.proposals.length === 0 ? (
        <div className="text-muted bg-card rounded-lg border border-dashed border-border p-3 text-[12px]">
          No proposals — the agent didn&apos;t find anything matching the instruction.
        </div>
      ) : (
        <>
          <div className="mb-2 flex items-center justify-between">
            <button
              type="button"
              className="text-ai hover:underline text-[11.5px]"
              onClick={toggleAll}
            >
              {allSelected ? 'Deselect all' : 'Select all'}
            </button>
            <span className="text-muted text-[11px]">
              {selected.size} / {plan.proposals.length} selected
            </span>
          </div>
          <div className="flex flex-col gap-2">
            {plan.proposals.map((proposal) => (
              <ProposalRow
                key={proposal.taskId}
                proposal={proposal}
                task={tasksById.get(proposal.taskId) ?? null}
                checked={selected.has(proposal.taskId)}
                onToggle={() => toggle(proposal.taskId)}
              />
            ))}
          </div>
        </>
      )}

      {plan.skipped.length > 0 && (
        <SkippedSection skipped={plan.skipped} tasksById={tasksById} />
      )}

      <div className="ai-divider-top mt-4 flex items-center justify-end gap-2 pt-3">
        <button type="button" className="btn btn-outline btn-sm" onClick={onCancel}>
          Discard
        </button>
        <button
          type="button"
          className="btn btn-ai btn-sm"
          disabled={selected.size === 0}
          onClick={onApply}
        >
          <CheckCircle2 size={12} />
          Apply {selected.size} change{selected.size === 1 ? '' : 's'}
        </button>
      </div>
    </div>
  );
}

function ProposalRow({
  proposal,
  task,
  checked,
  onToggle,
}: {
  proposal: OrganizeProposal;
  task: Task | null;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <label className="card bg-card flex cursor-pointer items-start gap-2.5 p-3 text-left">
      <input
        type="checkbox"
        className="mt-0.5"
        checked={checked}
        onChange={onToggle}
      />
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex flex-wrap items-center gap-2">
          <span className="mono text-muted text-[11.5px]">{proposal.taskId}</span>
          {task && <PriorityBadge value={task.priority} />}
          {task && <StatusBadge value={task.status} />}
        </div>
        <div className="mb-1.5 text-[12.5px] font-medium leading-[1.35]">
          {task?.title ?? '(task not found)'}
        </div>
        <PatchSummary patch={proposal.patch} task={task} />
        <div className="text-muted mt-1.5 text-[11.5px] leading-[1.45]">
          {proposal.rationale}
        </div>
      </div>
    </label>
  );
}

function PatchSummary({ patch, task }: { patch: OrganizeTaskPatch; task: Task | null }) {
  const changes: { label: string; from?: string; to: string; append?: boolean }[] = [];
  if (patch.status !== null) {
    changes.push({
      label: 'status',
      from: task ? TASK_STATUS_META[task.status].label : undefined,
      to: TASK_STATUS_META[patch.status].label,
    });
  }
  if (patch.priority !== null) {
    changes.push({
      label: 'priority',
      from: task ? TASK_PRIORITY_META[task.priority].label : undefined,
      to: TASK_PRIORITY_META[patch.priority].label,
    });
  }
  if (patch.title !== null) {
    changes.push({
      label: 'title',
      from: task?.title,
      to: patch.title,
    });
  }
  if (patch.descriptionAppend !== null && patch.descriptionAppend.trim().length > 0) {
    changes.push({
      label: 'description',
      to: patch.descriptionAppend,
      append: true,
    });
  }
  if (changes.length === 0) {
    return <div className="text-muted text-[11.5px] italic">no-op</div>;
  }
  return (
    <div className="flex flex-col gap-1">
      {changes.map((c, i) => (
        <div key={i} className="flex items-baseline gap-1.5 text-[11.5px]">
          <span className="text-muted-foreground uppercase tracking-[0.04em] text-[10.5px]">
            {c.label}
          </span>
          {c.append ? (
            <span className="text-foreground">
              <span className="text-[var(--success)] mr-1">+ append</span>
              <span className="italic">&ldquo;{truncateInline(c.to, 100)}&rdquo;</span>
            </span>
          ) : (
            <>
              {c.from !== undefined && (
                <>
                  <span className="text-muted line-through">{c.from}</span>
                  <ArrowRight size={10} className="text-muted-foreground" />
                </>
              )}
              <span className="text-foreground font-medium">{c.to}</span>
            </>
          )}
        </div>
      ))}
    </div>
  );
}

function SkippedSection({
  skipped,
  tasksById,
}: {
  skipped: OrganizeResult['skipped'];
  tasksById: Map<string, Task>;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-3">
      <button
        type="button"
        className="text-muted-foreground hover:text-foreground flex items-center gap-1 text-[11.5px]"
        onClick={() => setOpen((o) => !o)}
      >
        {open ? <ChevronDown size={11} /> : <ChevronRight size={11} />}
        {skipped.length} skipped
      </button>
      {open && (
        <div className="mt-2 flex flex-col gap-1.5 pl-3.5">
          {skipped.map((s) => {
            const t = tasksById.get(s.taskId);
            return (
              <div key={s.taskId} className="text-muted text-[11.5px]">
                <span className="mono">{s.taskId}</span>
                {t && <span className="text-foreground"> — {t.title}</span>}
                <span className="text-muted-foreground"> · {s.reason}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function ApplyResults({
  outcomes,
  tasksById,
  onAgain,
}: {
  outcomes: OrganizeApplyOutcome[];
  tasksById: Map<string, Task>;
  onAgain: () => void;
}) {
  const counts = useMemo(() => {
    const changed = outcomes.filter((o) => !o.error).length;
    const failed = outcomes.filter((o) => o.error).length;
    return { changed, failed };
  }, [outcomes]);
  return (
    <div className="ai-panel ai-step p-3.5">
      <div className="mb-2 flex items-center gap-1.5 text-[12.5px] font-medium">
        <CheckCircle2 size={13} className="text-[var(--success)]" />
        Applied {counts.changed} of {outcomes.length}
        {counts.failed > 0 && (
          <span className="text-[var(--destructive)] font-normal"> · {counts.failed} failed</span>
        )}
      </div>
      <div className="flex flex-col gap-1.5">
        {outcomes.map((o) => {
          const t = o.task ?? tasksById.get(o.taskId) ?? null;
          return (
            <div key={o.taskId} className="flex items-start gap-2 text-[12px]">
              {o.error ? (
                <XCircle size={12} className="mt-0.5 text-[var(--destructive)]" />
              ) : (
                <CheckCircle2 size={12} className="text-[var(--success)] mt-0.5" />
              )}
              <div className="min-w-0 flex-1">
                <span className="mono text-muted-foreground text-[11.5px]">{o.taskId}</span>
                {t && (
                  <span className="text-foreground"> — {t.title}</span>
                )}
                {o.error && (
                  <div className="text-[var(--destructive)] text-[11.5px]">{o.error}</div>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <div className="ai-divider-top mt-4 flex justify-end pt-3">
        <button type="button" className="btn btn-outline btn-sm" onClick={onAgain}>
          Run another
        </button>
      </div>
    </div>
  );
}

function truncateInline(s: string, n: number): string {
  if (s.length <= n) return s;
  return s.slice(0, n - 1) + '…';
}
