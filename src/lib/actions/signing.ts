"use server";

import { headers } from "next/headers";
import { store } from "../store";
import { nowISO } from "../utils";
import { generateSubmissionPdf } from "../pdf";
import { isFieldVisible, isEmpty, normalizeValues } from "../logic";

export async function recordOpened(slug: string): Promise<void> {
  const submitter = await store.findSubmitterBySlug(slug);
  if (!submitter) return;
  if (!submitter.opened_at) {
    await store.updateSubmitter(submitter.id, { opened_at: nowISO() });
    await store.addEvent({ submission_id: submitter.submission_id, submitter_id: submitter.id, event_type: "form.viewed" });
  }
}

export interface SubmitResult { ok: boolean; error?: string; missingField?: string; completed?: boolean; }

export async function saveSignerValues(
  slug: string,
  values: Record<string, unknown>,
  complete: boolean,
  meta?: { ua?: string; timezone?: string },
): Promise<SubmitResult> {
  const submitter = await store.findSubmitterBySlug(slug);
  if (!submitter) return { ok: false, error: "Signing link not found" };
  if (submitter.completed_at) return { ok: false, error: "Already completed" };
  if (submitter.declined_at) return { ok: false, error: "This form was declined" };

  const submission = await store.findSubmission(submitter.submission_id);
  if (!submission) return { ok: false, error: "Submission not found" };

  const myFields = submission.template_fields.filter((f) => f.submitter_uuid === submitter.uuid);
  let merged = { ...submitter.values, ...values };

  if (complete) {
    for (const f of myFields) {
      if (!f.required || f.readonly) continue;
      if (!isFieldVisible(f, merged)) continue;
      if (isEmpty(merged[f.uuid])) {
        return { ok: false, error: `Please complete: ${f.name}`, missingField: f.uuid };
      }
    }
    // clear hidden-field values + compute formulas before persisting
    merged = normalizeValues(myFields, merged);
  }

  let ip: string | undefined;
  try { const h = await headers(); ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || undefined; } catch {}
  await store.updateSubmitter(submitter.id, {
    values: merged,
    metadata: { ...submitter.metadata, ...meta, ...(ip ? { ip } : {}) },
    completed_at: complete ? nowISO() : submitter.completed_at,
  });

  if (complete) {
    await store.addEvent({ submission_id: submission.id, submitter_id: submitter.id, event_type: "form.completed" });
    await store.addNotification({
      account_id: submission.account_id, type: "form.completed",
      title: `${submitter.name || submitter.email || "A signer"} completed “${submission.name || "a document"}”`,
      link: `/submissions/${submission.id}`,
    });
    const all = await store.submittersFor(submission.id);
    if (all.every((s) => s.completed_at)) {
      try {
        const b64 = await generateSubmissionPdf(submission);
        const file = await store.putFile({
          account_id: submission.account_id,
          filename: `${(submission.name || "document").replace(/[^a-z0-9]+/gi, "_")}_signed.pdf`,
          content_type: "application/pdf",
          data_base64: b64,
        });
        await store.updateSubmission(submission.id, { result_file_id: file.id });
        await store.addEvent({ submission_id: submission.id, event_type: "submission.completed" });
        await store.addNotification({
          account_id: submission.account_id, type: "submission.completed",
          title: `All signers completed “${submission.name || "a document"}”`,
          link: `/submissions/${submission.id}`,
        });
      } catch (e) {
        console.error("[signing] pdf generation failed", e);
      }
    }
    return { ok: true, completed: true };
  }

  return { ok: true };
}

export async function declineSigner(slug: string, reason: string): Promise<SubmitResult> {
  const submitter = await store.findSubmitterBySlug(slug);
  if (!submitter) return { ok: false, error: "Signing link not found" };
  if (submitter.completed_at) return { ok: false, error: "Already completed" };
  await store.updateSubmitter(submitter.id, { declined_at: nowISO(), decline_reason: reason || null });
  await store.addEvent({
    submission_id: submitter.submission_id, submitter_id: submitter.id,
    event_type: "form.declined", data: { reason },
  });
  const sub = await store.findSubmission(submitter.submission_id);
  await store.addNotification({
    account_id: sub?.account_id ?? "", type: "form.declined",
    title: `${submitter.name || submitter.email || "A signer"} declined “${sub?.name || "a document"}”`,
    link: `/submissions/${submitter.submission_id}`,
  });
  return { ok: true };
}

function genCode(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

/** Generate + "send" a verification code. No email in v1, so the code is returned for demo display. */
export async function sendVerificationCode(slug: string): Promise<{ ok: boolean; devCode?: string; email?: string }> {
  const submitter = await store.findSubmitterBySlug(slug);
  if (!submitter) return { ok: false };
  const code = genCode();
  await store.updateSubmitter(submitter.id, {
    metadata: { ...submitter.metadata, verify_code: code, verify_expires: new Date(Date.now() + 10 * 60000).toISOString() },
  });
  await store.addEvent({ submission_id: submitter.submission_id, submitter_id: submitter.id, event_type: "verification.sent" });
  // In production this code would be emailed. For v1 we return it so the UI can show it.
  return { ok: true, devCode: code, email: submitter.email };
}

export async function verifyCode(slug: string, code: string): Promise<{ ok: boolean; error?: string }> {
  const submitter = await store.findSubmitterBySlug(slug);
  if (!submitter) return { ok: false, error: "Link not found" };
  const expected = submitter.metadata?.verify_code;
  const expires = submitter.metadata?.verify_expires;
  if (!expected || !expires || new Date(expires) < new Date()) return { ok: false, error: "Code expired — request a new one" };
  if (code.trim() !== expected) return { ok: false, error: "Incorrect code" };
  await store.updateSubmitter(submitter.id, {
    metadata: { ...submitter.metadata, verified: true, verify_code: undefined },
  });
  await store.addEvent({ submission_id: submitter.submission_id, submitter_id: submitter.id, event_type: "email_verified" });
  return { ok: true };
}
