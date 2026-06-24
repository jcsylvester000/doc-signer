"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { PdfPage } from "@/components/pdf/PdfPage";
import { Button } from "@/components/ui";
import { FIELD_META } from "@/lib/fields";
import { saveSignerValues, declineSigner } from "@/lib/actions/signing";
import { isEmpty, isFieldVisible, formulaValue, hasFormula } from "@/lib/logic";
import { SignatureModal } from "./SignatureModal";
import type { Field, SchemaItem } from "@/lib/types";
import { FileSignature, Check, CheckCircle2, PenLine, Upload, ChevronRight, ArrowDown } from "lucide-react";

interface Props {
  slug: string; docName: string; schema: SchemaItem[];
  fields: Field[]; signerColor: string; initialValues: Record<string, unknown>;
}

export function SigningForm({ slug, docName, schema, fields, signerColor, initialValues }: Props) {
  // prefill defaults
  const seeded = useMemo(() => {
    const v: Record<string, unknown> = { ...initialValues };
    for (const f of fields) {
      if (isEmpty(v[f.uuid]) && f.default_value != null && f.default_value !== "") v[f.uuid] = f.default_value;
    }
    return v;
  }, [fields, initialValues]);

  const [values, setValues] = useState<Record<string, unknown>>(seeded);
  const [focused, setFocused] = useState<string | null>(null);
  const [sigField, setSigField] = useState<Field | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [started, setStarted] = useState(false);
  const boxRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // recompute formula fields whenever inputs change
  useEffect(() => {
    setValues((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const f of fields) {
        if (!hasFormula(f)) continue;
        const computed = formulaValue(f, prev);
        if (next[f.uuid] !== computed) { next[f.uuid] = computed; changed = true; }
      }
      return changed ? next : prev;
    });
  }, [values, fields]);

  const visible = useMemo(() => fields.filter((f) => isFieldVisible(f, values)), [fields, values]);
  const fillable = visible.filter((f) => f.type !== "heading" && !f.readonly && !hasFormula(f));

  const validationError = (f: Field, v: unknown): string | null => {
    if (isEmpty(v)) return null;
    const val = f.validation;
    if (!val) return null;
    if (val.pattern) { try { if (!new RegExp(val.pattern).test(String(v))) return val.message || "Invalid format"; } catch {} }
    if (f.type === "number") {
      const n = Number(v);
      if (val.min != null && n < val.min) return `Must be ≥ ${val.min}`;
      if (val.max != null && n > val.max) return `Must be ≤ ${val.max}`;
    }
    return null;
  };

  const incomplete = useMemo(
    () => fillable.filter((f) => (f.required && isEmpty(values[f.uuid])) || validationError(f, values[f.uuid])),
    [fillable, values], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const requiredLeft = incomplete.length;
  const totalRequired = fillable.filter((f) => f.required).length;
  const doneRequired = totalRequired - fillable.filter((f) => f.required && isEmpty(values[f.uuid])).length;

  function setValue(uuid: string, v: unknown) { setValues((p) => ({ ...p, [uuid]: v })); }

  function focusField(uuid: string) {
    setFocused(uuid);
    boxRefs.current[uuid]?.scrollIntoView({ behavior: "smooth", block: "center" });
    const f = fields.find((x) => x.uuid === uuid);
    if (f && (f.type === "signature" || f.type === "initials")) setSigField(f);
  }

  function goNext() {
    setStarted(true);
    const next = incomplete[0];
    if (next) focusField(next.uuid);
  }

  function focusByOffset(delta: number) {
    const i = fillable.findIndex((f) => f.uuid === focused);
    const ni = i + delta;
    if (ni >= 0 && ni < fillable.length) focusField(fillable[ni].uuid);
  }
  function mobileNext() {
    const i = fillable.findIndex((f) => f.uuid === focused);
    if (i >= 0 && i < fillable.length - 1) focusField(fillable[i + 1].uuid);
    else if (requiredLeft === 0) complete();
    else goNext();
  }

  async function complete() {
    setBusy(true); setError(null);
    const res = await saveSignerValues(slug, values, true, {
      ua: navigator.userAgent, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
    if (!res.ok) {
      setError(res.error || "Could not complete");
      if (res.missingField) focusField(res.missingField);
      setBusy(false);
      return;
    }
    setDone(true);
  }

  async function decline(reason: string) {
    await declineSigner(slug, reason);
    setDeclining(false); setDone(true);
  }

  if (done) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="max-w-md rounded-2xl bg-white p-10 text-center shadow-sm">
          <CheckCircle2 className="mx-auto mb-4 text-green-600" size={56} />
          <h1 className="mb-2 text-2xl font-bold text-slate-900">All done!</h1>
          <p className="mb-6 text-sm text-muted">Thank you. Your response for “{docName}” has been recorded.</p>
          <a href={`/api/sign/${slug}/download`}><Button className="w-full">Download a copy</Button></a>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-100">
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-border bg-white px-5 py-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground"><FileSignature size={18} /></div>
          <span className="font-semibold">{docName}</span>
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-2 sm:flex">
            <div className="h-1.5 w-28 overflow-hidden rounded-full bg-slate-200">
              <div className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${totalRequired ? (doneRequired / totalRequired) * 100 : 100}%` }} />
            </div>
            <span className="text-xs text-muted">{doneRequired}/{totalRequired}</span>
          </div>
          <Button variant="ghost" size="sm" onClick={() => setDeclining(true)}>Decline</Button>
          <Button size="sm" onClick={complete} disabled={busy || requiredLeft > 0}>
            <Check size={16} /> {busy ? "Submitting…" : "Complete"}
          </Button>
        </div>
      </header>

      <div className="flex flex-1">
        {/* document */}
        <div className="flex-1 overflow-y-auto p-4 pb-44 scrollbar-thin sm:p-6 md:pb-6">
          <div className="mx-auto max-w-3xl space-y-5">
            {schema.map((doc) =>
              Array.from({ length: doc.pages }).map((_, pageIndex) => {
                const items = visible
                  .flatMap((f) => f.areas.map((a, ai) => ({ f, a, ai })))
                  .filter((it) => it.a.attachment_uuid === doc.attachment_uuid && it.a.page === pageIndex);
                return (
                  <div key={`${doc.attachment_uuid}-${pageIndex}`} className="relative bg-white shadow-md">
                    <PdfPage fileUrl={`/api/files/${doc.file_id}`} pageIndex={pageIndex} />
                    {items.map(({ f, a, ai }) => {
                      const filled = !isEmpty(values[f.uuid]);
                      const editable = !f.readonly && !hasFormula(f) && f.type !== "heading";
                      return (
                        <div key={`${f.uuid}-${ai}`}
                          ref={ai === 0 ? (el) => { boxRefs.current[f.uuid] = el; } : undefined}
                          onClick={() => editable && focusField(f.uuid)}
                          className="field-area"
                          style={{
                            left: `${a.x * 100}%`, top: `${a.y * 100}%`, width: `${a.w * 100}%`, height: `${a.h * 100}%`,
                            borderColor: signerColor, borderStyle: editable ? "solid" : "dashed",
                            background: filled ? "#ffffff" : `${signerColor}1a`,
                            boxShadow: focused === f.uuid ? `0 0 0 2px ${signerColor}` : undefined, color: "#0f172a",
                            cursor: editable ? "pointer" : "default",
                          }}>
                          <DocFieldPreview field={f} value={values[f.uuid]} />
                        </div>
                      );
                    })}
                  </div>
                );
              }),
            )}
          </div>
        </div>

        {/* panel */}
        <aside className="hidden w-80 shrink-0 overflow-y-auto border-l border-border bg-white p-4 scrollbar-thin md:block">
          <h2 className="mb-1 text-sm font-semibold uppercase tracking-wide text-muted">Fields</h2>
          <p className="mb-4 text-xs text-muted">Complete the fields, then click Complete.</p>
          <div className="space-y-3">
            {visible.filter((f) => f.type !== "heading").map((f) => {
              const err = validationError(f, values[f.uuid]);
              return (
                <div key={f.uuid}
                  className={`rounded-lg border p-3 ${focused === f.uuid ? "border-primary" : err ? "border-danger" : "border-border"}`}
                  onClick={() => setFocused(f.uuid)}>
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-sm font-medium text-slate-800">
                      {f.name}{f.required && <span className="text-danger"> *</span>}
                    </span>
                    {!isEmpty(values[f.uuid]) && !err && <Check size={14} className="text-green-600" />}
                  </div>
                  <FieldInput field={f} value={values[f.uuid]} setValue={(v) => setValue(f.uuid, v)}
                    onOpenSignature={() => setSigField(f)} onFocus={() => focusField(f.uuid)} />
                  {err && <p className="mt-1 text-xs text-danger">{err}</p>}
                </div>
              );
            })}
          </div>
        </aside>
      </div>

      {/* guided navigator (floating) */}
      {requiredLeft > 0 ? (
        <button onClick={goNext}
          className="fixed bottom-6 left-1/2 z-30 hidden md:flex -translate-x-1/2 items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-lg hover:opacity-90">
          {!started ? "Start" : "Next field"} <ChevronRight size={16} />
          <span className="ml-1 rounded-full bg-white/20 px-2 py-0.5 text-xs">{requiredLeft} left</span>
        </button>
      ) : (
        <button onClick={complete} disabled={busy}
          className="fixed bottom-6 left-1/2 z-30 hidden md:flex -translate-x-1/2 items-center gap-2 rounded-full bg-green-600 px-6 py-3 text-sm font-semibold text-white shadow-lg hover:opacity-90 disabled:opacity-60">
          <Check size={16} /> {busy ? "Submitting…" : "Complete document"}
        </button>
      )}

      {/* mobile bottom bar / sheet */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-white px-3 py-2 shadow-[0_-2px_8px_rgba(0,0,0,0.06)] md:hidden">
        {(() => {
          const cur = fillable.find((f) => f.uuid === focused);
          const idx = fillable.findIndex((f) => f.uuid === focused);
          if (cur) {
            const err = validationError(cur, values[cur.uuid]);
            return (
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-sm font-medium text-slate-800">
                    {cur.name}{cur.required && <span className="text-danger"> *</span>}
                    <span className="ml-2 text-xs text-muted">{idx + 1}/{fillable.length}</span>
                  </span>
                  <button onClick={() => setFocused(null)} className="text-xs text-muted">Hide</button>
                </div>
                <FieldInput field={cur} value={values[cur.uuid]} setValue={(v) => setValue(cur.uuid, v)}
                  onOpenSignature={() => setSigField(cur)} onFocus={() => {}} />
                {err && <p className="mt-1 text-xs text-danger">{err}</p>}
                <div className="mt-2 flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={() => focusByOffset(-1)} disabled={idx <= 0}>Prev</Button>
                  <Button size="sm" className="flex-1" onClick={mobileNext}>
                    {idx < fillable.length - 1 ? "Next" : requiredLeft === 0 ? "Complete" : "Next"} <ChevronRight size={15} />
                  </Button>
                </div>
              </div>
            );
          }
          return (
            <div className="flex items-center gap-3">
              <div className="flex-1">
                <div className="h-1.5 overflow-hidden rounded-full bg-slate-200">
                  <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${totalRequired ? (doneRequired / totalRequired) * 100 : 100}%` }} />
                </div>
                <span className="text-[11px] text-muted">{doneRequired}/{totalRequired} required</span>
              </div>
              {requiredLeft > 0 ? (
                <Button size="sm" onClick={goNext}>{!started ? "Start" : "Next field"} <ChevronRight size={15} /></Button>
              ) : (
                <Button size="sm" className="bg-green-600" onClick={complete} disabled={busy}><Check size={15} /> {busy ? "…" : "Complete"}</Button>
              )}
            </div>
          );
        })()}
      </div>

      {error && (
        <div className="fixed bottom-20 left-1/2 z-40 -translate-x-1/2 rounded-lg bg-danger px-4 py-2 text-sm text-white shadow-lg">{error}</div>
      )}
      {sigField && (
        <SignatureModal title={sigField.type === "initials" ? "Add your initials" : "Add your signature"}
          onClose={() => setSigField(null)}
          onComplete={(fileId) => { setValue(sigField.uuid, fileId); setSigField(null); }} />
      )}
      {declining && <DeclineModal onClose={() => setDeclining(false)} onConfirm={decline} />}
    </div>
  );
}

function DocFieldPreview({ field, value }: { field: Field; value: unknown }) {
  if (field.type === "heading") return <span className="pointer-events-none truncate px-1 text-[11px] font-semibold">{field.name}</span>;
  if (isEmpty(value)) {
    const label = hasFormula(field) ? "=" : field.readonly ? field.name : FIELD_META[field.type].label;
    return <span className="pointer-events-none flex items-center gap-1 truncate px-1 text-[10px] font-medium opacity-70"><ArrowDown size={9} /> {label}</span>;
  }
  if (["signature", "initials", "image", "stamp"].includes(field.type) && typeof value === "string") {
    return <img src={`/api/files/${value}`} alt="" className="pointer-events-none max-h-full max-w-full object-contain" />;
  }
  if (field.type === "checkbox") return <span className="px-1 text-xs">{value ? "☑" : "☐"}</span>;
  const text = Array.isArray(value) ? value.join(", ") : String(value);
  return <span className="pointer-events-none truncate px-1 text-[11px]">{text}</span>;
}

function FieldInput({ field, value, setValue, onOpenSignature, onFocus }: {
  field: Field; value: unknown; setValue: (v: unknown) => void; onOpenSignature: () => void; onFocus: () => void;
}) {
  const base = "h-9 w-full rounded-lg border border-border bg-white px-2 text-sm outline-none focus:border-primary";
  if (hasFormula(field)) {
    return <input className={`${base} bg-slate-50`} disabled value={value != null && value !== "" ? String(value) : "(auto)"} />;
  }
  switch (field.type) {
    case "signature":
    case "initials":
      return <Button variant={isEmpty(value) ? "primary" : "outline"} size="sm" className="w-full" onClick={onOpenSignature}>
        <PenLine size={14} /> {isEmpty(value) ? "Sign here" : "Re-sign"}</Button>;
    case "image":
    case "file":
      return <FileInput accept={field.type === "image" ? "image/*" : undefined} value={value} setValue={setValue} />;
    case "checkbox":
      return <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={value === true} onChange={(e) => setValue(e.target.checked)} /> Checked</label>;
    case "date":
      return <div className="flex gap-1">
        <input type="date" className={base} value={(value as string) || ""} onFocus={onFocus} onChange={(e) => setValue(e.target.value)} />
        <Button variant="outline" size="sm" onClick={() => setValue(new Date().toISOString().slice(0, 10))}>Today</Button>
      </div>;
    case "datenow":
      return <input className={`${base} bg-slate-50`} disabled value="Auto-filled on completion" />;
    case "number":
      return <input type="number" className={base} value={(value as string) ?? ""} onFocus={onFocus} onChange={(e) => setValue(e.target.value)} />;
    case "phone":
      return <input type="tel" className={base} value={(value as string) || ""} onFocus={onFocus} onChange={(e) => setValue(e.target.value)} placeholder="+1 555 000 0000" />;
    case "cells":
      return <input className={`${base} tracking-[0.4em] font-mono`} value={(value as string) || ""} onFocus={onFocus}
        onChange={(e) => setValue(e.target.value)} placeholder="ABC123" />;
    case "select":
    case "radio":
      return <select className={base} value={(value as string) || ""} onFocus={onFocus} onChange={(e) => setValue(e.target.value)}>
        <option value="">Choose…</option>
        {(field.options ?? []).map((o) => <option key={o.uuid} value={o.value}>{o.value}</option>)}
      </select>;
    case "multiple":
      return <div className="space-y-1">
        {(field.options ?? []).map((o) => {
          const arr = Array.isArray(value) ? (value as string[]) : [];
          return <label key={o.uuid} className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={arr.includes(o.value)}
              onChange={(e) => setValue(e.target.checked ? [...arr, o.value] : arr.filter((x) => x !== o.value))} /> {o.value}
          </label>;
        })}
      </div>;
    default:
      return <input className={base} value={(value as string) || ""} onFocus={onFocus} onChange={(e) => setValue(e.target.value)} placeholder="Type here" />;
  }
}

function FileInput({ accept, value, setValue }: { accept?: string; value: unknown; setValue: (v: unknown) => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-border py-2 text-sm text-slate-600 hover:bg-slate-50">
      <Upload size={14} /> {busy ? "Uploading…" : isEmpty(value) ? "Upload" : "Replace file"}
      <input type="file" accept={accept} className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0]; if (!file) return;
          setBusy(true);
          const fd = new FormData(); fd.append("file", file);
          const res = await fetch("/api/attachments", { method: "POST", body: fd });
          const data = await res.json(); setValue(data.id); setBusy(false);
        }} />
    </label>
  );
}

function DeclineModal({ onClose, onConfirm }: { onClose: () => void; onConfirm: (reason: string) => void }) {
  const [reason, setReason] = useState("");
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <h2 className="mb-2 text-lg font-semibold">Decline to sign</h2>
        <p className="mb-3 text-sm text-muted">Optionally tell the sender why.</p>
        <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3}
          className="w-full rounded-lg border border-border p-2 text-sm" placeholder="Reason (optional)" />
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button variant="danger" onClick={() => onConfirm(reason)}>Decline</Button>
        </div>
      </div>
    </div>
  );
}
