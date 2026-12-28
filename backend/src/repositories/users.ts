import type { PoolConnection, Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type { PublicUser } from '../types/api.js';

export interface UserRow extends RowDataPacket {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  created_at: Date;
  updated_at: Date;
}

export function userRepository(db: Pool | PoolConnection) {
  return {
    async create(name: string, email: string, passwordHash: string) {
      const [result] = await db.execute<ResultSetHeader>(
        'INSERT INTO users (name,email,password_hash) VALUES (?,?,?)',
        [name, email, passwordHash],
      );
      return result.insertId;
    },
    async findForLogin(email: string) {
      const [rows] = await db.execute<UserRow[]>(
        'SELECT id,name,email,password_hash,created_at,updated_at FROM users WHERE email = ?',
        [email],
      );
      return rows[0];
    },
    async findPublic(id: number): Promise<PublicUser | undefined> {
      const [rows] = await db.execute<
        (RowDataPacket & Pick<UserRow, 'id' | 'name' | 'email' | 'created_at'>)[]
      >('SELECT id,name,email,created_at FROM users WHERE id = ?', [id]);
      const row = rows[0];
      if (!row) return undefined;
      return {
        id: row.id,
        name: row.name,
        email: row.email,
        createdAt: row.created_at.toISOString(),
      };
    },
  };
}
