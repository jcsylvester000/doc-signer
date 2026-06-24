import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import { store } from "@/lib/store";
import { statusFrom, percentFrom } from "@/lib/status";
import { Card, Badge } from "@/components/ui";
import { formatDate } from "@/lib/utils";
import { Send } from "lucide-react";
import { SubmissionsFilter } from "@/components/submission/SubmissionsFilter";

export default async function SubmissionsPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { q, status } = await searchParams;

  const [raw, allSubs] = await Promise.all([
    store.listSubmissions(user.account_id),
    store.submittersForAccount(user.account_id),
  ]);
  const byId: Record<string, typeof allSubs> = {};
  for (const sm of allSubs) (byId[sm.submission_id] ||= []).push(sm);
  let rows = raw.map((s) => { const subs = byId[s.id] ?? []; return { s, subs, st: statusFrom(s, subs) }; });

  if (status && status !== "all") rows = rows.filter((r) => r.st === status);
  if (q) {
    const needle = q.toLowerCase();
    rows = rows.filter((r) =>
      (r.s.name || "").toLowerCase().includes(needle) ||
      r.subs.some((sub) => (sub.name || "").toLowerCase().includes(needle) || (sub.email || "").toLowerCase().includes(needle)));
  }

  return (
    <div className="mx-auto max-w-6xl px-8 py-8">
      <h1 className="mb-6 text-2xl font-bold text-slate-900">Submissions</h1>
      <SubmissionsFilter />
      {rows.length === 0 ? (
        <Card className="flex flex-col items-center justify-center px-6 py-16 text-center">
          <Send className="mb-3 text-slate-300" size={40} />
          <p className="font-medium text-slate-700">No submissions found</p>
          <p className="text-sm text-muted">{q || (status && status !== "all") ? "Try a different search or filter." : "Open a template and click “Send for signing”."}</p>
        </Card>
      ) : (
        <div className="grid gap-3">
          {rows.map(({ s, subs, st }) => {
            const pct = percentFrom(subs);
            return (
              <Link key={s.id} href={`/submissions/${s.id}`}>
                <Card className="flex items-center justify-between p-4 hover:bg-slate-50">
                  <div>
                    <div className="font-semibold text-slate-900">{s.name}</div>
                    <div className="mt-1 text-xs text-muted">{subs.length} signer{subs.length === 1 ? "" : "s"} · created {formatDate(s.created_at)}</div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right text-xs text-muted">{pct}% complete</div>
                    <Badge color={st === "completed" ? "green" : st === "declined" ? "red" : "amber"}>{st}</Badge>
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
