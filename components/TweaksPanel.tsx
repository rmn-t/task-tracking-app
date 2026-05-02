'use client';

import { useEffect, useState } from 'react';
import { Moon, Settings, Sun, X } from 'lucide-react';

type Theme = 'light' | 'dark';

const STORAGE_KEY = 'devlog.theme';

export function TweaksPanel({ onResetSeed }: { onResetSeed: () => void }) {
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState<Theme>('light');

  useEffect(() => {
    const stored = (typeof window !== 'undefined' && localStorage.getItem(STORAGE_KEY)) as Theme | null;
    const initial: Theme = stored ?? 'light';
    setTheme(initial);
    document.body.dataset.theme = initial;
  }, []);

  const setThemeAndPersist = (t: Theme) => {
    setTheme(t);
    document.body.dataset.theme = t;
    try {
      localStorage.setItem(STORAGE_KEY, t);
    } catch {}
  };

  return (
    <>
      <button
        type="button"
        className="btn btn-outline btn-icon fixed bottom-4 right-4 z-40 shadow-[var(--shadow-md)]"
        title="Tweaks"
        onClick={() => setOpen((o) => !o)}
      >
        <Settings size={14} />
      </button>

      {open && (
        <div className="card fixed bottom-[60px] right-4 z-40 flex w-60 flex-col gap-3 p-3.5 shadow-[var(--shadow-lg)]">
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-semibold">Tweaks</span>
            <button
              type="button"
              className="btn btn-ghost btn-icon btn-sm"
              onClick={() => setOpen(false)}
            >
              <X size={12} />
            </button>
          </div>

          <div>
            <div className="text-muted mb-1.5 text-[10.5px] uppercase tracking-[0.04em]">
              Theme
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                className="btn btn-outline btn-sm flex-1"
                onClick={() => setThemeAndPersist('light')}
                style={theme === 'light' ? { borderColor: 'var(--ai)' } : undefined}
              >
                <Sun size={12} />
                Light
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm flex-1"
                onClick={() => setThemeAndPersist('dark')}
                style={theme === 'dark' ? { borderColor: 'var(--ai)' } : undefined}
              >
                <Moon size={12} />
                Dark
              </button>
            </div>
          </div>

          <div>
            <div className="text-muted mb-1.5 text-[10.5px] uppercase tracking-[0.04em]">
              Demo
            </div>
            <button
              type="button"
              className="btn btn-outline btn-sm w-full"
              onClick={onResetSeed}
            >
              Reset seed data
            </button>
          </div>

          <div className="text-muted border-t border-border pt-2 text-[10.5px] leading-normal">
            Shortcuts: <span className="kbd">C</span> create · <span className="kbd">A</span> agents ·{' '}
            <span className="kbd">S</span> search · <span className="kbd">1</span>/<span className="kbd">2</span>{' '}
            view
          </div>
        </div>
      )}
    </>
  );
}
