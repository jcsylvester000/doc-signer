"use server";
import { requireUser } from "../auth";
import { store } from "../store";
import { revalidatePath } from "next/cache";

export async function markAllNotificationsRead(): Promise<void> {
  const user = await requireUser();
  await store.markAllNotificationsRead(user.account_id);
  revalidatePath("/notifications");
  revalidatePath("/dashboard");
}
