"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireUser } from "../auth";
import { hashPassword, verifyPassword } from "../auth";
import { store } from "../store";

export type FormState = { error?: string; success?: string } | undefined;

const profileSchema = z.object({
  first_name: z.string().min(1, "First name is required"),
  last_name: z.string().optional(),
  email: z.string().email("Enter a valid email"),
});

export async function updateProfile(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = profileSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  const { first_name, last_name, email } = parsed.data;
  const existing = await store.findUserByEmail(email);
  if (existing && existing.id !== user.id) return { error: "That email is already in use" };
  await store.updateUser(user.id, { first_name, last_name, email });
  revalidatePath("/settings");
  return { success: "Profile updated" };
}

const passwordSchema = z.object({
  current_password: z.string().min(1, "Enter your current password"),
  new_password: z.string().min(8, "New password must be at least 8 characters"),
});

export async function changePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = passwordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  if (!(await verifyPassword(parsed.data.current_password, user.password_hash))) {
    return { error: "Current password is incorrect" };
  }
  await store.updateUser(user.id, { password_hash: await hashPassword(parsed.data.new_password) });
  return { success: "Password changed" };
}

const accountSchema = z.object({
  name: z.string().min(1, "Workspace name is required"),
  timezone: z.string().optional(),
});

export async function updateAccount(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = accountSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  await store.updateAccount(user.account_id, { name: parsed.data.name, timezone: parsed.data.timezone || "UTC" });
  revalidatePath("/settings");
  return { success: "Workspace updated" };
}
