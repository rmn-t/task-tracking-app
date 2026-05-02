import { HttpClient } from './HttpClient';
import type { CreateTaskInput, Task, UpdateTaskInput } from '@/lib/shared/models/task';

export class TaskClient extends HttpClient {
  list = () => this.request<Task[]>('/tasks');

  create = (input: CreateTaskInput) =>
    this.request<Task>('/tasks', { method: 'POST', json: input });

  update = (id: string, patch: UpdateTaskInput) =>
    this.request<Task>(`/tasks/${id}`, { method: 'PATCH', json: patch });

  remove = (id: string) =>
    this.request<{ id: string }>(`/tasks/${id}`, { method: 'DELETE' });

  addSubtasks = (id: string, titles: string[]) =>
    this.request<Task>(`/tasks/${id}/subtasks`, {
      method: 'POST',
      json: { titles },
    });

  toggleSubtask = (id: string, subtaskId: string) =>
    this.request<Task>(`/tasks/${id}/subtasks`, {
      method: 'PATCH',
      json: { subtaskId },
    });
}
