import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import { store } from "@/lib/store";
import { statusFrom } from "@/lib/status";
import { Card, Button, Badge } from "@/components/ui";
import { BarChart, Donut } from "@/components/charts/Charts";
import { FileText, Send, CheckCircle2, Clock, Plus, TrendingUp } from "lucide-react";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const [templates, submissions, allSubs] = await Promise.all([
    store.listTemplates(user.account_id),
    store.listSubmissions(user.account_id),
    store.submittersForAccount(user.account_id),
  ]);
  const byId: Record<string, typeof allSubs> = {};
  for (const sm of allSubs) (byId[sm.submission_id] ||= []).push(sm);
  const subsByList = submissions.map((s) => byId[s.id] ?? []);
  const statuses = submissions.map((s, i) => statusFrom(s, subsByList[i]));
  const completed = statuses.filter((s) => s === "completed").length;
  const pending = statuses.filter((s) => s === "pending").length;
  const declined = statuses.filter((s) => s === "declined").length;
  const completionRate = submissions.length ? Math.round((completed / submissions.length) * 100) : 0;

  // submissions per day, last 14 days
  const days = 14;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const buckets = Array.from({ length: days }).map((_, i) => {
    const d = new Date(today); d.setDate(d.getDate() - (days - 1 - i));
    return { date: d, label: d.toLocaleDateString(undefined, { month: "numeric", day: "numeric" }), value: 0 };
  });
  for (const s of submissions) {
    const created = new Date(s.created_at); created.setHours(0, 0, 0, 0);
    const idx = buckets.findIndex((b) => b.date.getTime() === created.getTime());
    if (idx >= 0) buckets[idx].value++;
  }

  // top templates by submission count
  const counts = new Map<string, number>();
  for (const s of submissions) counts.set(s.template_id, (counts.get(s.template_id) ?? 0) + 1);
  const topTemplates = templates
    .map((t) => ({ name: t.name, count: counts.get(t.id) ?? 0 }))
    .sort((a, b) => b.count - a.count).slice(0, 5).filter((t) => t.count > 0);

  const stats = [
    { label: "Templates", value: templates.length, icon: FileText, color: "text-blue-600" },
    { label: "Submissions", value: submissions.length, icon: Send, color: "text-indigo-600" },
    { label: "Completed", value: completed, icon: CheckCircle2, color: "text-green-600" },
    { label: "Completion rate", value: `${completionRate}%`, icon: TrendingUp, color: "text-emerald-600" },
  ];

  return (
    <div className="mx-auto max-w-6xl px-8 py-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-sm text-muted">Welcome back, {user.first_name}.</p>
        </div>
        <Link href="/templates/new"><Button><Plus size={18} /> New document</Button></Link>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label} className="p-5">
            <s.icon className={s.color} size={22} />
            <div className="mt-3 text-2xl font-bold text-slate-900">{s.value}</div>
            <div className="text-sm text-muted">{s.label}</div>
          </Card>
        ))}
      </div>

      <div className="mb-6 grid gap-4 lg:grid-cols-3">
        <Card className="p-6 lg:col-span-2">
          <h2 className="mb-4 text-lg font-semibold">Submissions (last {days} days)</h2>
          {submissions.length === 0
            ? <p className="text-sm text-muted">No data yet.</p>
            : <BarChart data={buckets.map((b) => ({ label: b.label, value: b.value }))} />}
        </Card>
        <Card className="p-6">
          <h2 className="mb-4 text-lg font-semibold">Status</h2>
          {submissions.length === 0
            ? <p className="text-sm text-muted">No data yet.</p>
            : <Donut segments={[
                { label: "Completed", value: completed, color: "#16a34a" },
                { label: "Pending", value: pending, color: "#d97706" },
                { label: "Declined", value: declined, color: "#dc2626" },
              ]} />}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="mb-4 text-lg font-semibold">Recent submissions</h2>
          {submissions.length === 0 ? (
            <p className="text-sm text-muted">No submissions yet.</p>
          ) : (
            <div className="space-y-2">
              {submissions.slice(0, 6).map((s, i) => {
                const st = statusFrom(s, subsByList[i]);
                return (
                  <Link key={s.id} href={`/submissions/${s.id}`}
                    className="flex items-center justify-between rounded-lg border border-border px-4 py-3 hover:bg-slate-50">
                    <span className="truncate font-medium text-slate-800">{s.name}</span>
                    <Badge color={st === "completed" ? "green" : st === "declined" ? "red" : "amber"}>{st}</Badge>
                  </Link>
                );
              })}
            </div>
          )}
        </Card>
        <Card className="p-6">
          <h2 className="mb-4 text-lg font-semibold">Most used templates</h2>
          {topTemplates.length === 0 ? (
            <p className="text-sm text-muted">No usage yet.</p>
          ) : (
            <div className="space-y-3">
              {topTemplates.map((t) => {
                const max = topTemplates[0].count || 1;
                return (
                  <div key={t.name}>
                    <div className="mb-1 flex justify-between text-sm">
                      <span className="truncate text-slate-700">{t.name}</span>
                      <span className="text-muted">{t.count}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${(t.count / max) * 100}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
