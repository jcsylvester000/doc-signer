"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Input } from "@/components/ui";
import { submitterColor } from "@/lib/fields";
import { createSubmission, createBulkSubmissions, type NewSubmitterInput, type BulkResult } from "@/lib/actions/submissions";
import type { Template } from "@/lib/types";
import { X, Send, Users, Copy, Check, Upload } from "lucide-react";

export function SendModal({ template, onClose }: { template: Template; onClose: () => void }) {
  const router = useRouter();
  const [mode, setMode] = useState<"single" | "bulk">("single");
  const origin = typeof window !== "undefined" ? window.location.origin : "";

  // single
  const [rows, setRows] = useState(template.submitters.map((s) => ({ uuid: s.uuid, name: s.name, recipientName: "", email: "" })));
  const [order, setOrder] = useState<"preserved" | "random">("preserved");
  const [requireVerify, setRequireVerify] = useState(false);

  // bulk
  const [bulkText, setBulkText] = useState("");
  const [results, setResults] = useState<BulkResult[] | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);
  const [copiedOne, setCopiedOne] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsedBulk = bulkText.split("\n").map((l) => l.trim()).filter(Boolean).map((line) => {
    const [a, b] = line.split(/[,\t;]/).map((x) => x?.trim());
    const email = [a, b].find((x) => x?.includes("@"));
    const name = [a, b].find((x) => x && !x.includes("@"));
    return { name, email };
  });

  async function submitSingle() {
    setBusy(true); setError(null);
    try {
      const recipients: NewSubmitterInput[] = rows.map((r) => ({ template_submitter_uuid: r.uuid, name: r.recipientName || undefined, email: r.email || undefined }));
      const id = await createSubmission(template.id, recipients, order, requireVerify);
      router.push(`/submissions/${id}`);
    } catch (e) { setError(e instanceof Error ? e.message : "Failed to send"); setBusy(false); }
  }

  async function submitBulk() {
    if (parsedBulk.length === 0) { setError("Add at least one recipient."); return; }
    setBusy(true); setError(null);
    try {
      const res = await createBulkSubmissions(template.id, parsedBulk);
      setResults(res);
    } catch (e) { setError(e instanceof Error ? e.message : "Failed to send"); }
    setBusy(false);
  }

  async function importFile(file: File) {
    setError(null);
    const lines: string[] = [];
    try {
      if (/\.csv$/i.test(file.name)) {
        const text = await file.text();
        for (const raw of text.split(/\r?\n/)) {
          const cells = raw.split(/[,;\t]/).map((c) => c.trim().replace(/^"|"$/g, ""));
          if (cells.join("").trim()) lines.push(cells.slice(0, 2).join(", "));
        }
      } else {
        const XLSX = await import("xlsx");
        const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
        const rows = XLSX.utils.sheet_to_json<string[]>(wb.Sheets[wb.SheetNames[0]], { header: 1 });
        for (const r of rows) {
          if (Array.isArray(r) && r.join("").trim()) lines.push(r.slice(0, 2).map((c) => String(c ?? "").trim()).join(", "));
        }
      }
      // drop an obvious header row
      const cleaned = lines.filter((l, i) => !(i === 0 && /name|email/i.test(l) && !/@/.test(l)));
      setBulkText((prev) => (prev ? prev + "\n" : "") + cleaned.join("\n"));
    } catch {
      setError("Could not read that file. Use a .csv or .xlsx with Name and Email columns.");
    }
  }

  function link(slug: string) { return `${origin}/s/${slug}`; }
  function copyAll() {
    if (!results) return;
    const text = results.map((r) => `${r.name}: ${link(r.signers[0]?.slug)}`).join("\n");
    navigator.clipboard.writeText(text); setCopiedAll(true); setTimeout(() => setCopiedAll(false), 1500);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl scrollbar-thin" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{results ? "Links ready" : "Send for signing"}</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700"><X size={20} /></button>
        </div>

        {results ? (
          <div>
            <p className="mb-3 text-sm text-muted">Created {results.length} submission{results.length === 1 ? "" : "s"}. Share each link with its recipient.</p>
            <div className="mb-3 max-h-72 space-y-2 overflow-y-auto scrollbar-thin">
              {results.map((r) => (
                <div key={r.submissionId} className="rounded-lg border border-border p-2">
                  <div className="mb-1 text-sm font-medium text-slate-800">{r.name}</div>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 truncate rounded bg-slate-50 px-2 py-1 text-xs text-slate-600">{link(r.signers[0]?.slug)}</code>
                    <button className="text-slate-500 hover:text-primary"
                      onClick={() => { navigator.clipboard.writeText(link(r.signers[0]?.slug)); setCopiedOne(r.submissionId); setTimeout(() => setCopiedOne(null), 1200); }}>
                      {copiedOne === r.submissionId ? <Check size={15} /> : <Copy size={15} />}
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex justify-between gap-2">
              <Button variant="outline" onClick={copyAll}>{copiedAll ? <Check size={16} /> : <Copy size={16} />} Copy all</Button>
              <Button onClick={() => router.push("/submissions")}>Go to submissions</Button>
            </div>
          </div>
        ) : (
          <>
            <div className="mb-4 flex gap-2">
              <button onClick={() => setMode("single")} className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium ${mode === "single" ? "bg-accent text-primary" : "text-slate-600"}`}><Send size={14} /> Single</button>
              <button onClick={() => setMode("bulk")} className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium ${mode === "bulk" ? "bg-accent text-primary" : "text-slate-600"}`}><Users size={14} /> Bulk</button>
            </div>

            {mode === "single" ? (
              <>
                <p className="mb-4 text-sm text-muted">Add a recipient for each party. Email is optional — you&apos;ll get a shareable link.</p>
                <div className="space-y-3">
                  {rows.map((r, i) => (
                    <div key={r.uuid} className="rounded-lg border border-border p-3">
                      <div className="mb-2 flex items-center gap-2">
                        <span className="h-3 w-3 rounded-full" style={{ background: submitterColor(i) }} />
                        <span className="text-sm font-medium">{r.name}</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <Input placeholder="Recipient name" value={r.recipientName} className="h-9"
                          onChange={(e) => setRows((p) => p.map((x, j) => (j === i ? { ...x, recipientName: e.target.value } : x)))} />
                        <Input placeholder="Email (optional)" type="email" value={r.email} className="h-9"
                          onChange={(e) => setRows((p) => p.map((x, j) => (j === i ? { ...x, email: e.target.value } : x)))} />
                      </div>
                    </div>
                  ))}
                </div>
                {rows.length > 1 && (
                  <label className="mt-4 flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={order === "preserved"} onChange={(e) => setOrder(e.target.checked ? "preserved" : "random")} />
                    Require parties to sign in order
                  </label>
                )}
                <label className="mt-3 flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={requireVerify} onChange={(e) => setRequireVerify(e.target.checked)} />
                  Require email verification before signing
                </label>
                {error && <p className="mt-3 text-sm text-danger">{error}</p>}
                <div className="mt-5 flex justify-end gap-2">
                  <Button variant="outline" onClick={onClose}>Cancel</Button>
                  <Button onClick={submitSingle} disabled={busy}><Send size={16} /> {busy ? "Creating…" : "Create & get link"}</Button>
                </div>
              </>
            ) : (
              <>
                <p className="mb-2 text-sm text-muted">One recipient per line as <code className="rounded bg-slate-100 px-1">Name, email</code>. Creates one document each for <b>{template.submitters[0]?.name}</b>.</p>
                <label className="mb-2 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                  <Upload size={14} /> Import CSV / XLSX
                  <input type="file" accept=".csv,.xlsx,.xls" className="hidden"
                    onChange={(e) => { const fl = e.target.files?.[0]; if (fl) importFile(fl); e.currentTarget.value = ""; }} />
                </label>
                <textarea value={bulkText} onChange={(e) => setBulkText(e.target.value)} rows={7}
                  className="w-full rounded-lg border border-border p-2 font-mono text-xs"
                  placeholder={"Jane Doe, jane@example.com\nJohn Smith, john@example.com\nNo Name Needed, someone@example.com"} />
                <p className="mt-1 text-xs text-muted">{parsedBulk.length} recipient{parsedBulk.length === 1 ? "" : "s"} detected</p>
                {error && <p className="mt-2 text-sm text-danger">{error}</p>}
                <div className="mt-4 flex justify-end gap-2">
                  <Button variant="outline" onClick={onClose}>Cancel</Button>
                  <Button onClick={submitBulk} disabled={busy || parsedBulk.length === 0}><Users size={16} /> {busy ? "Creating…" : `Create ${parsedBulk.length || ""} link${parsedBulk.length === 1 ? "" : "s"}`}</Button>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
