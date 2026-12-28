import { randomUUID } from 'node:crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import type { Pool, PoolConnection } from 'mysql2/promise';
import { sessionSeconds } from '../config/session.js';
import { AppError } from '../errors/AppError.js';
import { userRepository } from '../repositories/users.js';
import { sessionRepository } from '../repositories/sessions.js';
import { noteRepository } from '../repositories/notes.js';
import type { LoginInput, RegisterInput } from '../validation/schemas.js';

const rounds = 11;
const issuer = 'notesify';
const audience = 'notesify-web';
// Do the same password work when an email is missing.
const dummyHash = bcrypt.hash(randomUUID(), rounds);
export interface Session {
  id: string;
  userId: number;
  expiresAt: string;
}

export function authService(pool: Pool, key: Buffer) {
  const users = userRepository(pool);
  const sessions = sessionRepository(pool);

  async function startSession(db: Pool | PoolConnection, userId: number) {
    const user = await userRepository(db).findPublic(userId);
    if (!user) throw new AppError(401, 'Sign in again');
    const id = randomUUID();
    const exp = Math.floor(Date.now() / 1000) + sessionSeconds;
    const expiresAt = new Date(exp * 1000);
    const token = jwt.sign({ exp }, key, {
      algorithm: 'HS256',
      subject: String(userId),
      jwtid: id,
      issuer,
      audience,
    });
    await sessionRepository(db).create(id, userId, expiresAt);
    return { token, user, sessionId: id, expiresAt: expiresAt.toISOString() };
  }
  return {
    async register({ name, email, password }: RegisterInput) {
      const hash = await bcrypt.hash(password, rounds);
      // Keep the expiry range delete outside the registration transaction.
      await sessions.removeExpired();
      const db = await pool.getConnection();
      try {
        await db.beginTransaction();
        const id = await userRepository(db).create(name, email, hash);
        const result = await startSession(db, id);
        await db.commit();
        return result;
      } catch (error) {
        await db.rollback();
        if (error instanceof Error && 'code' in error && error.code === 'ER_DUP_ENTRY') {
          throw new AppError(409, 'This email is already registered.');
        }
        throw error;
      } finally {
        db.release();
      }
    },
    async login({ email, password }: LoginInput) {
      const user = await users.findForLogin(email);
      const valid = await bcrypt.compare(password, user?.password_hash ?? (await dummyHash));
      if (!valid || !user) throw new AppError(401, 'Invalid email or password');
      await sessions.removeExpired();
      return startSession(pool, user.id);
    },
    async authenticate(token: unknown): Promise<Session> {
      const invalid = new AppError(401, 'Sign in again');
      if (typeof token !== 'string') throw invalid;
      let payload: string | jwt.JwtPayload;
      try {
        payload = jwt.verify(token, key, { algorithms: ['HS256'], issuer, audience });
      } catch {
        throw invalid;
      }
      if (typeof payload === 'string' || !payload.jti || !payload.exp || !payload.sub)
        throw invalid;
      const userId = Number(payload.sub);
      if (
        !Number.isSafeInteger(userId) ||
        userId < 1 ||
        !(await sessions.active(payload.jti, userId))
      )
        throw invalid;
      return { id: payload.jti, userId, expiresAt: new Date(payload.exp * 1000).toISOString() };
    },
    async profile(session: Session) {
      const user = await users.findPublic(session.userId);
      if (!user) throw new AppError(401, 'Sign in again');
      const workspace = await noteRepository(pool, user.id).workspace();
      return {
        user,
        collections: workspace.collections,
        noteCount: workspace.all,
        sessionId: session.id,
        expiresAt: session.expiresAt,
      };
    },
    async logout(session: Session) {
      await sessions.remove(session.id, session.userId);
    },
  };
}
export type AuthService = ReturnType<typeof authService>;
