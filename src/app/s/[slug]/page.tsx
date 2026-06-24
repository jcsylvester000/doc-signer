import { notFound } from "next/navigation";
import { store } from "@/lib/store";
import { recordOpened } from "@/lib/actions/signing";
import { submitterColor } from "@/lib/fields";
import { SigningForm } from "@/components/signing/SigningForm";
import { VerifyStep } from "@/components/signing/VerifyStep";
import { CheckCircle2, Clock, XCircle, FileSignature } from "lucide-react";

function Shell({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="max-w-md rounded-2xl bg-white p-10 text-center shadow-sm">
        <div className="mb-4 flex justify-center">{icon}</div>
        <h1 className="mb-2 text-2xl font-bold text-slate-900">{title}</h1>
        <p className="text-sm text-muted">{text}</p>
      </div>
    </div>
  );
}

export default async function SignPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const submitter = await store.findSubmitterBySlug(slug);
  if (!submitter) notFound();

  const submission = await store.findSubmission(submitter.submission_id);
  if (!submission) notFound();

  if (submitter.declined_at) {
    return <Shell icon={<XCircle className="text-danger" size={56} />} title="Form declined"
      text="This document was declined and can no longer be signed." />;
  }
  if (submitter.completed_at) {
    return <Shell icon={<CheckCircle2 className="text-green-600" size={56} />} title="Already completed"
      text="You have already completed this document. Thank you!" />;
  }

  // Enforce signing order
  if (submission.submitters_order === "preserved") {
    const all = await store.submittersFor(submission.id);
    const earlier = all.filter((s) => s.order < submitter.order);
    if (earlier.some((s) => !s.completed_at)) {
      return <Shell icon={<Clock className="text-amber-600" size={56} />} title="Waiting for earlier signers"
        text="This document will be ready for you once the previous parties have signed. You'll be able to use this same link." />;
    }
  }

  // Optional email verification gate
  if (submission.require_verification && submitter.email && !submitter.metadata?.verified) {
    return <VerifyStep slug={slug} docName={submission.name || "Document"} email={submitter.email} />;
  }

  await recordOpened(slug);

  const myFields = submission.template_fields.filter((f) => f.submitter_uuid === submitter.uuid);
  const template = await store.findTemplate(submission.template_id);
  const orderIndex = (template?.submitters ?? []).findIndex((s) => s.uuid === submitter.uuid);
  const color = submitterColor(orderIndex >= 0 ? orderIndex : submitter.order - 1);

  if (myFields.length === 0) {
    return <Shell icon={<FileSignature className="text-primary" size={56} />} title="Nothing to fill"
      text="There are no fields assigned to you on this document." />;
  }

  return (
    <SigningForm
      slug={slug}
      docName={submission.name || "Document"}
      schema={submission.template_schema}
      fields={myFields}
      signerColor={color}
      initialValues={submitter.values || {}}
    />
  );
}
