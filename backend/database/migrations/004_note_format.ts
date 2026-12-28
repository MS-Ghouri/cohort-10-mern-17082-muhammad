import type { Knex } from 'knex';

export async function up(db: Knex) {
  // Legacy notes can contain literal HTML examples. Never infer a format from their text.
  await db.raw(
    "ALTER TABLE notes ADD COLUMN content_format ENUM('text','html') NOT NULL DEFAULT 'text'",
  );
}

export async function down(db: Knex) {
  await db.schema.alterTable('notes', (table) => table.dropColumn('content_format'));
}
