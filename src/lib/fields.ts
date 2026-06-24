import type { FieldType } from "./types";

export interface FieldMeta {
  type: FieldType;
  label: string;
  color: string;          // overlay/border color
  // default size in normalized units (fraction of page)
  defaultW: number;
  defaultH: number;
  hasOptions?: boolean;
  signer?: boolean;       // assigned to a submitter (false => readonly content like heading)
}

export const FIELD_TYPES: FieldMeta[] = [
  { type: "text",          label: "Text",         color: "#2563eb", defaultW: 0.20, defaultH: 0.028, signer: true },
  { type: "signature",     label: "Signature",    color: "#7c3aed", defaultW: 0.22, defaultH: 0.07,  signer: true },
  { type: "initials",      label: "Initials",     color: "#9333ea", defaultW: 0.10, defaultH: 0.05,  signer: true },
  { type: "date",          label: "Date",         color: "#0891b2", defaultW: 0.16, defaultH: 0.028, signer: true },
  { type: "datenow",       label: "Date Signed",  color: "#0d9488", defaultW: 0.16, defaultH: 0.028, signer: true },
  { type: "number",        label: "Number",       color: "#ca8a04", defaultW: 0.16, defaultH: 0.028, signer: true },
  { type: "checkbox",      label: "Checkbox",     color: "#16a34a", defaultW: 0.03, defaultH: 0.03,  signer: true },
  { type: "radio",         label: "Radio",        color: "#dc2626", defaultW: 0.03, defaultH: 0.03,  signer: true, hasOptions: true },
  { type: "select",        label: "Select",       color: "#0ea5e9", defaultW: 0.20, defaultH: 0.028, signer: true, hasOptions: true },
  { type: "multiple",      label: "Multiple",     color: "#db2777", defaultW: 0.03, defaultH: 0.03,  signer: true, hasOptions: true },
  { type: "image",         label: "Image",        color: "#65a30d", defaultW: 0.20, defaultH: 0.12,  signer: true },
  { type: "file",          label: "File",         color: "#475569", defaultW: 0.20, defaultH: 0.04,  signer: true },
  { type: "cells",         label: "Cells",        color: "#4f46e5", defaultW: 0.30, defaultH: 0.04,  signer: true },
  { type: "stamp",         label: "Stamp",        color: "#b45309", defaultW: 0.20, defaultH: 0.10,  signer: true },
  { type: "phone",         label: "Phone",        color: "#0284c7", defaultW: 0.20, defaultH: 0.028, signer: true },
  { type: "heading",       label: "Heading",      color: "#334155", defaultW: 0.40, defaultH: 0.03,  signer: false },
];

export const FIELD_META: Record<FieldType, FieldMeta> = Object.fromEntries(
  FIELD_TYPES.map((f) => [f.type, f])
) as Record<FieldType, FieldMeta>;

// Color palette for submitters (parties)
export const SUBMITTER_COLORS = [
  "#4338ca", "#0891b2", "#16a34a", "#ca8a04", "#db2777", "#7c3aed",
  "#dc2626", "#0d9488", "#9333ea", "#ea580c",
];

export function submitterColor(index: number): string {
  return SUBMITTER_COLORS[index % SUBMITTER_COLORS.length];
}
