"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { PdfPage } from "@/components/pdf/PdfPage";
import { Button, Input } from "@/components/ui";
import { FIELD_TYPES, FIELD_META, submitterColor } from "@/lib/fields";
import { saveTemplate } from "@/lib/actions/templates";
import { uuid } from "@/lib/utils";
import type { Template, Field, FieldType, TemplateSubmitter, Area, SchemaItem } from "@/lib/types";
import { Trash2, Save, Send, GripVertical, Settings2, UserPlus, FilePlus, FileText, X } from "lucide-react";
import { SendModal } from "./SendModal";
import { FieldSettings } from "./FieldSettings";

export function Builder({ template }: { template: Template }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [name, setName] = useState(template.name);
  const [schema, setSchema] = useState<SchemaItem[]>(template.schema);
  const [submitters, setSubmitters] = useState<TemplateSubmitter[]>(template.submitters);
  const [activeSubmitter, setActiveSubmitter] = useState(template.submitters[0]?.uuid);
  const [fields, setFields] = useState<Field[]>(template.fields);
  const [tool, setTool] = useState<FieldType | null>(null);
  const [placingAreaFor, setPlacingAreaFor] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [showSend, setShowSend] = useState(searchParams.get("send") === "1");
  const [uploadingDoc, setUploadingDoc] = useState(false);

  const submitterIndex = useMemo(() => Object.fromEntries(submitters.map((s, i) => [s.uuid, i])), [submitters]);

  const dirty = useRef(false);
  useEffect(() => { dirty.current = true; }, [name, schema, submitters, fields]);
  useEffect(() => {
    const t = setInterval(() => { if (dirty.current) { dirty.current = false; persist(false); } }, 4000);
    return () => clearInterval(t);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  const persist = useCallback(async (manual: boolean) => {
    if (manual) setSaving(true);
    await saveTemplate(template.id, { name, schema, submitters, fields });
    setSavedAt(new Date().toLocaleTimeString());
    if (manual) setSaving(false);
  }, [template.id, name, schema, submitters, fields]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (!selected) return;
      if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); deleteField(selected); }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "d") { e.preventDefault(); duplicateField(selected); }
      if (e.key === "Escape") { setTool(null); setPlacingAreaFor(null); }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- documents ----------
  async function addDocument(file: File) {
    setUploadingDoc(true);
    try {
      const fd = new FormData(); fd.append("file", file);
      const res = await fetch("/api/files/upload", { method: "POST", body: fd });
      if (!res.ok) throw new Error("upload failed");
      const data = await res.json();
      setSchema((p) => [...p, { attachment_uuid: data.attachment_uuid, name: data.name, file_id: data.file_id, pages: data.pages }]);
    } finally { setUploadingDoc(false); }
  }
  function removeDocument(attachment_uuid: string) {
    if (schema.length <= 1) return;
    setSchema((p) => p.filter((d) => d.attachment_uuid !== attachment_uuid));
    setFields((prev) =>
      prev.map((f) => ({ ...f, areas: f.areas.filter((a) => a.attachment_uuid !== attachment_uuid) }))
          .filter((f) => f.areas.length > 0));
  }

  // ---------- fields ----------
  function makeField(type: FieldType, area: Area): Field {
    const meta = FIELD_META[type];
    return {
      uuid: uuid(), type, name: defaultName(type, fields),
      submitter_uuid: meta.signer ? activeSubmitter : submitters[0].uuid,
      required: meta.signer, areas: [area],
      options: meta.hasOptions ? [{ uuid: uuid(), value: "Option 1" }, { uuid: uuid(), value: "Option 2" }] : undefined,
      preferences: { color: meta.color },
    };
  }
  function handlePlace(attachment_uuid: string, page: number, nx: number, ny: number, dw?: number, dh?: number) {
    if (tool) {
      const meta = FIELD_META[tool];
      const w = dw && dw > 0.01 ? dw : meta.defaultW;
      const h = dh && dh > 0.008 ? dh : meta.defaultH;
      const area: Area = { page, attachment_uuid, x: clamp(nx, w), y: clamp(ny, h), w, h };
      const f = makeField(tool, area);
      setFields((prev) => [...prev, f]); setSelected(f.uuid);
    } else if (placingAreaFor) {
      const f = fields.find((x) => x.uuid === placingAreaFor);
      if (!f) return;
      const base = f.areas[0];
      const w = base?.w ?? 0.2, h = base?.h ?? 0.03;
      const area: Area = { page, attachment_uuid, x: clamp(nx, w), y: clamp(ny, h), w, h, ...(base?.option_uuid ? {} : {}) };
      setFields((prev) => prev.map((x) => (x.uuid === placingAreaFor ? { ...x, areas: [...x.areas, area] } : x)));
      setPlacingAreaFor(null);
    }
  }
  function updateField(u: string, patch: Partial<Field>) {
    setFields((prev) => prev.map((f) => (f.uuid === u ? { ...f, ...patch } : f)));
  }
  function updateArea(u: string, ai: number, patch: Partial<Area>) {
    setFields((prev) => prev.map((f) => (f.uuid === u ? { ...f, areas: f.areas.map((a, i) => (i === ai ? { ...a, ...patch } : a)) } : f)));
  }
  function deleteArea(u: string, ai: number) {
    setFields((prev) => prev.map((f) => {
      if (f.uuid !== u) return f;
      if (f.areas.length <= 1) return f; // keep at least one
      return { ...f, areas: f.areas.filter((_, i) => i !== ai) };
    }));
  }
  function deleteField(u: string) {
    setFields((prev) => prev.filter((f) => f.uuid !== u));
    if (selected === u) setSelected(null);
  }
  function duplicateField(u: string) {
    const f = fields.find((x) => x.uuid === u);
    if (!f) return;
    const copy: Field = {
      ...f, uuid: uuid(), name: `${f.name} copy`,
      options: f.options?.map((o) => ({ ...o, uuid: uuid() })),
      areas: f.areas.map((a) => ({ ...a, x: Math.min(a.x + 0.03, 1 - a.w), y: Math.min(a.y + 0.03, 1 - a.h) })),
    };
    setFields((prev) => [...prev, copy]); setSelected(copy.uuid);
  }

  // ---------- submitters ----------
  function addSubmitter() {
    const s: TemplateSubmitter = { uuid: uuid(), name: `Party ${submitters.length + 1}`, order: submitters.length + 1 };
    setSubmitters((p) => [...p, s]); setActiveSubmitter(s.uuid);
  }
  function renameSubmitter(u: string, v: string) { setSubmitters((p) => p.map((s) => (s.uuid === u ? { ...s, name: v } : s))); }
  function removeSubmitter(u: string) {
    if (submitters.length <= 1) return;
    setSubmitters((p) => p.filter((s) => s.uuid !== u));
    setFields((p) => p.filter((f) => f.submitter_uuid !== u));
    if (activeSubmitter === u) setActiveSubmitter(submitters[0].uuid);
  }

  const selectedField = fields.find((f) => f.uuid === selected) || null;
  const placing = !!tool || !!placingAreaFor;

  return (
    <div className="flex h-screen flex-col">
      <header className="flex items-center justify-between border-b border-border bg-white px-5 py-3">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => router.push("/templates")}>← Templates</Button>
          <Input value={name} onChange={(e) => setName(e.target.value)} className="w-72 font-medium" />
        </div>
        <div className="flex items-center gap-3">
          {savedAt && <span className="hidden text-xs text-muted sm:inline">Saved {savedAt}</span>}
          <Button variant="outline" size="sm" onClick={() => persist(true)} disabled={saving}><Save size={16} /> {saving ? "Saving…" : "Save"}</Button>
          <Button size="sm" onClick={async () => { await persist(true); setShowSend(true); }}><Send size={16} /> Send</Button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        <aside className="w-60 shrink-0 overflow-y-auto border-r border-border bg-white p-4 scrollbar-thin">
          {/* documents */}
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Documents</h3>
            <label className="cursor-pointer text-primary hover:opacity-70" title="Add PDF">
              <FilePlus size={16} />
              <input type="file" accept="application/pdf" className="hidden"
                onChange={(e) => { const f = e.target.files?.[0]; if (f) addDocument(f); e.currentTarget.value = ""; }} />
            </label>
          </div>
          <div className="mb-5 space-y-1">
            {schema.map((d) => (
              <div key={d.attachment_uuid} className="flex items-center gap-2 rounded-lg border border-border px-2 py-1.5">
                <FileText size={14} className="shrink-0 text-slate-400" />
                <span className="flex-1 truncate text-xs" title={d.name}>{d.name}</span>
                <span className="text-[10px] text-muted">{d.pages}p</span>
                {schema.length > 1 && <button onClick={() => removeDocument(d.attachment_uuid)} className="text-slate-300 hover:text-danger"><X size={13} /></button>}
              </div>
            ))}
            {uploadingDoc && <div className="px-2 py-1 text-xs text-muted">Uploading…</div>}
          </div>

          {/* parties */}
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Parties</h3>
            <button onClick={addSubmitter} className="text-primary hover:opacity-70"><UserPlus size={16} /></button>
          </div>
          <div className="mb-5 space-y-1">
            {submitters.map((s, i) => (
              <div key={s.uuid} className={`flex items-center gap-2 rounded-lg border px-2 py-1.5 ${activeSubmitter === s.uuid ? "border-primary bg-accent" : "border-border"}`}>
                <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: submitterColor(i) }} />
                <input value={s.name} onChange={(e) => renameSubmitter(s.uuid, e.target.value)} onFocus={() => setActiveSubmitter(s.uuid)}
                  className="w-full bg-transparent text-sm outline-none" />
                {submitters.length > 1 && <button onClick={() => removeSubmitter(s.uuid)} className="text-slate-300 hover:text-danger"><Trash2 size={14} /></button>}
              </div>
            ))}
          </div>

          {/* fields */}
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Fields</h3>
          <p className="mb-2 text-xs text-muted">Pick a field, then click or drag on the document.</p>
          <div className="grid grid-cols-2 gap-1.5">
            {FIELD_TYPES.map((f) => (
              <button key={f.type} onClick={() => { setTool(tool === f.type ? null : f.type); setPlacingAreaFor(null); }}
                className={`rounded-lg border px-2 py-2 text-xs font-medium transition ${tool === f.type ? "border-primary bg-accent text-primary" : "border-border hover:bg-slate-50"}`}
                style={{ borderLeftColor: f.color, borderLeftWidth: 3 }}>{f.label}</button>
            ))}
          </div>
          <p className="mt-4 text-[11px] leading-relaxed text-muted">Select a field, press <b>Del</b> to remove or <b>⌘/Ctrl+D</b> to duplicate. Drag a box to size it.</p>
        </aside>

        <div className="relative flex-1 overflow-y-auto bg-slate-100 p-8 scrollbar-thin" onClick={() => setSelected(null)}>
          {placing && (
            <div className="sticky top-0 z-10 mx-auto mb-3 max-w-3xl rounded-lg bg-primary px-3 py-2 text-center text-xs font-medium text-primary-foreground">
              {tool ? <>Click or drag to place a <b>{FIELD_META[tool].label}</b>.</> : <>Click to place another copy of this field.</>}
              <button onClick={() => { setTool(null); setPlacingAreaFor(null); }} className="ml-2 underline">cancel</button>
            </div>
          )}
          <div className="mx-auto max-w-3xl space-y-6">
            {schema.length === 0 && <div className="rounded-xl bg-white p-10 text-center text-muted">No document uploaded.</div>}
            {schema.map((doc) =>
              Array.from({ length: doc.pages }).map((_, pageIndex) => (
                <PageCanvas key={`${doc.attachment_uuid}-${pageIndex}`}
                  fileUrl={`/api/files/${doc.file_id}`} pageIndex={pageIndex} attachmentUuid={doc.attachment_uuid}
                  fields={fields} submitterIndex={submitterIndex} selected={selected} placing={placing}
                  onPlace={(nx, ny, dw, dh) => handlePlace(doc.attachment_uuid, pageIndex, nx, ny, dw, dh)}
                  onSelect={setSelected} onMoveArea={updateArea} onDeleteArea={deleteArea} />
              )),
            )}
          </div>
        </div>

        <aside className="w-72 shrink-0 overflow-y-auto border-l border-border bg-white p-4 scrollbar-thin">
          {selectedField ? (
            <FieldSettings field={selectedField} submitters={submitters} allFields={fields}
              onChange={(p) => updateField(selectedField.uuid, p)}
              onDelete={() => deleteField(selectedField.uuid)}
              onDuplicate={() => duplicateField(selectedField.uuid)}
              onPlaceAgain={() => { setPlacingAreaFor(selectedField.uuid); setTool(null); }} />
          ) : (
            <div className="flex flex-col items-center justify-center pt-16 text-center text-sm text-muted">
              <Settings2 className="mb-2 text-slate-300" size={28} /> Select a field to edit its settings.
            </div>
          )}
        </aside>
      </div>

      {showSend && <SendModal template={{ ...template, schema, submitters, fields }} onClose={() => setShowSend(false)} />}
    </div>
  );
}

function clamp(v: number, size: number) { return Math.max(0, Math.min(v, 1 - size)); }
function defaultName(type: FieldType, fields: Field[]) {
  const base = FIELD_META[type].label;
  const count = fields.filter((f) => f.type === type).length;
  return count ? `${base} ${count + 1}` : base;
}

function PageCanvas({
  fileUrl, pageIndex, attachmentUuid, fields, submitterIndex, selected, placing, onPlace, onSelect, onMoveArea, onDeleteArea,
}: {
  fileUrl: string; pageIndex: number; attachmentUuid: string;
  fields: Field[]; submitterIndex: Record<string, number>; selected: string | null; placing: boolean;
  onPlace: (nx: number, ny: number, dw?: number, dh?: number) => void;
  onSelect: (u: string) => void;
  onMoveArea: (u: string, ai: number, patch: Partial<Area>) => void;
  onDeleteArea: (u: string, ai: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const draw = useRef<{ x: number; y: number } | null>(null);
  const [rect, setRect] = useState<{ x: number; y: number; w: number; h: number } | null>(null);

  // flatten all field areas on this page
  const items = fields.flatMap((f) => f.areas.map((a, ai) => ({ f, a, ai }))).filter((it) => it.a.attachment_uuid === attachmentUuid && it.a.page === pageIndex);

  function norm(e: React.PointerEvent) {
    const r = ref.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  }
  function down(e: React.PointerEvent) {
    if (!placing || !ref.current) return;
    e.stopPropagation();
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    draw.current = norm(e);
  }
  function move(e: React.PointerEvent) {
    if (!draw.current) return;
    const p = norm(e);
    setRect({ x: Math.min(p.x, draw.current.x), y: Math.min(p.y, draw.current.y), w: Math.abs(p.x - draw.current.x), h: Math.abs(p.y - draw.current.y) });
  }
  function up(e: React.PointerEvent) {
    if (!draw.current) return;
    const start = draw.current; draw.current = null;
    const p = norm(e); const w = Math.abs(p.x - start.x), h = Math.abs(p.y - start.y);
    setRect(null);
    if (w < 0.01 || h < 0.008) onPlace(start.x, start.y);
    else onPlace(Math.min(p.x, start.x), Math.min(p.y, start.y), w, h);
  }

  return (
    <div ref={ref} onPointerDown={down} onPointerMove={move} onPointerUp={up}
      className={`relative bg-white shadow-md ${placing ? "cursor-crosshair" : ""}`}>
      <PdfPage fileUrl={fileUrl} pageIndex={pageIndex} />
      {items.map(({ f, a, ai }) => (
        <FieldBox key={`${f.uuid}-${ai}`} field={f} area={a} areaIndex={ai} color={submitterColor(submitterIndex[f.submitter_uuid] ?? 0)}
          selected={selected === f.uuid} multi={f.areas.length > 1} containerRef={ref}
          onSelect={() => onSelect(f.uuid)} onMove={(patch) => onMoveArea(f.uuid, ai, patch)} onDelete={() => onDeleteArea(f.uuid, ai)} />
      ))}
      {rect && (
        <div className="pointer-events-none absolute border-2 border-dashed border-primary bg-primary/10"
          style={{ left: `${rect.x * 100}%`, top: `${rect.y * 100}%`, width: `${rect.w * 100}%`, height: `${rect.h * 100}%` }} />
      )}
    </div>
  );
}

function FieldBox({
  field, area, areaIndex, color, selected, multi, containerRef, onSelect, onMove, onDelete,
}: {
  field: Field; area: Area; areaIndex: number; color: string; selected: boolean; multi: boolean;
  containerRef: React.RefObject<HTMLDivElement | null>;
  onSelect: () => void; onMove: (patch: Partial<Area>) => void; onDelete: () => void;
}) {
  const a = area;
  const drag = useRef<{ mode: "move" | "resize"; sx: number; sy: number; ax: number; ay: number; aw: number; ah: number } | null>(null);

  function start(mode: "move" | "resize", e: React.PointerEvent) {
    e.stopPropagation(); e.preventDefault();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { mode, sx: e.clientX, sy: e.clientY, ax: a.x, ay: a.y, aw: a.w, ah: a.h };
    onSelect();
  }
  function move(e: React.PointerEvent) {
    if (!drag.current || !containerRef.current) return;
    const r = containerRef.current.getBoundingClientRect();
    const dx = (e.clientX - drag.current.sx) / r.width;
    const dy = (e.clientY - drag.current.sy) / r.height;
    if (drag.current.mode === "move") {
      onMove({ x: Math.max(0, Math.min(drag.current.ax + dx, 1 - a.w)), y: Math.max(0, Math.min(drag.current.ay + dy, 1 - a.h)) });
    } else {
      onMove({ w: Math.max(0.02, Math.min(drag.current.aw + dx, 1 - a.x)), h: Math.max(0.012, Math.min(drag.current.ah + dy, 1 - a.y)) });
    }
  }
  function end() { drag.current = null; }

  return (
    <div onPointerDown={(e) => start("move", e)} onPointerMove={move} onPointerUp={end}
      onClick={(e) => { e.stopPropagation(); onSelect(); }}
      className={`field-area ${selected ? "selected" : ""}`}
      style={{ left: `${a.x * 100}%`, top: `${a.y * 100}%`, width: `${a.w * 100}%`, height: `${a.h * 100}%`, borderColor: color, background: `${color}22`, color }}
      title={field.name}>
      <span className="pointer-events-none flex items-center gap-1 truncate px-1">
        <GripVertical size={10} /> {field.name}{field.required ? " *" : ""}{field.conditions?.length ? " ⓘ" : ""}
      </span>
      {selected && multi && (
        <button onPointerDown={(e) => { e.stopPropagation(); e.preventDefault(); onDelete(); }}
          className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full border border-white bg-danger text-white" title="Remove this placement">
          <X size={10} />
        </button>
      )}
      <span onPointerDown={(e) => start("resize", e)} className="absolute -bottom-1 -right-1 h-3 w-3 cursor-nwse-resize rounded-sm border border-white" style={{ background: color }} />
    </div>
  );
}
