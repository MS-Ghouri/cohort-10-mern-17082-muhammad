import type { Pool, PoolConnection, RowDataPacket } from 'mysql2/promise';

export function sessionRepository(db: Pool | PoolConnection) {
  return {
    async removeExpired() {
      await db.execute('DELETE FROM sessions WHERE expires_at <= CURRENT_TIMESTAMP LIMIT 100');
    },
    async create(id: string, userId: number, expiresAt: Date) {
      await db.execute('INSERT INTO sessions (id,user_id,expires_at) VALUES (?,?,?)', [
        id,
        userId,
        expiresAt,
      ]);
    },
    async active(id: string, userId: number) {
      const [rows] = await db.execute<RowDataPacket[]>(
        'SELECT 1 FROM sessions WHERE id=? AND user_id=? AND expires_at > CURRENT_TIMESTAMP',
        [id, userId],
      );
      return rows.length === 1;
    },
    async remove(id: string, userId: number) {
      await db.execute('DELETE FROM sessions WHERE id=? AND user_id=?', [id, userId]);
    },
  };
}
