import type { Knex } from 'knex';
export async function up(db: Knex) {
  await db.raw(`CREATE TABLE collections (
 user_id INT UNSIGNED NOT NULL,
 name VARCHAR(40) NOT NULL,
 PRIMARY KEY(user_id,name),
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
 ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`);
}
export async function down(db: Knex) {
  await db.schema.dropTable('collections');
}
