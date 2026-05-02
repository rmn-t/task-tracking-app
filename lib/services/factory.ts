import 'server-only';
import { TaskService } from './TaskService';

let _tasks: TaskService | null = null;

export function getTaskService(): TaskService {
  return (_tasks ??= new TaskService());
}
