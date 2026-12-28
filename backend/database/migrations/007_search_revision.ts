import type { Knex } from 'knex';
import { searchableText } from '../../src/services/richText.js';

export async function up(db: Knex) {
  if (!(await db.schema.hasColumn('notes', 'search_text'))) {
    await db.raw(
      'ALTER TABLE notes ADD search_text MEDIUMTEXT NULL, ADD revision INT UNSIGNED NOT NULL DEFAULT 1',
    );
  }
  // Bound memory even for long notes. Preserve the edit timestamp and skip concurrent edits.
  let lastId = 0;
  for (;;) {
    const rows = await db<{ id: number; content: string | null; revision: number }>('notes')
      .select('id', 'content', 'revision')
      .where('id', '>', lastId)
      .where('content_format', 'html')
      .whereNull('search_text')
      .orderBy('id')
      .limit(4);
    if (!rows.length) break;
    for (const row of rows) {
      await db('notes')
        .where({ id: row.id, revision: row.revision })
        .update({
          search_text: searchableText(row.content ?? ''),
          updated_at: db.raw('updated_at'),
        });
      lastId = row.id;
    }
  }
}

export async function down(db: Knex) {
  await db.schema.alterTable('notes', (table) => table.dropColumns('search_text', 'revision'));
}
