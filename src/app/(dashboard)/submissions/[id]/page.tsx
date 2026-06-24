import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { store } from "@/lib/store";
import { statusFrom, submitterStatus } from "@/lib/status";
import { submitterColor } from "@/lib/fields";
import { SubmissionView } from "@/components/submission/SubmissionView";

export default async function SubmissionDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { id } = await params;
  const submission = await store.findSubmission(id);
  if (!submission || submission.account_id !== user.account_id) notFound();

  const [template, submitters, rawEvents] = await Promise.all([
    store.findTemplate(submission.template_id),
    store.submittersFor(submission.id),
    store.eventsFor(submission.id),
  ]);
  const orderIndex = Object.fromEntries((template?.submitters ?? []).map((s, i) => [s.uuid, i]));

  const signers = submitters.map((s) => ({
    id: s.id, name: s.name, email: s.email, slug: s.slug, order: s.order,
    color: submitterColor(orderIndex[s.uuid] ?? s.order - 1),
    status: submitterStatus(s),
    completed_at: s.completed_at,
    reminded_at: s.reminded_at,
  }));

  const events = rawEvents.map((e) => {
    const who = e.submitter_id ? submitters.find((s) => s.id === e.submitter_id)?.name : undefined;
    return { id: e.id, event_type: e.event_type, created_at: e.created_at, who };
  });

  return (
    <SubmissionView
      submissionId={submission.id}
      name={submission.name || "Submission"}
      status={statusFrom(submission, submitters)}
      signers={signers}
      events={events}
      resultReady={statusFrom(submission, submitters) === "completed"}
    />
  );
}
