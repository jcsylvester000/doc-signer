import { NextRequest, NextResponse } from "next/server";
import { store } from "@/lib/store";
import { generateSubmissionPdf } from "@/lib/pdf";

export async function GET(_req: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const submitter = await store.findSubmitterBySlug(slug);
  if (!submitter || !submitter.completed_at) return new NextResponse("Not available", { status: 404 });
  const submission = await store.findSubmission(submitter.submission_id);
  if (!submission) return new NextResponse("Not found", { status: 404 });

  let b64: string | undefined;
  if (submission.result_file_id) b64 = (await store.findFile(submission.result_file_id))?.data_base64;
  if (!b64) b64 = await generateSubmissionPdf(submission);

  const bytes = Buffer.from(b64, "base64");
  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${(submission.name || "document")}_signed.pdf"`,
    },
  });
}
