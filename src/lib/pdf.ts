import "server-only";
import { PDFDocument, StandardFonts, rgb, PDFFont, PDFPage } from "pdf-lib";
import { store } from "./store";
import { normalizeValues } from "./logic";
import type { Submission, Field, Area, Submitter } from "./types";

function hexToRgb(hex?: string) {
  if (!hex) return rgb(0, 0, 0);
  const m = hex.replace("#", "");
  const n = parseInt(m.length === 3 ? m.split("").map((c) => c + c).join("") : m, 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}
async function fileToBytes(fileId: string): Promise<Uint8Array | null> {
  const f = await store.findFile(fileId);
  if (!f) return null;
  return Uint8Array.from(Buffer.from(f.data_base64, "base64"));
}

export async function generateSubmissionPdf(submission: Submission): Promise<string> {
  const submitters = await store.submittersFor(submission.id);
  let valuesByField: Record<string, unknown> = {};
  for (const s of submitters) Object.assign(valuesByField, s.values);
  valuesByField = normalizeValues(submission.template_fields, valuesByField);

  const out = await PDFDocument.create();
  const helv = await out.embedFont(StandardFonts.Helvetica);
  const helvBold = await out.embedFont(StandardFonts.HelveticaBold);

  for (const doc of submission.template_schema) {
    const bytes = await fileToBytes(doc.file_id);
    if (!bytes) continue;
    let src: PDFDocument;
    try { src = await PDFDocument.load(bytes, { ignoreEncryption: true }); } catch { continue; }
    const pages = await out.copyPages(src, src.getPageIndices());
    for (let pageIndex = 0; pageIndex < pages.length; pageIndex++) {
      const page = pages[pageIndex];
      out.addPage(page);
      const { width: pw, height: ph } = page.getSize();
      for (const field of submission.template_fields) {
        for (const area of field.areas) {
          if (area.attachment_uuid !== doc.attachment_uuid || area.page !== pageIndex) continue;
          await drawField(out, page, helv, field, area, valuesByField[field.uuid], pw, ph);
        }
      }
    }
  }

  // Append an audit-trail page
  const auditEvents = await store.eventsFor(submission.id);
  drawAuditTrail(out, helv, helvBold, submission, submitters, auditEvents);

  const saved = await out.save();
  return Buffer.from(saved).toString("base64");
}

async function drawField(
  out: PDFDocument, page: PDFPage, font: PDFFont,
  field: Field, area: Area, value: unknown, pw: number, ph: number,
) {
  const x = area.x * pw, w = area.w * pw, h = area.h * ph;
  const y = ph - area.y * ph - h;
  const color = hexToRgb(field.preferences?.color);
  const drawText = (text: string) => {
    if (!text) return;
    const size = Math.min(field.preferences?.font_size ?? 12, h * 0.8 || 12);
    page.drawText(text, { x: x + 2, y: y + Math.max(2, (h - size) / 2), size, font, color });
  };
  switch (field.type) {
    case "signature": case "initials": case "image": case "stamp": {
      if (typeof value === "string" && value) {
        const bytes = await fileToBytes(value);
        if (bytes) {
          try {
            const isPng = (await store.findFile(value))?.content_type.includes("png");
            const img = isPng ? await out.embedPng(bytes) : await out.embedJpg(bytes);
            const scale = Math.min(w / img.width, h / img.height);
            const dw = img.width * scale, dh = img.height * scale;
            page.drawImage(img, { x: x + (w - dw) / 2, y: y + (h - dh) / 2, width: dw, height: dh });
          } catch { drawText("[signed]"); }
        }
      }
      break;
    }
    case "checkbox": {
      if (value === true || value === "true") page.drawText("X", { x: x + w * 0.15, y: y + h * 0.1, size: h * 0.8, font, color });
      break;
    }
    case "multiple": {
      const arr = Array.isArray(value) ? value : value ? [String(value)] : [];
      drawText(arr.join(", "));
      break;
    }
    case "cells": {
      const text = String(value ?? "");
      if (text) {
        const n = Math.max(text.length, 1), cw = w / n, size = Math.min(h * 0.7, cw * 1.2);
        for (let i = 0; i < text.length; i++) page.drawText(text[i], { x: x + i * cw + cw * 0.3, y: y + (h - size) / 2, size, font, color });
      }
      break;
    }
    case "datenow": { drawText(new Date().toLocaleDateString()); break; }
    default: { if (value != null && value !== "") drawText(String(value)); }
  }
}

// ---------------- Audit trail ----------------
function statusOf(s: Submitter): string {
  if (s.completed_at) return "Completed";
  if (s.declined_at) return "Declined";
  if (s.opened_at) return "Opened";
  return "Sent";
}
function fmt(iso?: string | null): string {
  return iso ? new Date(iso).toUTCString() : "—";
}

function drawAuditTrail(out: PDFDocument, font: PDFFont, bold: PDFFont, submission: Submission, submitters: Submitter[], allEvents: import("./types").SubmissionEvent[]) {
  const events = allEvents.slice().sort((a, b) => a.created_at.localeCompare(b.created_at));
  const W = 612, H = 792, M = 54;
  const ink = rgb(0.06, 0.09, 0.16), muted = rgb(0.42, 0.45, 0.5), line = rgb(0.85, 0.87, 0.9);
  let page = out.addPage([W, H]);
  let y = H - M;

  const ensure = (need: number) => { if (y - need < M) { page = out.addPage([W, H]); y = H - M; } };
  const text = (s: string, x: number, size: number, f: PDFFont = font, color = ink) => { page.drawText(s, { x, y, size, font: f, color }); };
  const row = (label: string, value: string) => {
    ensure(16);
    page.drawText(label, { x: M, y, size: 9, font: bold, color: muted });
    page.drawText(value, { x: M + 110, y, size: 9, font, color: ink });
    y -= 15;
  };
  const hr = () => { ensure(12); page.drawLine({ start: { x: M, y: y + 4 }, end: { x: W - M, y: y + 4 }, thickness: 0.5, color: line }); y -= 12; };
  const heading = (s: string) => { ensure(24); page.drawText(s, { x: M, y, size: 12, font: bold, color: ink }); y -= 18; };

  // Title
  text("Audit Trail", M, 22, bold);
  y -= 28;
  text("Certificate of completion for the document below.", M, 10, font, muted);
  y -= 22;
  hr();

  // Document summary
  heading("Document");
  row("Title", submission.name || "Document");
  row("Reference", submission.slug);
  row("Created", fmt(submission.created_at));
  row("Generated", new Date().toUTCString());
  y -= 6; hr();

  // Signers
  heading("Signers");
  submitters.forEach((s, i) => {
    ensure(54);
    page.drawText(`${i + 1}. ${s.name || s.email || "Signer " + (i + 1)}`, { x: M, y, size: 10, font: bold, color: ink });
    page.drawText(statusOf(s), { x: W - M - 70, y, size: 9, font: bold, color: s.completed_at ? rgb(0.09, 0.6, 0.32) : s.declined_at ? rgb(0.86, 0.15, 0.15) : muted });
    y -= 14;
    const meta: string[] = [];
    if (s.email) meta.push(`Email: ${s.email}`);
    if (s.completed_at) meta.push(`Completed: ${fmt(s.completed_at)}`);
    if (s.declined_at) meta.push(`Declined: ${fmt(s.declined_at)}`);
    if (s.metadata?.ip) meta.push(`IP: ${s.metadata.ip}`);
    if (s.metadata?.timezone) meta.push(`Timezone: ${s.metadata.timezone}`);
    const ua = s.metadata?.ua ? `Device: ${s.metadata.ua.slice(0, 70)}` : "";
    for (const m of [...meta, ua].filter(Boolean)) {
      ensure(12);
      page.drawText(m, { x: M + 12, y, size: 8.5, font, color: muted });
      y -= 12;
    }
    y -= 6;
  });
  hr();

  // Event log
  heading("Event log");
  if (events.length === 0) { text("No events recorded.", M, 9, font, muted); y -= 14; }
  for (const e of events) {
    ensure(13);
    const who = e.submitter_id ? submitters.find((s) => s.id === e.submitter_id)?.name || submitters.find((s) => s.id === e.submitter_id)?.email || "" : "";
    page.drawText(new Date(e.created_at).toUTCString(), { x: M, y, size: 8, font, color: muted });
    page.drawText(`${eventLabel(e.event_type)}${who ? " — " + who : ""}`, { x: M + 165, y, size: 8.5, font, color: ink });
    y -= 13;
  }

  // footer
  page.drawText("Generated by Doc-Signer", { x: M, y: 28, size: 8, font, color: muted });
}

function eventLabel(t: string): string {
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
