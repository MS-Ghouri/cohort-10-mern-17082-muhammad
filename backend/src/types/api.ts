export interface PublicUser {
  id: number;
  name: string;
  email: string;
  createdAt: string;
}
export interface Note {
  id: number;
  title: string;
  content: string;
  format: 'text' | 'html';
  createdAt: string;
  updatedAt: string;
}
export interface NoteSummary extends Omit<Note, 'content' | 'format'> {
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
