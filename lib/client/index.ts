import { AgentClient } from './AgentClient';
import { SeedClient } from './SeedClient';
import { TaskClient } from './TaskClient';

const API_BASE = '/api/v1';

export const taskClient = new TaskClient(API_BASE);
export const agentClient = new AgentClient(API_BASE);
export const seedClient = new SeedClient(API_BASE);

export { HttpClient } from './HttpClient';
export { TaskClient } from './TaskClient';
export { AgentClient } from './AgentClient';
export type { OrganizeApplyOutcome, OrganizeApplyResponse } from './AgentClient';
export { SeedClient } from './SeedClient';
