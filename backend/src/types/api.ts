export interface PublicUser {
  id: number;
  name: string;
  email: string;
  createdAt: string;
}
export interface Note {
  revision: number;
  category: string;
  color: 'ivory' | 'sage' | 'sand' | 'clay';
  kind: 'text' | 'checklist' | 'idea' | 'journal' | 'meeting';
  pinned: boolean;
  favorite: boolean;
  state: 'active' | 'archive' | 'trash';
  tasks: { text: string; done: boolean }[];
  id: number;
  title: string;
  content: string;
  format: 'text' | 'html';
  createdAt: string;
  updatedAt: string;
}
export interface NoteSummary extends Omit<Note, 'content' | 'format' | 'tasks' | 'revision'> {
  taskCount: number;
  completed: number;
  preview: string;
}
export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
export interface ApiSuccess<T> {
  status: 'success';
  data: T;
  meta?: PageMeta;
}
export interface ApiError {
  status: 'error';
  message: string;
  errors?: { field: string; message: string }[];
}
