"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui";
import { sendVerificationCode, verifyCode } from "@/lib/actions/signing";
import { MailCheck, ShieldQuestion } from "lucide-react";

export function VerifyStep({ slug, docName, email }: { slug: string; docName: string; email?: string }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function send() {
    setBusy(true); setError(null);
    const res = await sendVerificationCode(slug);
    setBusy(false);
    if (res.ok) { setSent(true); setDevCode(res.devCode ?? null); }
    else setError("Could not send a code.");
  }
  useEffect(() => { send(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function submit() {
    setBusy(true); setError(null);
    const res = await verifyCode(slug, code);
    setBusy(false);
    if (res.ok) router.refresh();
    else setError(res.error ?? "Verification failed");
  }

  const masked = email ? email.replace(/^(.).*(@.*)$/, (_m, a, b) => `${a}•••${b}`) : "your email";

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-8 text-center shadow-sm">
        <ShieldQuestion className="mx-auto mb-3 text-primary" size={44} />
        <h1 className="mb-1 text-xl font-semibold text-slate-900">Verify it&apos;s you</h1>
        <p className="mb-5 text-sm text-muted">Enter the 6-digit code we sent to <b>{masked}</b> to open “{docName}”.</p>

        {devCode && (
          <div className="mb-4 flex items-center justify-center gap-2 rounded-lg bg-accent px-3 py-2 text-sm text-primary">
            <MailCheck size={16} /> Demo code: <b className="tracking-widest">{devCode}</b>
          </div>
        )}

        <input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          inputMode="numeric" placeholder="••••••"
          className="mb-3 h-12 w-full rounded-lg border border-border text-center text-2xl tracking-[0.5em] outline-none focus:border-primary" />

        {error && <p className="mb-3 text-sm text-danger">{error}</p>}

        <Button className="w-full" onClick={submit} disabled={busy || code.length < 6}>{busy ? "Verifying…" : "Verify & continue"}</Button>
        <button onClick={send} disabled={busy} className="mt-3 text-xs text-primary hover:underline">{sent ? "Resend code" : "Send code"}</button>
      </div>
    </div>
  );
}
