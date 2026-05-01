import type { User } from '@/lib/models/user';

export function AssigneeAvatar({ user }: { user: User }) {
  return (
    <span
      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-medium text-white"
      style={{ backgroundColor: user.color }}
      title={user.name}
    >
      {user.initials}
    </span>
  );
}
