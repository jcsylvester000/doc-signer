import { store } from "./store";
import type { Submission, Submitter, SubmissionStatus } from "./types";

export function statusFrom(submission: Submission, subs: Submitter[]): SubmissionStatus {
  if (submission.archived_at) return "archived";
  if (subs.length && subs.every((s) => s.completed_at)) return "completed";
  if (subs.some((s) => s.declined_at)) return "declined";
  return "pending";
}
export function percentFrom(subs: Submitter[]): number {
  if (!subs.length) return 0;
  return Math.round((subs.filter((s) => s.completed_at).length / subs.length) * 100);
}

export function submitterStatus(s: Submitter): "completed" | "declined" | "opened" | "sent" {
  if (s.completed_at) return "completed";
  if (s.declined_at) return "declined";
  if (s.opened_at) return "opened";
  return "sent";
}

export async function submissionStatus(submission: Submission): Promise<SubmissionStatus> {
  return statusFrom(submission, await store.submittersFor(submission.id));
}
export async function completionPercent(submission: Submission): Promise<number> {
  return percentFrom(await store.submittersFor(submission.id));
}
