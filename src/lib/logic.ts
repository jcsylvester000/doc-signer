// Pure logic shared by the signing UI (client), the signing action, and PDF generation (server).
// No "server-only" import so it is safe in the browser.
import type { Field } from "./types";

export function isEmpty(v: unknown): boolean {
  return v == null || v === "" || v === false || (Array.isArray(v) && v.length === 0);
}

/** Evaluate a field's conditions (AND/OR chain) against current values. */
export function isFieldVisible(field: Field, values: Record<string, unknown>): boolean {
  if (!field.conditions || field.conditions.length === 0) return true;
  let result: boolean | null = null;
  for (const c of field.conditions) {
    const v = values[c.field_uuid];
    let cond = false;
    switch (c.action) {
      case "empty": cond = isEmpty(v); break;
      case "not_empty": cond = !isEmpty(v); break;
      case "checked": cond = v === true || v === "true"; break;
      case "unchecked": cond = !(v === true || v === "true"); break;
      case "equal": cond = String(v ?? "") === String(c.value ?? ""); break;
      case "not_equal": cond = String(v ?? "") !== String(c.value ?? ""); break;
      case "contains": cond = String(v ?? "").includes(String(c.value ?? "")); break;
      case "does_not_contain": cond = !String(v ?? "").includes(String(c.value ?? "")); break;
      case "greater_than": cond = Number(v) > Number(c.value); break;
      case "less_than": cond = Number(v) < Number(c.value); break;
    }
    if (result === null) result = cond;
    else if (c.operation === "or") result = result || cond;
    else result = result && cond;
  }
  return result ?? true;
}

/** Visible fields given current values (respects conditions). */
export function visibleFields(fields: Field[], values: Record<string, unknown>): Field[] {
  return fields.filter((f) => isFieldVisible(f, values));
}

// ---------------- Formula evaluation ----------------
// Formulas are stored in field.preferences.formula using {{field_uuid}} tokens,
// e.g. "{{<uuid>}} * 0.05". Supported: + - * / ^, parentheses, round(x[,n]), abs(x).

type Tok = { t: "num" | "op" | "lp" | "rp" | "fn" | "comma"; v: string };

function tokenize(expr: string): Tok[] {
  const toks: Tok[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (ch === " ") { i++; continue; }
    if (ch >= "0" && ch <= "9" || ch === ".") {
      let n = ""; while (i < expr.length && (/[0-9.]/.test(expr[i]))) n += expr[i++];
      toks.push({ t: "num", v: n }); continue;
    }
    if (/[a-zA-Z]/.test(ch)) {
      let f = ""; while (i < expr.length && /[a-zA-Z]/.test(expr[i])) f += expr[i++];
      toks.push({ t: "fn", v: f.toLowerCase() }); continue;
    }
    if ("+-*/^".includes(ch)) { toks.push({ t: "op", v: ch }); i++; continue; }
    if (ch === "(") { toks.push({ t: "lp", v: ch }); i++; continue; }
    if (ch === ")") { toks.push({ t: "rp", v: ch }); i++; continue; }
    if (ch === ",") { toks.push({ t: "comma", v: ch }); i++; continue; }
    i++; // skip unknown
  }
  return toks;
}

// Recursive-descent parser → number
function parseExpr(toks: Tok[]): number {
  let pos = 0;
  const peek = () => toks[pos];
  const next = () => toks[pos++];

  function parsePrimary(): number {
    const tk = peek();
    if (!tk) return 0;
    if (tk.t === "num") { next(); return parseFloat(tk.v); }
    if (tk.t === "lp") { next(); const v = parseAdd(); if (peek()?.t === "rp") next(); return v; }
    if (tk.t === "fn") {
      next();
      const args: number[] = [];
      if (peek()?.t === "lp") {
        next();
        if (peek()?.t !== "rp") {
          args.push(parseAdd());
          while (peek()?.t === "comma") { next(); args.push(parseAdd()); }
        }
        if (peek()?.t === "rp") next();
      }
      if (tk.v === "round") return args[1] != null ? Number(args[0].toFixed(args[1])) : Math.round(args[0]);
      if (tk.v === "abs") return Math.abs(args[0] ?? 0);
      if (tk.v === "min") return Math.min(...args);
      if (tk.v === "max") return Math.max(...args);
      return args[0] ?? 0;
    }
    if (tk.t === "op" && tk.v === "-") { next(); return -parsePrimary(); }
    next(); return 0;
  }
  function parsePow(): number {
    let base = parsePrimary();
    while (peek()?.t === "op" && peek()?.v === "^") { next(); base = Math.pow(base, parsePrimary()); }
    return base;
  }
  function parseMul(): number {
    let v = parsePow();
    while (peek()?.t === "op" && (peek()?.v === "*" || peek()?.v === "/")) {
      const op = next().v; const r = parsePow();
      v = op === "*" ? v * r : (r === 0 ? 0 : v / r);
    }
    return v;
  }
  function parseAdd(): number {
    let v = parseMul();
    while (peek()?.t === "op" && (peek()?.v === "+" || peek()?.v === "-")) {
      const op = next().v; const r = parseMul();
      v = op === "+" ? v + r : v - r;
    }
    return v;
  }
  return parseAdd();
}

/** Compute a formula field's value from other field values. Returns a number or "" on failure. */
export function formulaValue(field: Field, values: Record<string, unknown>): number | "" {
  const formula = field.preferences?.formula;
  if (!formula) return "";
  const resolved = formula.replace(/\{\{([^}]+)\}\}/g, (_m, uuid) => {
    const v = values[String(uuid).trim()];
    const n = typeof v === "number" ? v : parseFloat(String(v ?? ""));
    return Number.isFinite(n) ? String(n) : "0";
  });
  try {
    const out = parseExpr(tokenize(resolved));
    return Number.isFinite(out) ? out : "";
  } catch {
    return "";
  }
}

export function hasFormula(field: Field): boolean {
  return !!field.preferences?.formula?.trim();
}

/** Strip values for fields hidden by conditions; fill computed formula values. */
export function normalizeValues(fields: Field[], values: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...values };
  for (const f of fields) {
    if (!isFieldVisible(f, out)) { delete out[f.uuid]; continue; }
    if (hasFormula(f)) out[f.uuid] = formulaValue(f, out);
  }
  return out;
}
