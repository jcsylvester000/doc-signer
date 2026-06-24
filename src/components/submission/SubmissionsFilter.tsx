"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Search } from "lucide-react";

const STATUSES = ["all", "pending", "completed", "declined"] as const;

export function SubmissionsFilter() {
  const router = useRouter();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const status = params.get("status") ?? "all";

  function apply(next: { q?: string; status?: string }) {
    const sp = new URLSearchParams(params.toString());
    const nq = next.q ?? q;
    const ns = next.status ?? status;
    if (nq) sp.set("q", nq); else sp.delete("q");
    if (ns && ns !== "all") sp.set("status", ns); else sp.delete("status");
    router.replace(`/submissions${sp.toString() ? "?" + sp.toString() : ""}`);
  }

  return (
    <div className="mb-5 flex flex-wrap items-center gap-3">
      <div className="relative flex-1 min-w-56">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input value={q} onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") apply({}); }}
          onBlur={() => apply({})}
          placeholder="Search by document or signer…"
          className="h-10 w-full rounded-lg border border-border bg-white pl-9 pr-3 text-sm outline-none focus:border-primary" />
      </div>
      <div className="flex gap-1 rounded-lg border border-border bg-white p-1">
        {STATUSES.map((s) => (
          <button key={s} onClick={() => apply({ status: s })}
            className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize ${status === s ? "bg-accent text-primary" : "text-slate-600 hover:bg-slate-50"}`}>
            {s}
          </button>
        ))}
      </div>
    </div>
  );
}
