'use client';

import {
  cloneElement,
  isValidElement,
  type CSSProperties,
  type FocusEvent,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import {
  ArrowDown,
  ArrowUp,
  CircleCheck,
  CircleDashed,
  CircleDot,
  Flame,
  type LucideIcon,
} from 'lucide-react';
import type { TaskPriority, TaskStatus } from '@/lib/shared/models/task';
import type { User } from '@/lib/shared/models/user';
import { PRIORITY_LABEL, STATUS_LABEL } from '@/lib/shared/labels';

export function Avatar({ user, size = 22 }: { user: User | null | undefined; size?: number }) {
  if (!user) return null;
  const vars = {
    '--avatar-size': `${size}px`,
    '--avatar-bg': user.color,
    '--avatar-font': size <= 22 ? '10px' : '12px',
  } as CSSProperties;
  return (
    <span className="avatar" style={vars} title={user.name}>
      {user.initials}
    </span>
  );
}

const PRIORITY_ICON: Record<TaskPriority, LucideIcon> = { high: Flame, medium: ArrowUp, low: ArrowDown };

export function PriorityBadge({ value }: { value: TaskPriority }) {
  const I = PRIORITY_ICON[value];
  return (
    <span className={`badge badge-priority-${value}`}>
      <I size={11} />
      {PRIORITY_LABEL[value]}
    </span>
  );
}

const STATUS_ICON_CMP: Record<TaskStatus, LucideIcon> = {
  todo: CircleDashed,
  'in-progress': CircleDot,
  done: CircleCheck,
};

export function StatusBadge({ value }: { value: TaskStatus }) {
  const I = STATUS_ICON_CMP[value];
  return (
    <span className={`badge badge-status-${value}`}>
      <I size={11} />
      {STATUS_LABEL[value]}
    </span>
  );
}

export function statusIconFor(status: TaskStatus): LucideIcon {
  return STATUS_ICON_CMP[status];
}

interface TriggerProps {
  onClick?: (e: MouseEvent) => void;
}

interface DropdownProps {
  trigger: ReactElement<TriggerProps>;
  children: ReactNode;
  align?: 'left' | 'right';
}

export function Dropdown({ trigger, children, align = 'right' }: DropdownProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: globalThis.MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  const triggerWithToggle = isValidElement<TriggerProps>(trigger)
    ? cloneElement<TriggerProps>(trigger, {
        onClick: (e: MouseEvent) => {
          e.stopPropagation();
          setOpen((o) => !o);
        },
      })
    : trigger;

  return (
    <div className="dropdown" ref={ref}>
      {triggerWithToggle}
      {open && (
        <div
          className="dropdown-menu"
          data-align={align}
          onClick={() => setOpen(false)}
        >
          {children}
        </div>
      )}
    </div>
  );
}

export function DropdownItem({
  icon: Icon,
  children,
  onClick,
  destructive,
}: {
  icon?: LucideIcon;
  children: ReactNode;
  onClick?: () => void;
  destructive?: boolean;
}) {
  return (
    <button type="button" className={`dropdown-item${destructive ? ' destructive' : ''}`} onClick={onClick}>
      {Icon && <Icon size={14} />}
      {children}
    </button>
  );
}

export function DropdownSeparator() {
  return <div className="dropdown-sep" />;
}

interface TooltipTriggerProps {
  onMouseEnter?: (e: MouseEvent) => void;
  onMouseLeave?: (e: MouseEvent) => void;
  onFocus?: (e: FocusEvent) => void;
  onBlur?: (e: FocusEvent) => void;
  'aria-describedby'?: string;
}

interface TooltipProps {
  content: ReactNode;
  children: ReactElement<TooltipTriggerProps>;
  placement?: 'top' | 'bottom';
  align?: 'start' | 'center' | 'end';
  delay?: number;
  className?: string;
}

export function Tooltip({
  content,
  children,
  placement = 'bottom',
  align = 'center',
  delay = 150,
  className,
}: TooltipProps) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const timer = useRef<number | null>(null);

  const clearTimer = () => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
  };
  const show = () => {
    clearTimer();
    timer.current = window.setTimeout(() => setOpen(true), delay);
  };
  const hide = () => {
    clearTimer();
    setOpen(false);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  useEffect(() => clearTimer, []);

  const trigger = isValidElement<TooltipTriggerProps>(children)
    ? cloneElement<TooltipTriggerProps>(children, {
        onMouseEnter: show,
        onMouseLeave: hide,
        onFocus: show,
        onBlur: hide,
        'aria-describedby': open ? id : undefined,
      })
    : children;

  const wrapClass = `tooltip-wrap${className ? ` ${className}` : ''}`;

  return (
    <span className={wrapClass}>
      {trigger}
      {open && (
        <span
          id={id}
          role="tooltip"
          className="tooltip"
          data-placement={placement}
          data-align={align}
        >
          {content}
        </span>
      )}
    </span>
  );
}

interface OverlayProps {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
}

export function Dialog({ open, onClose, children, width }: OverlayProps & { width?: number }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;
  const vars = width ? ({ '--dialog-width': `${width}px` } as CSSProperties) : undefined;
  return (
    <div className="dialog-overlay" onClick={onClose}>
      <div className="dialog" style={vars} onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}

export function Sheet({ open, onClose, children, width = 480 }: OverlayProps & { width?: number }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  const vars = { '--sheet-width': `${width}px` } as CSSProperties;
  return (
    <>
      <div className="sheet-overlay" onClick={onClose} />
      <div className="sheet" style={vars}>
        {children}
      </div>
    </>
  );
}
