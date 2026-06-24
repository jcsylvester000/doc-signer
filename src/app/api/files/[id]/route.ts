import { NextRequest, NextResponse } from "next/server";
import { store } from "@/lib/store";

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const f = await store.findFile(id);
  if (!f) return new NextResponse("Not found", { status: 404 });
  const bytes = Buffer.from(f.data_base64, "base64");
  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      "Content-Type": f.content_type,
      "Content-Disposition": `inline; filename="${f.filename}"`,
      "Cache-Control": "private, max-age=300",
    },
  });
}
