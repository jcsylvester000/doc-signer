"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createTemplate, saveTemplate } from "@/lib/actions/templates";
import { Card, Button, Input, Label } from "@/components/ui";
import { uuid } from "@/lib/utils";
import { UploadCloud } from "lucide-react";

export default function NewTemplatePage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!file) { setError("Please choose a PDF to upload."); return; }
    setBusy(true); setError(null);
    try {
      const id = await createTemplate(name || file.name.replace(/\.pdf$/i, ""));
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/files/upload", { method: "POST", body: fd });
      if (!res.ok) throw new Error((await res.json()).error || "Upload failed");
      const data = await res.json();
      await saveTemplate(id, {
        schema: [{ attachment_uuid: data.attachment_uuid, name: data.name, file_id: data.file_id, pages: data.pages }],
      });
      router.push(`/templates/${id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl px-8 py-8">
      <h1 className="mb-6 text-2xl font-bold text-slate-900">New document</h1>
      <Card className="p-6">
        <form onSubmit={handleCreate} className="space-y-5">
          <div>
            <Label htmlFor="name">Document name</Label>
            <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. NDA Agreement" />
          </div>
          <div>
            <Label>PDF file</Label>
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-border bg-slate-50 px-6 py-10 text-center hover:bg-slate-100">
              <UploadCloud className="mb-2 text-slate-400" size={32} />
              <span className="text-sm font-medium text-slate-700">
                {file ? file.name : "Click to choose a PDF"}
              </span>
              <span className="text-xs text-muted">PDF files only (v1)</span>
              <input type="file" accept="application/pdf" className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            </label>
          </div>
          {error && <p className="text-sm text-danger">{error}</p>}
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? "Uploading…" : "Create & open builder"}
          </Button>
        </form>
      </Card>
    </div>
  );
}
