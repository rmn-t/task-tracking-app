export interface User {
  id: string;
  name: string;
  initials: string;
  color: string;
}

export const USERS: readonly User[] = [
  { id: 'u1', name: 'Anna K.',   initials: 'AK', color: 'oklch(0.55 0.18 285)' },
  { id: 'u2', name: 'Bohdan M.', initials: 'BM', color: 'oklch(0.55 0.16 35)'  },
  { id: 'u3', name: 'Olya R.',   initials: 'OR', color: 'oklch(0.55 0.16 155)' },
  { id: 'u4', name: 'Taras L.',  initials: 'TL', color: 'oklch(0.55 0.16 240)' },
  { id: 'u5', name: 'Iryna S.',  initials: 'IS', color: 'oklch(0.55 0.16 70)'  },
] as const;

const USER_BY_ID = new Map(USERS.map(u => [u.id, u]));

export function findNullableUser(id: string | null | undefined): User | null {
  if (!id) return null;
  return USER_BY_ID.get(id) ?? null;
}

export const CURRENT_USER_ID = USERS[0].id;
