import type { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type { CreateNoteInput, PageQuery, UpdateNoteInput } from '../validation/schemas.js';
import type { Note } from '../types/api.js';

import { searchableText } from '../services/richText.js';

interface NoteRow extends RowDataPacket {
  id: number;
  revision: number;
  title: string;
  content: string | null;
  content_format: Note['format'];
  created_at: Date;
  updated_at: Date;
  category: string;
  color: Note['color'];
  kind: Note['kind'];
  pinned: number;
  favorite: number;
  lifecycle: Note['state'];
  tasks: Note['tasks'] | null;
}
const columns =
  'id,revision,title,content_format,category,color,kind,pinned,favorite,lifecycle,tasks,created_at,updated_at';
function toNote(row: NoteRow): Note {
  return {
    id: row.id,
    revision: row.revision,
    title: row.title,
    content: row.content ?? '',
    format: row.content_format,
    category: row.category,
    color: row.color,
    kind: row.kind,
    pinned: !!row.pinned,
    favorite: !!row.favorite,
    state: row.lifecycle,
    tasks: row.tasks ?? [],
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}
// Build the page and its total with identical predicates. User text only enters as bound data.
function filters(userId: number, query: Partial<PageQuery>) {
  const { section, kind, category, q } = query;
  const conditions = ['user_id=?', 'lifecycle=?'];
  const args: (string | number)[] = [
    userId,
    section === 'archive' || section === 'trash' ? section : 'active',
  ];
  if (section === 'favorites') conditions.push('favorite=1');
  if (category) {
    conditions.push('category=?');
    args.push(category);
  }
  if (kind) {
    conditions.push('kind=?');
    args.push(kind);
  }
  if (q) {
    conditions.push(`(LOCATE(?,title)>0 OR LOCATE(?,COALESCE(search_text,content))>0
      OR EXISTS (SELECT 1 FROM JSON_TABLE(COALESCE(tasks,JSON_ARRAY()),'$[*]'
        COLUMNS (item_text VARCHAR(300) PATH '$.text')) AS items
        WHERE LOCATE(LOWER(?),LOWER(items.item_text))>0))`);
    args.push(q, q, q);
  }
  return { where: conditions.join(' AND '), args };
}
export function noteRepository(db: Pool, userId: number) {
  return {
    async addCollection(name: string) {
      await db.execute(
        'INSERT INTO collections(user_id,name) VALUES (?,?) ON DUPLICATE KEY UPDATE name=name',
        [userId, name],
      );
    },
    async workspace() {
      const [rows] = await db.execute<RowDataPacket[]>(
        `SELECT category, COUNT(CASE WHEN lifecycle='active' THEN 1 END) AS active,
 COUNT(CASE WHEN lifecycle='active' AND favorite THEN 1 END) AS favorites,
 COUNT(CASE WHEN lifecycle='archive' THEN 1 END) AS archived,
 COUNT(CASE WHEN lifecycle='trash' THEN 1 END) AS trashed
 FROM notes WHERE user_id=? GROUP BY category`,
        [userId],
      );
      const [custom] = await db.execute<RowDataPacket[]>(
        'SELECT name FROM collections WHERE user_id=? ORDER BY name',
        [userId],
      );
      const total = (key: string) => rows.reduce((sum, row) => sum + Number(row[key]), 0);
      const names = new Set<string>([
        'Personal',
        'Work',
        'Ideas',
        ...custom.map((r) => r.name),
        ...rows.map((r) => r.category),
      ]);
      return {
        collections: [...names],
        all: total('active'),
        favorites: total('favorites'),
        archive: total('archived'),
        trash: total('trashed'),
      };
    },
    async create(input: CreateNoteInput) {
      const [result] = await db.execute<ResultSetHeader>(
        'INSERT INTO notes(user_id,title,content,content_format,category,color,kind,pinned,favorite,tasks,search_text) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
        [
          userId,
          input.title,
          input.content ?? null,
          input.format ?? 'text',
          input.category ?? 'Personal',
          input.color ?? 'ivory',
          input.kind ?? 'text',
          input.pinned ?? false,
          input.favorite ?? false,
          JSON.stringify(input.tasks ?? []),
          input.format === 'html' ? searchableText(input.content ?? '') : null,
        ],
      );
      return result.insertId;
    },
    async find(id: number) {
      const [rows] = await db.execute<NoteRow[]>(
        `SELECT ${columns},content FROM notes WHERE user_id=? AND id=?`,
        [userId, id],
      );
      return rows[0] && toNote(rows[0]);
    },
    async list(query: PageQuery) {
      const { where, args } = filters(userId, query);
      const order = query.sort === 'title' ? 'title ASC,id ASC' : 'updated_at DESC,id DESC';
      const [rows] = await db.execute<NoteRow[]>(
        `SELECT ${columns},LEFT(content,1024) AS content FROM notes WHERE ${where} ORDER BY pinned DESC,${order} LIMIT ? OFFSET ?`,
        [...args, String(query.limit), String((query.page - 1) * query.limit)],
      );
      return rows.map(toNote);
    },
    async count(query?: PageQuery) {
      const { where, args } = filters(userId, query ?? {});
      const [rows] = await db.execute<(RowDataPacket & { total: number })[]>(
        `SELECT COUNT(*) AS total FROM notes WHERE ${where}`,
        args,
      );
      return rows[0]?.total ?? 0;
    },
    async update(id: number, input: UpdateNoteInput) {
      const [result] = await db.execute<ResultSetHeader>(
        `UPDATE notes SET revision=revision+1,search_text=IF(? IS NULL,search_text,?),title=COALESCE(?,title),content=COALESCE(?,content),content_format=COALESCE(?,content_format),
 category=COALESCE(?,category),color=COALESCE(?,color),kind=COALESCE(?,kind),pinned=COALESCE(?,pinned),favorite=COALESCE(?,favorite),lifecycle=COALESCE(?,lifecycle),tasks=COALESCE(CAST(? AS JSON),tasks)
 WHERE user_id=? AND id=? AND (? IS NULL OR revision=?)`,
        [
          input.content === undefined ? null : 1,
          input.format === 'html' && input.content !== undefined
            ? searchableText(input.content)
            : null,
          input.title ?? null,
          input.content ?? null,
          input.content === undefined ? null : (input.format ?? 'text'),
          input.category ?? null,
          input.color ?? null,
          input.kind ?? null,
          input.pinned ?? null,
          input.favorite ?? null,
          input.state ?? null,
          input.tasks ? JSON.stringify(input.tasks) : null,
          userId,
          id,
          input.expectedRevision ?? null,
          input.expectedRevision ?? null,
        ],
      );
      return result.affectedRows === 1;
    },
    async remove(id: number, expectedRevision: number) {
      const [result] = await db.execute<ResultSetHeader>(
        'DELETE FROM notes WHERE user_id=? AND id=? AND revision=?',
        [userId, id, expectedRevision],
      );
      return result.affectedRows === 1;
    },
  };
}
