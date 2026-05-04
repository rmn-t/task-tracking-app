'use client';

import { useEffect, useState } from 'react';
import type { AgentStep } from '@/lib/shared/agents/types';

export function useStepReveal(steps: AgentStep[] | null, intervalMs = 320): {
  visibleSteps: AgentStep[];
  done: boolean;
} {
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!steps || steps.length === 0) {
      setCount(0);
      return;
    }
    setCount(1);
    let i = 1;
    const handle = setInterval(() => {
      i += 1;
      setCount(i);
      if (i >= steps.length) clearInterval(handle);
    }, intervalMs);
    return () => clearInterval(handle);
  }, [steps, intervalMs]);

  if (!steps) return { visibleSteps: [], done: false };
  return { visibleSteps: steps.slice(0, count), done: count >= steps.length };
}
