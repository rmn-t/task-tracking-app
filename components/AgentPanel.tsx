'use client';

import { useState } from 'react';
import {
  Bot,
  ChevronRight,
  Copy,
  Flame,
  MessageSquare,
  RefreshCw,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { Task } from '@/lib/models/task';
import type { User } from '@/lib/models/user';
import { PriorityBadge, StatusBadge } from '@/components/ui/primitives';
import { useStepReveal } from '@/components/ui/useStepReveal';
import {
  runPrioritizationAction,
  runStatusUpdateAction,
} from '@/lib/actions/agents';
import type {
  AgentRunResult,
  AgentStep,
  PrioritizationResult,
  StatusUpdateResult,
} from '@/lib/agents/types';

type AgentId = 'prioritize' | 'standup';

const AGENT_META: Record<AgentId, { name: string; icon: LucideIcon; desc: string }> = {
  prioritize: {
    name: 'Prioritize my day',
    icon: Target,
    desc: 'Pick the right tasks to start, with reasoning per item.',
  },
  standup: {
    name: 'Draft status update',
    icon: MessageSquare,
    desc: 'Slack-style async update aggregated from your tasks.',
  },
};

type Run =
  | { kind: 'prioritize'; data: AgentRunResult<PrioritizationResult> }
  | { kind: 'standup'; data: AgentRunResult<StatusUpdateResult> };

interface AgentPanelProps {
  tasksById: Map<string, Task>;
  currentUser: User;
  onClose: () => void;
  onOpen: (taskId: string) => void;
}

export function AgentPanel({ tasksById, currentUser, onClose, onOpen }: AgentPanelProps) {
  const [active, setActive] = useState<AgentId | null>(null);
  const [run, setRun] = useState<Run | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const launch = async (id: AgentId) => {
    setActive(id);
    setRun(null);
    setError(null);
    setRunning(true);
    if (id === 'prioritize') {
      const res = await runPrioritizationAction();
      setRunning(false);
      if (res.ok) setRun({ kind: 'prioritize', data: res.data });
      else setError(res.error);
    } else {
      const res = await runStatusUpdateAction(currentUser.id);
      setRunning(false);
      if (res.ok) setRun({ kind: 'standup', data: res.data });
      else setError(res.error);
    }
  };

  const reset = () => {
    setActive(null);
    setRun(null);
    setRunning(false);
    setError(null);
  };

  const traceSteps: AgentStep[] | null = run ? run.data.steps : running ? [] : null;
  const reveal = useStepReveal(traceSteps);

  return (
    <>
      <div
        className="flex items-center gap-2.5 border-b border-border px-[18px] py-3.5"
        style={{ background: 'linear-gradient(180deg, var(--ai-soft) 0%, var(--card) 100%)' }}
      >
        <div className="bg-ai inline-flex h-7 w-7 items-center justify-center rounded-[7px] text-white">
          <Bot size={16} />
        </div>
        <div className="flex-1">
          <div className="text-[12.5px] font-semibold">DevLog Agents</div>
          <div className="text-muted text-[11.5px]">
            Multi-step assistants for your backlog
          </div>
        </div>
        <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={onClose}>
          <X size={14} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {!active && (
          <>
            <div className="text-muted mb-2 text-[11px] uppercase tracking-[0.04em]">
              Run an agent
            </div>
            <div className="flex flex-col gap-2">
              {(Object.keys(AGENT_META) as AgentId[]).map((id) => {
                const meta = AGENT_META[id];
                const I = meta.icon;
                return (
                  <button
                    key={id}
                    type="button"
                    className="card bg-card flex cursor-pointer items-start gap-3 border border-border p-3.5 text-left"
                    onClick={() => launch(id)}
                  >
                    <div className="bg-ai-soft text-ai inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg">
                      <I size={16} />
                    </div>
                    <div>
                      <div className="mb-0.5 text-[12.5px] font-medium">{meta.name}</div>
                      <div className="text-muted text-[11.5px] leading-[1.45]">
                        {meta.desc}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="text-muted bg-muted mt-5 rounded-lg p-3 text-[11.5px] leading-normal">
              <Sparkles
                size={11}
                className="text-ai mr-1 inline align-middle"
              />
              Each agent runs <span className="font-medium">multiple steps</span> — scans state, reasons over
              it, then produces output you can act on. Open any task and try the inline{' '}
              <span className="font-medium">Decompose</span> agent too.
            </div>
          </>
        )}

        {active && (
          <>
            <div className="mb-3.5 flex items-center gap-2">
              <button type="button" className="btn btn-ghost btn-sm" onClick={reset}>
                <ChevronRight size={11} className="rotate-180" />
                Back
              </button>
              <span className="font-medium">{AGENT_META[active].name}</span>
            </div>

            {/* Trace */}
            <div className="mb-4 flex flex-col gap-2">
              {reveal.visibleSteps.map((s, i) => (
                <div
                  key={i}
                  className="ai-step flex items-start gap-2.5 py-1.5 text-[13px]"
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
              {(running || !reveal.done) && (
                <div className="ai-step ai-loading text-muted flex items-center gap-2.5 py-1.5 text-[12.5px]">
                  <Sparkles size={12} className="text-ai" />
                  thinking…
                </div>
              )}
            </div>

            {error && (
              <div className="rounded-lg border border-[var(--destructive)] p-2.5 text-[12.5px] text-[var(--destructive)]">
                {error}
              </div>
            )}

            {/* Result panels */}
            {run?.kind === 'prioritize' && reveal.done && (
              <PrioritizeResult run={run.data} tasksById={tasksById} onOpen={onOpen} />
            )}
            {run?.kind === 'standup' && reveal.done && (
              <StandupResult run={run.data} onRegenerate={() => launch('standup')} />
            )}
          </>
        )}
      </div>
    </>
  );
}

function PrioritizeResult({
  run,
  tasksById,
  onOpen,
}: {
  run: AgentRunResult<PrioritizationResult>;
  tasksById: Map<string, Task>;
  onOpen: (taskId: string) => void;
}) {
  return (
    <div className="ai-panel ai-step p-3.5">
      <div className="mb-2.5 flex items-center gap-1.5 text-[12.5px] font-medium">
        <Target size={13} className="text-ai" />
        Recommended order for today
      </div>
      <div className="flex flex-col gap-2">
        {run.result.recs.map((r) => {
          const task = tasksById.get(r.taskId);
          if (!task) return null;
          return (
            <button
              key={r.taskId}
              type="button"
              className="card bg-card flex cursor-pointer items-start gap-2.5 p-3 text-left"
              onClick={() => onOpen(r.taskId)}
            >
              <div className="bg-ai inline-flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-md text-[11px] font-semibold text-white">
                {r.rank}
              </div>
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex items-center gap-2">
                  <span className="mono text-muted text-[11.5px]">{task.id}</span>
                  <PriorityBadge value={task.priority} />
                  <StatusBadge value={task.status} />
                </div>
                <div className="mb-1 text-[12.5px] font-medium leading-[1.35]">
                  {task.title}
                </div>
                <div className="text-muted text-[11.5px]">
                  Why: {r.reasons.join(' · ')}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function StandupResult({
  run,
  onRegenerate,
}: {
  run: AgentRunResult<StatusUpdateResult>;
  onRegenerate: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard?.writeText(run.result.message);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };
  return (
    <div className="ai-panel ai-step p-3.5">
      <div className="mb-2.5 flex items-center gap-1.5 text-[12.5px] font-medium">
        <MessageSquare size={13} className="text-ai" />
        Draft for #eng-async
      </div>
      <div className="bg-card whitespace-pre-wrap rounded-lg border border-border p-3 text-[13px] leading-[1.55]">
        {run.result.message}
      </div>
      <div className="mt-3 flex gap-2">
        <button type="button" className="btn btn-ai btn-sm" onClick={copy}>
          <Copy size={12} />
          {copied ? 'Copied' : 'Copy'}
        </button>
        <button type="button" className="btn btn-outline btn-sm" onClick={onRegenerate}>
          <RefreshCw size={12} />
          Regenerate
        </button>
      </div>
    </div>
  );
}
