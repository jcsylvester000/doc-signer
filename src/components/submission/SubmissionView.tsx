"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, Button, Badge } from "@/components/ui";
import { remindSubmitter, remindAllPending } from "@/lib/actions/submissions";
import { Copy, Check, Download, ExternalLink, Clock, CheckCircle2, XCircle, Eye, Bell, ShieldCheck } from "lucide-react";

interface SignerRow {
  id: string; name?: string; email?: string; slug: string; order: number; color: string;
  status: "completed" | "declined" | "opened" | "sent";
  completed_at?: string | null; reminded_at?: string | null;
}
interface EventRow { id: string; event_type: string; created_at: string; who?: string }

export function SubmissionView({
  submissionId, name, status, signers, events, resultReady,
}: {
  submissionId: string; name: string; status: string;
  signers: SignerRow[]; events: EventRow[]; resultReady: boolean;
}) {
  const router = useRouter();
  const [copied, setCopied] = useState<string | null>(null);
  const [reminding, setReminding] = useState<string | null>(null);
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const pending = signers.filter((s) => s.status !== "completed" && s.status !== "declined");

  function copy(slug: string) {
    navigator.clipboard.writeText(`${origin}/s/${slug}`);
    setCopied(slug); setTimeout(() => setCopied(null), 1500);
  }
  async function remind(id: string) { setReminding(id); await remindSubmitter(id); setReminding(null); router.refresh(); }
  async function remindAll() { setReminding("all"); await remindAllPending(submissionId); setReminding(null); router.refresh(); }

  const statusIcon = {
    completed: <CheckCircle2 className="text-green-600" size={16} />,
    declined: <XCircle className="text-danger" size={16} />,
    opened: <Eye className="text-blue-600" size={16} />,
    sent: <Clock className="text-amber-600" size={16} />,
  };

  return (
    <div className="mx-auto max-w-4xl px-8 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{name}</h1>
          <Badge color={status === "completed" ? "green" : status === "declined" ? "red" : "amber"}>{status}</Badge>
        </div>
        <div className="flex gap-2">
          {pending.length > 0 && (
            <Button variant="outline" onClick={remindAll} disabled={reminding === "all"}>
              <Bell size={16} /> {reminding === "all" ? "Reminding…" : `Remind all (${pending.length})`}
            </Button>
          )}
          {resultReady && (
            <a href={`/api/submissions/${submissionId}/download`}><Button><Download size={16} /> Download signed PDF</Button></a>
          )}
        </div>
      </div>

      {resultReady && (
        <div className="mb-6 flex items-center gap-2 rounded-lg bg-green-50 px-4 py-3 text-sm text-green-800">
          <ShieldCheck size={18} /> Completed. The downloaded PDF includes an audit-trail certificate page.
        </div>
      )}

      <Card className="mb-6 p-6">
        <h2 className="mb-4 text-lg font-semibold">Signers</h2>
        <div className="space-y-3">
          {signers.map((s) => (
            <div key={s.id} className="rounded-lg border border-border p-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full" style={{ background: s.color }} />
                  <span className="font-medium text-slate-800">{s.name || `Signer ${s.order}`}</span>
                  {s.email && <span className="text-sm text-muted">· {s.email}</span>}
                </div>
                <span className="flex items-center gap-1.5 text-sm capitalize text-slate-600">{statusIcon[s.status]} {s.status}</span>
              </div>
              {s.status !== "completed" && s.status !== "declined" && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <code className="min-w-0 flex-1 truncate rounded-md bg-slate-50 px-2 py-1.5 text-xs text-slate-600">{origin}/s/{s.slug}</code>
                  <Button variant="outline" size="sm" onClick={() => copy(s.slug)}>
                    {copied === s.slug ? <Check size={14} /> : <Copy size={14} />}{copied === s.slug ? "Copied" : "Copy"}
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => remind(s.id)} disabled={reminding === s.id}>
                    <Bell size={14} /> {reminding === s.id ? "…" : "Remind"}
                  </Button>
                  <a href={`/s/${s.slug}`} target="_blank" rel="noreferrer"><Button variant="ghost" size="sm"><ExternalLink size={14} /></Button></a>
                </div>
              )}
              {s.reminded_at && s.status !== "completed" && (
                <p className="mt-1 text-xs text-muted">Last reminded {new Date(s.reminded_at).toLocaleString()}</p>
              )}
            </div>
          ))}
        </div>
      </Card>

      <Card className="p-6">
        <h2 className="mb-4 text-lg font-semibold">Activity</h2>
        {events.length === 0 ? (
          <p className="text-sm text-muted">No activity yet.</p>
        ) : (
          <ol className="space-y-2">
            {events.slice().reverse().map((e) => (
              <li key={e.id} className="flex items-center justify-between text-sm">
                <span className="text-slate-700">{labelFor(e.event_type)}{e.who ? ` — ${e.who}` : ""}</span>
                <span className="text-xs text-muted">{new Date(e.created_at).toLocaleString()}</span>
              </li>
            ))}
          </ol>
        )}
      </Card>
    </div>
  );
}

function labelFor(t: string) {
  return ({
    "submission.created": "Submission created",
    "form.viewed": "Document opened",
    "form.completed": "Signer completed",
    "form.declined": "Signer declined",
    "submission.completed": "All signers completed",
    "reminder.sent": "Reminder sent",
    "verification.sent": "Verification code sent",
    "email_verified": "Email verified",
  } as Record<string, string>)[t] ?? t;
}
