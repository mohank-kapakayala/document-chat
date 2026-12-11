import { randomUUID } from "node:crypto";
import type { AuthRepository, UserRecord } from "./repository.ts";

/** In-memory AuthRepository with the same semantics as the Postgres one. Data is lost on restart. */
export function createMemoryAuthRepository() {
  const users: UserRecord[] = [];
  const sessions = new Map<string, { userId: string; expiresAt: Date }>();
  const key = (b: Buffer) => b.toString("hex");

  const repo: AuthRepository = {
    async createUser({ email, name, passwordHash }) {
      if (users.some((u) => u.email.toLowerCase() === email.toLowerCase())) return null;
      const user = { id: randomUUID(), email, name, passwordHash };
      users.push(user);
      return { id: user.id, email, name };
    },
    async findUserByEmail(email) {
      return users.find((u) => u.email.toLowerCase() === email.toLowerCase()) ?? null;
    },
    async createSession({ tokenHash, userId, expiresAt }) {
      sessions.set(key(tokenHash), { userId, expiresAt });
    },
    async findSessionUser(tokenHash, now) {
      const s = sessions.get(key(tokenHash));
      if (!s || s.expiresAt <= now) return null;
      const u = users.find((x) => x.id === s.userId);
      return u ? { id: u.id, email: u.email, name: u.name } : null;
    },
    async deleteSession(tokenHash) {
      sessions.delete(key(tokenHash));
    },
    async deleteExpiredSessions(now) {
      let n = 0;
      for (const [k, s] of sessions) if (s.expiresAt <= now && sessions.delete(k)) n++;
      return n;
    },
  };
  return { repo, users, sessions };
}
