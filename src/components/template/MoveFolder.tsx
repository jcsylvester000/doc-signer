"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { setTemplateFolder } from "@/lib/actions/templates";
import { FolderInput } from "lucide-react";

export function MoveFolder({ templateId, current, folders }: { templateId: string; current: string | null; folders: string[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function move(folder: string | null) {
    setBusy(true); setOpen(false);
    await setTemplateFolder(templateId, folder);
    setBusy(false); router.refresh();
  }
  async function newFolder() {
    const name = window.prompt("New folder name");
    if (name && name.trim()) await move(name.trim());
  }

  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} disabled={busy}
        className="flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50">
        <FolderInput size={14} /> {current || "No folder"}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-20 mt-1 w-44 rounded-lg border border-border bg-white py-1 shadow-lg">
            <button onClick={() => move(null)} className="block w-full px-3 py-1.5 text-left text-xs hover:bg-slate-50">No folder</button>
            {folders.map((f) => (
              <button key={f} onClick={() => move(f)} className={`block w-full px-3 py-1.5 text-left text-xs hover:bg-slate-50 ${current === f ? "text-primary" : ""}`}>{f}</button>
            ))}
            <button onClick={newFolder} className="block w-full border-t border-border px-3 py-1.5 text-left text-xs text-primary hover:bg-slate-50">+ New folder…</button>
          </div>
        </>
      )}
    </div>
  );
}
