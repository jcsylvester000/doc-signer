import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { store } from "@/lib/store";
import { generateSubmissionPdf } from "@/lib/pdf";

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const { id } = await ctx.params;
  const submission = await store.findSubmission(id);
  if (!submission || submission.account_id !== user.account_id) {
    return new NextResponse("Not found", { status: 404 });
  }

  let b64: string | undefined;
  if (submission.result_file_id) b64 = (await store.findFile(submission.result_file_id))?.data_base64;
  if (!b64) b64 = await generateSubmissionPdf(submission); // regenerate on demand (e.g. partial)

  const bytes = Buffer.from(b64, "base64");
  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${(submission.name || "document")}_signed.pdf"`,
    },
  });
}
