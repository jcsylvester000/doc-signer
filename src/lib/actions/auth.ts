"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { store } from "../store";
import { hashPassword, verifyPassword, createSession, destroySession } from "../auth";

const registerSchema = z.object({
  first_name: z.string().min(1, "First name is required"),
  last_name: z.string().optional(),
  email: z.string().email("Enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export type AuthState = { error?: string } | undefined;

export async function registerAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = registerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }
  const { first_name, last_name, email, password } = parsed.data;
  if (await store.findUserByEmail(email)) {
    return { error: "An account with this email already exists" };
  }
  const account = await store.createAccount(`${first_name}'s Workspace`);
  const user = await store.createUser({
    account_id: account.id,
    email,
    password_hash: await hashPassword(password),
    first_name,
    last_name,
    role: "admin",
  });
  await createSession(user.id);
  redirect("/dashboard");
}

const loginSchema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(1, "Password is required"),
});

export async function loginAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }
  const { email, password } = parsed.data;
  await store.ensureSeed();
  const user = await store.findUserByEmail(email);
  if (!user || !(await verifyPassword(password, user.password_hash))) {
    return { error: "Invalid email or password" };
  }
  await createSession(user.id);
  redirect("/dashboard");
}

export async function logoutAction() {
  await destroySession();
  redirect("/login");
}
