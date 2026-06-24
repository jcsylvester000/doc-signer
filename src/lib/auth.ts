import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { store } from "./store";
import { token, nowISO } from "./utils";
import type { User } from "./types";

const SESSION_COOKIE = "docsigner_session";
const SESSION_DAYS = 30;

export async function hashPassword(pw: string): Promise<string> {
  return bcrypt.hash(pw, 10);
}
export async function verifyPassword(pw: string, hash: string): Promise<boolean> {
  return bcrypt.compare(pw, hash);
}

export async function createSession(userId: string): Promise<string> {
  const t = token(40);
  const expires = new Date(Date.now() + SESSION_DAYS * 864e5);
  await store.createSession({ token: t, user_id: userId, created_at: nowISO(), expires_at: expires.toISOString() });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, t, {
    httpOnly: true, sameSite: "lax", path: "/",
    secure: process.env.NODE_ENV === "production", expires,
  });
  return t;
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const t = jar.get(SESSION_COOKIE)?.value;
  if (t) await store.deleteSession(t);
  jar.delete(SESSION_COOKIE);
}

// Deduped per request: layout + page + actions share one session+user lookup (single SQL join).
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const jar = await cookies();
  const t = jar.get(SESSION_COOKIE)?.value;
  if (!t) return null;
  const row = await store.findSessionWithUser(t);
  if (!row) return null;
  if (new Date(row.session.expires_at) < new Date()) {
    store.deleteSession(t).catch(() => {});
    return null;
  }
  return row.user;
});

export async function requireUser(): Promise<User> {
  const u = await getCurrentUser();
  if (!u) throw new Error("UNAUTHORIZED");
  return u;
}

export { SESSION_COOKIE };
