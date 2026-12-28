import type { Knex } from 'knex';

export async function up(db: Knex) {
  await db.raw(`ALTER TABLE notes
 ADD category VARCHAR(40) NOT NULL DEFAULT 'Personal',
 ADD color ENUM('ivory','sage','sand','clay') NOT NULL DEFAULT 'ivory',
 ADD kind ENUM('text','checklist','idea','journal','meeting') NOT NULL DEFAULT 'text',
 ADD tasks JSON NULL,
 ADD pinned BOOLEAN NOT NULL DEFAULT FALSE,
 ADD favorite BOOLEAN NOT NULL DEFAULT FALSE,
 ADD lifecycle ENUM('active','archive','trash') NOT NULL DEFAULT 'active',
 ADD INDEX idx_notes_workspace(user_id,lifecycle,pinned,updated_at,id)`);
}
export async function down(db: Knex) {
  await db.raw(
    'ALTER TABLE notes DROP INDEX idx_notes_workspace, DROP COLUMN category, DROP COLUMN color, DROP COLUMN kind, DROP COLUMN tasks, DROP COLUMN pinned, DROP COLUMN favorite, DROP COLUMN lifecycle',
  );
}
