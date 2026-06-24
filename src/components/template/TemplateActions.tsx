"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { cloneTemplate, archiveTemplate } from "@/lib/actions/templates";
import { MoreVertical, Copy, Archive } from "lucide-react";

export function TemplateActions({ templateId }: { templateId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function duplicate() {
    setBusy(true); setOpen(false);
    const id = await cloneTemplate(templateId);
    router.push(`/templates/${id}`);
  }
  async function archive() {
    if (!window.confirm("Archive this template? You can restore it later.")) return;
    setBusy(true); setOpen(false);
    await archiveTemplate(templateId);
    router.refresh();
  }

  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} disabled={busy}
        className="rounded-lg border border-border p-2 text-slate-500 hover:bg-slate-50"><MoreVertical size={16} /></button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-20 mt-1 w-40 rounded-lg border border-border bg-white py-1 shadow-lg">
            <button onClick={duplicate} className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-slate-50"><Copy size={14} /> Duplicate</button>
            <button onClick={archive} className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-danger hover:bg-slate-50"><Archive size={14} /> Archive</button>
          </div>
        </>
      )}
    </div>
  );
}
