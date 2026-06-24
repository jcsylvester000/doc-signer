import { NextRequest, NextResponse } from "next/server";
import { PDFDocument } from "pdf-lib";
import { getCurrentUser } from "@/lib/auth";
import { store } from "@/lib/store";
import { uuid } from "@/lib/utils";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let form: FormData;
  try { form = await req.formData(); } catch { return NextResponse.json({ error: "Expected multipart form data" }, { status: 400 }); }
  const file = form.get("file") as File | null;
  if (!file) return NextResponse.json({ error: "No file" }, { status: 400 });

  const buf = Buffer.from(await file.arrayBuffer());
  let pages = 1;
  try {
    const pdf = await PDFDocument.load(buf, { ignoreEncryption: true });
    pages = pdf.getPageCount();
  } catch {
    return NextResponse.json({ error: "Could not read PDF. Only PDF files are supported in v1." }, { status: 400 });
  }

  const blob = await store.putFile({
    account_id: user.account_id,
    filename: file.name || "document.pdf",
    content_type: "application/pdf",
    data_base64: buf.toString("base64"),
  });

  return NextResponse.json({
    attachment_uuid: uuid(),
    file_id: blob.id,
    name: file.name || "document.pdf",
    pages,
  });
}

// allow larger PDFs
export const maxDuration = 60;
