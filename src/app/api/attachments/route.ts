import { NextRequest, NextResponse } from "next/server";
import { store } from "@/lib/store";

export async function POST(req: NextRequest) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Expected multipart form data" }, { status: 400 });
  }
  const file = form.get("file") as File | null;
  if (!file) return NextResponse.json({ error: "No file" }, { status: 400 });
  const buf = Buffer.from(await file.arrayBuffer());
  const blob = await store.putFile({
    filename: file.name || "attachment.png",
    content_type: file.type || "image/png",
    data_base64: buf.toString("base64"),
  });
  return NextResponse.json({ id: blob.id });
}
