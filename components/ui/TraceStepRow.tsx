'use client';

import { ChevronRight, Flame, MessageSquare, Search, Zap } from 'lucide-react';
import type { AgentStep } from '@/lib/shared/agents/types';

export function TraceStepRow({ step }: { step: AgentStep }) {
  if (step.kind === 'warn') {
    return (
      <div className="ai-step flex items-start gap-2.5 py-1.5 text-[13px]">
        <Flame size={12} className="mt-1 text-[var(--warning)]" />
        <span className="text-foreground leading-normal">{step.text}</span>
      </div>
    );
  }
  if (step.kind === 'question') {
    return (
      <div className="ai-step flex items-start gap-2.5 py-1.5 text-[13px]">
        <MessageSquare size={12} className="mt-1 text-[var(--info)]" />
        <span className="text-muted-foreground leading-normal">{step.text}</span>
      </div>
    );
  }
  if (step.kind === 'tool_call') {
    return (
      <div className="ai-step flex items-start gap-2.5 py-1.5 text-[13px]">
        <Search size={12} className="text-ai mt-1" />
        <span className="mono text-foreground leading-normal text-[12px]">{step.text}</span>
      </div>
    );
  }
  if (step.kind === 'tool_result') {
    return (
      <div className="ai-step flex items-start gap-2.5 py-1.5 pl-5 text-[12.5px]">
        <Zap size={11} className="text-muted-foreground mt-1" />
        <span className="text-muted-foreground leading-normal">{step.text}</span>
      </div>
    );
  }
  return (
    <div className="ai-step flex items-start gap-2.5 py-1.5 text-[13px]">
      <ChevronRight size={12} className="text-muted-foreground mt-1" />
      <span className="text-muted-foreground leading-normal">{step.text}</span>
    </div>
  );
}
