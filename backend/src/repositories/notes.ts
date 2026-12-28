import type { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type { CreateNoteInput, PageQuery, UpdateNoteInput } from '../validation/schemas.js';
import type { Note } from '../types/api.js';

interface NoteRow extends RowDataPacket {
  id: number;
  user_id: number;
  title: string;
  content: string | null;
  content_format: Note['format'];
  created_at: Date;
  updated_at: Date;
}
function toNote(row: NoteRow): Note {
  return {
    id: row.id,
    title: row.title,
    format: row.content_format,
    content: row.content ?? '',
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

// Supply the authenticated user's ID separately from the validated note body.
export function noteRepository(db: Pool, userId: number) {
  return {
    async create(input: CreateNoteInput) {
      const [result] = await db.execute<ResultSetHeader>(
        'INSERT INTO notes (user_id,title,content,content_format) VALUES (?,?,?,?)',
        [userId, input.title, input.content ?? null, input.format ?? 'text'],
      );
      return result.insertId;
    },
    async find(id: number) {
      const [rows] = await db.execute<NoteRow[]>(
        'SELECT id,user_id,title,content,content_format,created_at,updated_at FROM notes WHERE user_id = ? AND id = ?',
        [userId, id],
      );
      return rows[0] && toNote(rows[0]);
    },
    async list({ page, limit }: PageQuery) {
      // Only fetch a bounded prefix for dashboard summaries. Detail reads use find().
      const [rows] = await db.execute<NoteRow[]>(
        `SELECT id,user_id,title,LEFT(content,1024) AS content,content_format,created_at,updated_at FROM notes
         WHERE user_id = ? ORDER BY updated_at DESC,id DESC LIMIT ? OFFSET ?`,
        [userId, String(limit), String((page - 1) * limit)],
      );
      return rows.map(toNote);
    },
    async count() {
      const [rows] = await db.execute<(RowDataPacket & { total: number })[]>(
        'SELECT COUNT(*) AS total FROM notes WHERE user_id = ?',
        [userId],
      );
      return rows[0]?.total ?? 0;
    },
    async update(id: number, input: UpdateNoteInput) {
      const [result] = await db.execute<ResultSetHeader>(
        `UPDATE notes SET title=COALESCE(?,title), content=COALESCE(?,content), content_format=COALESCE(?,content_format)
         WHERE user_id = ? AND id = ?`,
        [
          input.title ?? null,
          input.content ?? null,
          input.content === undefined ? null : (input.format ?? 'text'),
          userId,
          id,
        ],
      );
      return result.affectedRows === 1;
    },
    async remove(id: number) {
      const [result] = await db.execute<ResultSetHeader>(
        'DELETE FROM notes WHERE user_id = ? AND id = ?',
        [userId, id],
      );
      return result.affectedRows === 1;
    },
  };
}
