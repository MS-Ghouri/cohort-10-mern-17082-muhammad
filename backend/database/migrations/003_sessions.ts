import type { Knex } from 'knex';

export async function up(db: Knex) {
  await db.raw(`CREATE TABLE sessions (
    id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
    user_id INT UNSIGNED NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_sessions_expiry (expires_at)
  ) ENGINE=InnoDB`);
}

export async function down(db: Knex) {
  await db.schema.dropTable('sessions');
}
