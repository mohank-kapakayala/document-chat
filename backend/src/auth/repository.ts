import type pg from "pg";
import type { PublicUser } from "./schemas.ts";

export interface UserRecord extends PublicUser {
  passwordHash: string;
}

/** Storage for users and sessions. Session tokens are only ever seen hashed. */
export interface AuthRepository {
  /** Returns null when the email is already registered. */
  createUser(input: { email: string; name: string; passwordHash: string }): Promise<PublicUser | null>;
  findUserByEmail(email: string): Promise<UserRecord | null>;
  createSession(input: { tokenHash: Buffer; userId: string; expiresAt: Date }): Promise<void>;
  /** The session's user, if the session exists and has not expired. */
  findSessionUser(tokenHash: Buffer, now: Date): Promise<PublicUser | null>;
  deleteSession(tokenHash: Buffer): Promise<void>;
  deleteExpiredSessions(now: Date): Promise<number>;
  /**
   * Deletes the user and, in Postgres, everything they own (sessions, documents, versions,
   * chunks, chats, messages) by foreign-key cascade. Returns false if there was no such user.
   */
  deleteUser(userId: string): Promise<boolean>;
}

const UNIQUE_VIOLATION = "23505";

export function createPgAuthRepository(pool: pg.Pool): AuthRepository {
  return {
    async createUser({ email, name, passwordHash }) {
      try {
        const { rows } = await pool.query<PublicUser>(
          `insert into users (email, name, password_hash) values ($1, $2, $3)
           returning id, email, name`,
          [email, name, passwordHash],
        );
        return rows[0]!;
      } catch (err) {
        if ((err as { code?: string }).code === UNIQUE_VIOLATION) return null;
        throw err;
      }
    },

    async findUserByEmail(email) {
      const { rows } = await pool.query<UserRecord>(
        `select id, email, name, password_hash as "passwordHash"
         from users where lower(email) = lower($1)`,
        [email],
      );
      return rows[0] ?? null;
    },

    async createSession({ tokenHash, userId, expiresAt }) {
      await pool.query(
        "insert into sessions (token_hash, user_id, expires_at) values ($1, $2, $3)",
        [tokenHash, userId, expiresAt],
      );
    },

    async findSessionUser(tokenHash, now) {
      const { rows } = await pool.query<PublicUser>(
        `select u.id, u.email, u.name
         from sessions s join users u on u.id = s.user_id
         where s.token_hash = $1 and s.expires_at > $2`,
        [tokenHash, now],
      );
      return rows[0] ?? null;
    },

    async deleteSession(tokenHash) {
      await pool.query("delete from sessions where token_hash = $1", [tokenHash]);
    },

    async deleteUser(userId) {
      const { rowCount } = await pool.query("delete from users where id = $1", [userId]);
      return (rowCount ?? 0) > 0;
    },

    async deleteExpiredSessions(now) {
      const { rowCount } = await pool.query("delete from sessions where expires_at <= $1", [now]);
      return rowCount ?? 0;
    },
  };
}
