"use client";
import { Input } from "@/components/ui";
import { FIELD_META } from "@/lib/fields";
import type { Field, TemplateSubmitter, FieldCondition } from "@/lib/types";
import { Trash2, Plus, Copy, GitBranch, Sigma, CopyPlus } from "lucide-react";

const CONDITION_ACTIONS: { value: FieldCondition["action"]; label: string; needsValue: boolean }[] = [
  { value: "equal", label: "is equal to", needsValue: true },
  { value: "not_equal", label: "is not equal to", needsValue: true },
  { value: "contains", label: "contains", needsValue: true },
  { value: "does_not_contain", label: "does not contain", needsValue: true },
  { value: "checked", label: "is checked", needsValue: false },
  { value: "unchecked", label: "is unchecked", needsValue: false },
  { value: "not_empty", label: "is filled", needsValue: false },
  { value: "empty", label: "is empty", needsValue: false },
  { value: "greater_than", label: "is greater than", needsValue: true },
  { value: "less_than", label: "is less than", needsValue: true },
];

export function FieldSettings({
  field, submitters, allFields, onChange, onDelete, onDuplicate, onPlaceAgain,
}: {
  field: Field; submitters: TemplateSubmitter[]; allFields: Field[];
  onChange: (p: Partial<Field>) => void; onDelete: () => void; onDuplicate: () => void; onPlaceAgain: () => void;
}) {
  const meta = FIELD_META[field.type];
  const sel = "h-9 w-full rounded-lg border border-border bg-white px-2 text-sm";
  const numberLike = field.type === "number";
  const textLike = ["text", "phone", "cells"].includes(field.type);
  const otherFields = allFields.filter((f) => f.uuid !== field.uuid && f.submitter_uuid === field.submitter_uuid);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">{meta.label} field</h3>
        <div className="flex gap-1">
          <button onClick={onDuplicate} title="Duplicate" className="text-slate-400 hover:text-primary"><Copy size={16} /></button>
          <button onClick={onDelete} title="Delete" className="text-slate-400 hover:text-danger"><Trash2 size={16} /></button>
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-muted">Name</label>
        <Input value={field.name} onChange={(e) => onChange({ name: e.target.value })} className="h-9" />
      </div>

      {meta.signer && (
        <div className="rounded-lg bg-slate-50 p-2">
          <div className="mb-1 text-xs font-medium text-muted">
            Placed on {field.areas.length} {field.areas.length === 1 ? "spot" : "spots"}
          </div>
          <button onClick={onPlaceAgain} className="flex items-center gap-1 text-xs font-medium text-primary hover:underline">
            <CopyPlus size={13} /> Place on another page
          </button>
        </div>
      )}

      {meta.signer && (
        <div>
          <label className="mb-1 block text-xs font-medium text-muted">Assigned to</label>
          <select value={field.submitter_uuid} onChange={(e) => onChange({ submitter_uuid: e.target.value })} className={sel}>
            {submitters.map((s) => <option key={s.uuid} value={s.uuid}>{s.name}</option>)}
          </select>
        </div>
      )}

      {meta.signer && (
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={!!field.required} onChange={(e) => onChange({ required: e.target.checked })} /> Required
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={!!field.readonly} onChange={(e) => onChange({ readonly: e.target.checked })} /> Read-only
          </label>
        </div>
      )}

      {/* default value */}
      {["text", "number", "phone", "cells", "date"].includes(field.type) && (
        <div>
          <label className="mb-1 block text-xs font-medium text-muted">Default value</label>
          <Input value={(field.default_value as string) ?? ""} className="h-9"
            type={field.type === "number" ? "number" : field.type === "date" ? "date" : "text"}
            onChange={(e) => onChange({ default_value: e.target.value })} />
        </div>
      )}
      {field.type === "checkbox" && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={field.default_value === true} onChange={(e) => onChange({ default_value: e.target.checked })} /> Checked by default
        </label>
      )}

      {/* options */}
      {meta.hasOptions && (
        <div>
          <label className="mb-1 block text-xs font-medium text-muted">Options</label>
          <div className="space-y-1.5">
            {(field.options ?? []).map((o, i) => (
              <div key={o.uuid} className="flex gap-1">
                <Input value={o.value} className="h-8"
                  onChange={(e) => { const opts = [...(field.options ?? [])]; opts[i] = { ...o, value: e.target.value }; onChange({ options: opts }); }} />
                <button className="text-slate-300 hover:text-danger"
                  onClick={() => onChange({ options: (field.options ?? []).filter((x) => x.uuid !== o.uuid) })}><Trash2 size={14} /></button>
              </div>
            ))}
            <button className="flex items-center gap-1 text-xs text-primary"
              onClick={() => onChange({ options: [...(field.options ?? []), { uuid: crypto.randomUUID(), value: `Option ${(field.options?.length ?? 0) + 1}` }] })}>
              <Plus size={12} /> Add option
            </button>
          </div>
        </div>
      )}

      {(field.type === "date" || field.type === "datenow") && (
        <div>
          <label className="mb-1 block text-xs font-medium text-muted">Date format</label>
          <select value={field.preferences?.format ?? "MM/DD/YYYY"} className={sel}
            onChange={(e) => onChange({ preferences: { ...field.preferences, format: e.target.value } })}>
            {["MM/DD/YYYY", "DD/MM/YYYY", "YYYY-MM-DD"].map((f) => <option key={f}>{f}</option>)}
          </select>
        </div>
      )}

      {/* validation */}
      {textLike && (
        <div className="space-y-2">
          <label className="block text-xs font-medium text-muted">Validation</label>
          <Input placeholder="Regex pattern (optional)" className="h-9" value={field.validation?.pattern ?? ""}
            onChange={(e) => onChange({ validation: { ...field.validation, pattern: e.target.value } })} />
          <Input placeholder="Error message (optional)" className="h-9" value={field.validation?.message ?? ""}
            onChange={(e) => onChange({ validation: { ...field.validation, message: e.target.value } })} />
        </div>
      )}
      {numberLike && (
        <div className="space-y-2">
          <label className="block text-xs font-medium text-muted">Min / Max</label>
          <div className="flex gap-2">
            <Input type="number" placeholder="Min" className="h-9" value={field.validation?.min ?? ""}
              onChange={(e) => onChange({ validation: { ...field.validation, min: e.target.value === "" ? undefined : Number(e.target.value) } })} />
            <Input type="number" placeholder="Max" className="h-9" value={field.validation?.max ?? ""}
              onChange={(e) => onChange({ validation: { ...field.validation, max: e.target.value === "" ? undefined : Number(e.target.value) } })} />
          </div>
        </div>
      )}

      {/* formula (number fields) */}
      {numberLike && (
        <div>
          <label className="mb-1 flex items-center gap-1 text-xs font-medium text-muted"><Sigma size={12} /> Formula (optional)</label>
          <FormulaEditor field={field} otherFields={otherFields} onChange={onChange} />
        </div>
      )}

      {/* font size */}
      {(textLike || numberLike || field.type === "date" || field.type === "datenow") && (
        <div>
          <label className="mb-1 block text-xs font-medium text-muted">Font size</label>
          <Input type="number" className="h-9" value={field.preferences?.font_size ?? 12}
            onChange={(e) => onChange({ preferences: { ...field.preferences, font_size: Number(e.target.value) } })} />
        </div>
      )}

      {/* conditions */}
      {meta.signer && (
        <div>
          <label className="mb-1 flex items-center gap-1 text-xs font-medium text-muted"><GitBranch size={12} /> Show only if…</label>
          <ConditionsEditor field={field} otherFields={otherFields} onChange={onChange} />
        </div>
      )}
    </div>
  );
}

function FormulaEditor({ field, otherFields, onChange }: { field: Field; otherFields: Field[]; onChange: (p: Partial<Field>) => void }) {
  return (
    <div>
      <textarea rows={2} className="w-full rounded-lg border border-border p-2 font-mono text-xs"
        placeholder="e.g. {{Amount}} * 0.05"
        value={field.preferences?.formula ?? ""}
        onChange={(e) => onChange({ preferences: { ...field.preferences, formula: e.target.value } })} />
      {otherFields.filter((f) => f.type === "number").length > 0 && (
        <div className="mt-1 flex flex-wrap gap-1">
          {otherFields.filter((f) => f.type === "number").map((f) => (
            <button key={f.uuid} className="rounded bg-accent px-1.5 py-0.5 text-[10px] text-primary"
              onClick={() => onChange({ preferences: { ...field.preferences, formula: `${field.preferences?.formula ?? ""}{{${f.uuid}}}` } })}>
              + {f.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function ConditionsEditor({ field, otherFields, onChange }: { field: Field; otherFields: Field[]; onChange: (p: Partial<Field>) => void }) {
  const conditions = field.conditions ?? [];
  const sel = "h-8 rounded-lg border border-border bg-white px-1 text-xs";

  function update(i: number, patch: Partial<FieldCondition>) {
    const next = conditions.map((c, j) => (j === i ? { ...c, ...patch } : c));
    onChange({ conditions: next });
  }
  function add() {
    const first = otherFields[0];
    onChange({ conditions: [...conditions, { field_uuid: first?.uuid ?? "", action: "not_empty", operation: conditions.length ? "and" : undefined }] });
  }
  function remove(i: number) { onChange({ conditions: conditions.filter((_, j) => j !== i) }); }

  if (otherFields.length === 0) return <p className="text-xs text-muted">Add another field for this party to set conditions.</p>;

  return (
    <div className="space-y-2">
      {conditions.map((c, i) => {
        const action = CONDITION_ACTIONS.find((a) => a.value === c.action);
        return (
          <div key={i} className="rounded-lg border border-border p-2">
            {i > 0 && (
              <select className={`${sel} mb-1`} value={c.operation ?? "and"} onChange={(e) => update(i, { operation: e.target.value as "and" | "or" })}>
                <option value="and">AND</option><option value="or">OR</option>
              </select>
            )}
            <div className="flex flex-wrap items-center gap-1">
              <select className={sel} value={c.field_uuid} onChange={(e) => update(i, { field_uuid: e.target.value })}>
                {otherFields.map((f) => <option key={f.uuid} value={f.uuid}>{f.name}</option>)}
              </select>
              <select className={sel} value={c.action} onChange={(e) => update(i, { action: e.target.value as FieldCondition["action"] })}>
                {CONDITION_ACTIONS.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
              </select>
              {action?.needsValue && (
                <input className={`${sel} w-20`} value={(c.value as string) ?? ""} placeholder="value"
                  onChange={(e) => update(i, { value: e.target.value })} />
              )}
              <button className="text-slate-300 hover:text-danger" onClick={() => remove(i)}><Trash2 size={13} /></button>
            </div>
          </div>
        );
      })}
      <button className="flex items-center gap-1 text-xs text-primary" onClick={add}><Plus size={12} /> Add condition</button>
    </div>
  );
}
