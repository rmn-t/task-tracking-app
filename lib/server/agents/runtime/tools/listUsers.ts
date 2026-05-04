import { z } from 'zod';
import { USERS, type User } from '@/lib/shared/models/user';
import type { ToolDefinition } from '../types';

const listUsersArgsSchema = z.object({});

export type ListUsersArgs = z.infer<typeof listUsersArgsSchema>;

export function createListUsersTool(): ToolDefinition<ListUsersArgs, User[]> {
  return {
    name: 'list_users',
    description:
      'List all team members with their assigneeIds. Use this to resolve a person mentioned by name in the instruction (e.g. "Anna\'s tasks") into the assigneeId you can pass to list_tasks.',
    argsSchema: listUsersArgsSchema,
    execute: async () => [...USERS],
    summarizeResult: (users) => {
      const noun = users.length === 1 ? 'user' : 'users';
      return `${users.length} ${noun}`;
    },
  };
}
