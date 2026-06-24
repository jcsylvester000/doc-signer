"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "../auth";
import { store } from "../store";
import { token, uuid, nowISO } from "../utils";
import type { Template, Field, SchemaItem, TemplateSubmitter } from "../types";

/** Create an empty template (documents added via upload API which patches schema). */
export async function createTemplate(name: string): Promise<string> {
  const user = await requireUser();
  const firstSubmitter: TemplateSubmitter = { uuid: uuid(), name: "First Party", order: 1 };
  const t: Template = {
    id: uuid(),
    account_id: user.account_id,
    author_id: user.id,
    name: name?.trim() || "Untitled Document",
    slug: token(12),
    folder: null,
    schema: [],
    fields: [],
    submitters: [firstSubmitter],
    shared_link: false,
    archived_at: null,
    created_at: nowISO(),
    updated_at: nowISO(),
  };
  await store.createTemplate(t);
  revalidatePath("/templates");
  return t.id;
}

export interface TemplateSavePayload {
  name?: string;
  schema?: SchemaItem[];
  fields?: Field[];
  submitters?: TemplateSubmitter[];
}

export async function saveTemplate(id: string, payload: TemplateSavePayload): Promise<void> {
  const user = await requireUser();
  const t = await store.findTemplate(id);
  if (!t || t.account_id !== user.account_id) throw new Error("NOT_FOUND");
  await store.updateTemplate(id, {
    name: payload.name ?? t.name,
    schema: payload.schema ?? t.schema,
    fields: payload.fields ?? t.fields,
    submitters: payload.submitters ?? t.submitters,
  });
  revalidatePath(`/templates/${id}`);
  revalidatePath("/templates");
}

export async function archiveTemplate(id: string): Promise<void> {
  const user = await requireUser();
  const t = await store.findTemplate(id);
  if (!t || t.account_id !== user.account_id) throw new Error("NOT_FOUND");
  await store.archiveTemplate(id);
  revalidatePath("/templates");
}

export async function setTemplateFolder(id: string, folder: string | null): Promise<void> {
  const user = await requireUser();
  const t = await store.findTemplate(id);
  if (!t || t.account_id !== user.account_id) throw new Error("NOT_FOUND");
  await store.updateTemplate(id, { folder: folder?.trim() || null });
  revalidatePath("/templates");
}

export async function cloneTemplate(id: string): Promise<string> {
  const user = await requireUser();
  const t = await store.findTemplate(id);
  if (!t || t.account_id !== user.account_id) throw new Error("NOT_FOUND");
  const copy: Template = {
    ...t,
    id: uuid(),
    name: `${t.name} (copy)`,
    slug: token(12),
    // deep-ish copy of structural JSON so edits don't mutate the original
    schema: t.schema.map((d) => ({ ...d })),
    fields: t.fields.map((f) => ({ ...f, areas: f.areas.map((a) => ({ ...a })), options: f.options?.map((o) => ({ ...o })) })),
    submitters: t.submitters.map((s) => ({ ...s })),
    archived_at: null,
    created_at: nowISO(),
    updated_at: nowISO(),
  };
  await store.createTemplate(copy);
  revalidatePath("/templates");
  return copy.id;
}

export async function restoreTemplate(id: string): Promise<void> {
  const user = await requireUser();
  const t = await store.findTemplate(id);
  if (!t || t.account_id !== user.account_id) throw new Error("NOT_FOUND");
  await store.restoreTemplate(id);
  revalidatePath("/templates");
}
