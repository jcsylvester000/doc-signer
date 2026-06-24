"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "../auth";
import { store } from "../store";
import { token, uuid, nowISO } from "../utils";
import type { Submission, Submitter, Template } from "../types";

export interface NewSubmitterInput {
  template_submitter_uuid: string;
  name?: string;
  email?: string;
}

async function buildSubmission(template: Template, accountId: string, userId: string, recipients: NewSubmitterInput[], order: "preserved" | "random", requireVerification = false) {
  const submission: Submission = {
    id: uuid(), account_id: accountId, template_id: template.id, created_by_user_id: userId,
    name: template.name, slug: token(14), source: "link", submitters_order: order,
    template_fields: template.fields, template_schema: template.schema,
    require_verification: requireVerification,
    archived_at: null, expire_at: null, created_at: nowISO(), updated_at: nowISO(),
  };
  await store.createSubmission(submission);
  const signers: Submitter[] = [];
  for (let i = 0; i < recipients.length; i++) {
    const r = recipients[i];
    const sub: Submitter = {
      id: uuid(), submission_id: submission.id, uuid: r.template_submitter_uuid, slug: token(16),
      name: r.name, email: r.email, order: i + 1, values: {}, metadata: {},
      sent_at: nowISO(), opened_at: null, completed_at: null, declined_at: null,
    };
    await store.createSubmitter(sub);
    signers.push(sub);
  }
  await store.addEvent({ submission_id: submission.id, event_type: "submission.created" });
  return { submission, signers };
}

export async function createSubmission(
  templateId: string, recipients: NewSubmitterInput[], order: "preserved" | "random" = "preserved", requireVerification = false,
): Promise<string> {
  const user = await requireUser();
  const t = await store.findTemplate(templateId);
  if (!t || t.account_id !== user.account_id) throw new Error("NOT_FOUND");
  if (t.schema.length === 0) throw new Error("Template has no documents");
  const { submission } = await buildSubmission(t, user.account_id, user.id, recipients, order, requireVerification);
  revalidatePath("/submissions");
  return submission.id;
}

export interface BulkResult {
  submissionId: string;
  name: string;
  signers: { name?: string; email?: string; slug: string }[];
}

export async function createBulkSubmissions(
  templateId: string,
  recipients: { name?: string; email?: string }[],
): Promise<BulkResult[]> {
  const user = await requireUser();
  const t = await store.findTemplate(templateId);
  if (!t || t.account_id !== user.account_id) throw new Error("NOT_FOUND");
  if (t.schema.length === 0) throw new Error("Template has no documents");
  const firstParty = t.submitters[0];
  if (!firstParty) throw new Error("Template has no parties");

  const results: BulkResult[] = [];
  for (const r of recipients) {
    const { submission, signers } = await buildSubmission(
      t, user.account_id, user.id,
      [{ template_submitter_uuid: firstParty.uuid, name: r.name, email: r.email }],
      "preserved",
    );
    results.push({
      submissionId: submission.id, name: r.name || r.email || submission.slug,
      signers: signers.map((s) => ({ name: s.name, email: s.email, slug: s.slug })),
    });
  }
  revalidatePath("/submissions");
  return results;
}

export async function remindSubmitter(submitterId: string): Promise<{ ok: boolean; reminded_at?: string }> {
  const user = await requireUser();
  const sub = await store.findSubmitter(submitterId);
  if (!sub) return { ok: false };
  const submission = await store.findSubmission(sub.submission_id);
  if (!submission || submission.account_id !== user.account_id) return { ok: false };
  if (sub.completed_at || sub.declined_at) return { ok: false };
  const at = nowISO();
  await store.updateSubmitter(sub.id, { reminded_at: at, reminder_count: (sub.reminder_count ?? 0) + 1, sent_at: at });
  await store.addEvent({ submission_id: submission.id, submitter_id: sub.id, event_type: "reminder.sent" });
  revalidatePath(`/submissions/${submission.id}`);
  return { ok: true, reminded_at: at };
}

export async function remindAllPending(submissionId: string): Promise<{ ok: boolean; count: number }> {
  const user = await requireUser();
  const submission = await store.findSubmission(submissionId);
  if (!submission || submission.account_id !== user.account_id) return { ok: false, count: 0 };
  const pending = (await store.submittersFor(submissionId)).filter((s) => !s.completed_at && !s.declined_at);
  const at = nowISO();
  for (const s of pending) {
    await store.updateSubmitter(s.id, { reminded_at: at, reminder_count: (s.reminder_count ?? 0) + 1, sent_at: at });
    await store.addEvent({ submission_id: submissionId, submitter_id: s.id, event_type: "reminder.sent" });
  }
  revalidatePath(`/submissions/${submissionId}`);
  return { ok: true, count: pending.length };
}

export async function archiveSubmission(id: string): Promise<void> {
  const user = await requireUser();
  const s = await store.findSubmission(id);
  if (!s || s.account_id !== user.account_id) throw new Error("NOT_FOUND");
  await store.updateSubmission(id, { archived_at: nowISO() });
  revalidatePath("/submissions");
}
