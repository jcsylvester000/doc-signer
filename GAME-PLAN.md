# Doc-Signer — Conversion Game Plan

**Source:** `2 - Code Intake/docuseal-master` (DocuSeal — Ruby on Rails 8 + Vue 3 document signing platform)
**Target:** Next.js (App Router) + React + TypeScript, Neon.tech PostgreSQL, GitHub → Netlify
**Mode:** Full conversion (rebuild from scratch, capture concepts not code)
**Date:** 2026-06-25

---

## 1. What the app does

DocuSeal is an open-source document filling and signing platform (a self-hosted DocuSign alternative). A user uploads a PDF, places fields on it with a drag-and-drop WYSIWYG builder, assigns those fields to one or more signers, and sends a signing request. Each signer opens a unique link, fills and signs the document on any device, and the system produces a cryptographically signed PDF plus an audit trail. It also exposes a REST API and webhooks for integrations.

The original is a monolithic Rails app: ~40 database tables, ~140 controllers, a Vue 3 template builder, a Vue 3 signing form, server-side PDF rendering (Pdfium), PDF signing (HexaPDF), image processing (libvips), and an ONNX model for auto-detecting fields.

---

## 2. Scope decisions (confirmed with you)

**Included — all core product features:**
- Email + password authentication (register, login, password reset, email confirmation)
- Template builder (PDF upload, field placement, all field types, multi-signer assignment)
- Submissions & submitters (send for signing, sequential/parallel order)
- Signing experience (draw/type/upload signature, fill fields, decline, delegate, complete)
- Signed PDF generation + audit trail + download
- Dashboard (templates list, submissions list, status tracking, search)
- Email notifications (invitations, completion, reminders, copies)
- REST API + API tokens
- Webhooks
- Settings (account, profile, SMTP, branding, storage)
- Conditional fields & formulas
- CSV/XLSX submission export

**Excluded (per your instruction):**
- ❌ SSO / SAML — removed entirely
- ❌ SMS communication & SMS-based 2FA — removed entirely
- ⚠️ TOTP/authenticator 2FA — recommend keeping as optional (it is not SMS); flag for your decision
- ⚠️ ONNX auto field-detection — recommend deferring to a later phase (see §6); the builder works fully without it

---

## 3. Target architecture

A single Next.js App-Router project, deployable to Netlify, talking to Neon Postgres.

```
Doc-Signer/
├─ app/                         # Next.js App Router
│  ├─ (auth)/                   # login, register, forgot-password
│  ├─ (dashboard)/              # templates, submissions, settings (authenticated)
│  ├─ s/[slug]/                 # public signing form (no auth)
│  ├─ d/[slug]/                 # public document/download
│  └─ api/                      # route handlers (REST API + internal endpoints)
├─ components/                  # shared React components
│  ├─ template-builder/         # rebuilt from Vue builder
│  └─ signing-form/             # rebuilt from Vue signing form
├─ lib/                         # server logic (PDF, email, webhooks, auth, db)
│  ├─ db/                       # Drizzle schema + queries
│  ├─ pdf/                      # rendering, filling, signing
│  ├─ auth/                     # session, password hashing
│  ├─ storage/                  # file storage abstraction
│  └─ jobs/                     # background work
├─ drizzle/                     # migrations
├─ public/
├─ netlify.toml
├─ .env.example
└─ README.md
```

**Stack choices:**

| Concern | Original (Rails) | Doc-Signer (Next.js) |
|---|---|---|
| Framework | Rails 8 | Next.js 15 App Router + React 19 + TS |
| ORM / DB | ActiveRecord / Postgres | Drizzle ORM / Neon Postgres |
| Auth | Devise (sessions + cookies) | Lucia-style session auth or Auth.js Credentials provider; bcrypt/argon2 password hashing; HTTP-only cookies |
| Styling | Tailwind 3 + DaisyUI | Tailwind + shadcn/ui (modern, matches UI/UX phase) |
| PDF preview | Server renders page → JPG (Pdfium) | Client renders with `pdf.js` (`react-pdf`); no native binary needed |
| PDF fill/flatten | HexaPDF | `pdf-lib` (pure JS, serverless-safe) |
| PDF digital signature | HexaPDF + OpenSSL certs | `@signpdf/signpdf` + `node-forge` (PKCS#7/CMS, SHA-256) |
| Image processing | ruby-vips | `sharp` (libvips for Node) |
| Background jobs | Sidekiq + Redis | Netlify Background Functions + Scheduled Functions (cron); optionally Upstash QStash |
| Email | ActionMailer + SMTP | Nodemailer (SMTP) or Resend |
| File storage | ActiveStorage (disk/S3/GCS/Azure) | S3-compatible (AWS S3 / Cloudflare R2) via signed URLs — local disk won't persist on Netlify |
| Search | Postgres tsvector | Postgres tsvector (Neon supports natively — keep as-is) |

---

## 4. Data model (Neon Postgres via Drizzle)

The original schema maps cleanly to Postgres. Core entities and relationships to recreate:

- **accounts** — tenant/org (name, locale, timezone). Every record scopes to an account.
- **users** — belongs to account; email, encrypted_password, first/last name, role, confirmation + reset tokens, optional `otp_secret` (TOTP). Drop SSO/SMS columns.
- **access_tokens** — API tokens (store SHA-256 hash, show raw once).
- **templates** — belongs to account + author + folder; JSON columns: `schema` (page/document layout), `fields` (field definitions), `submitters` (party list), `preferences`, `variables_schema`; `slug`, `shared_link`, `archived_at`.
- **template_folders**, **template_versions**, **template_sharings**, **template_accesses** — organization, versioning, sharing.
- **submissions** — belongs to account + template; snapshots `template_fields`/`template_schema`/`template_submitters` at send time; `slug`, `source`, `submitters_order`, `expire_at`, `archived_at`.
- **submitters** — belongs to submission; email, name, phone(optional), `slug`, `uuid`, `values` (JSON filled data), `metadata` (ip/ua/timezone), timestamps for sent/opened/completed/declined.
- **submitter_versions** — history for delegate/email changes.
- **completed_documents**, **completed_submitters** — finished PDF references.
- **submission_events** — audit log (viewed, started, completed, declined, email_verified, etc.).
- **email_events**, **email_messages** — delivery + open/click/bounce tracking.
- **webhook_urls**, **webhook_events**, **webhook_attempts** — webhook config + delivery log.
- **account_configs**, **user_configs**, **encrypted_configs** — key/value settings.
- **document_metadata**, **attachments/blobs** — file metadata (point to S3 keys instead of ActiveStorage).
- **search_entries** — tsvector full-text index.

**Key insight:** Templates and submissions store their structure as JSON blobs (`fields`, `schema`, `submitters`, `values`). This is the heart of the app and carries over directly — we keep the same JSON shapes so the builder and signer logic port faithfully. Concrete field shape (rebuilt as TS types):

```ts
type Area = { page:number; attachment_uuid:string; x:number; y:number; w:number; h:number; option_uuid?:string; cell_w?:number };
type Field = {
  uuid:string; type:FieldType; name:string; submitter_uuid:string;
  required?:boolean; readonly?:boolean; default_value?:string|boolean|number|string[];
  options?:{uuid:string; value:string}[]; areas:Area[];
  validation?:{pattern?:string; min?:number; max?:number; message?:string};
  preferences?:{color?:string; font?:string; font_size?:number; format?:string; formula?:string; price?:number; currency?:string};
  conditions?:{field_uuid:string; action:string; value?:string|number; operation?:'and'|'or'}[];
};
```

Coordinates are **normalized 0–1** (percent of page), so they survive any zoom/resolution — keep this convention.

**Field types to support (parity target):** text, signature, initials, date, datenow (date signed), number, image, file, select, checkbox, multiple, radio, cells, stamp, payment, phone, heading, strikethrough. (verification/kba are Pro identity features — defer.)

---

## 5. Feature build phases

Work proceeds in dependency order. Each phase ends with a working, testable slice.

**Phase 0 — Project scaffold**
Next.js + TS + Tailwind, Drizzle + Neon connection, env config, Netlify config, base layout. Deliver an app that builds and deploys empty.

**Phase 1 — Auth & accounts**
Register, login, logout, password reset, email confirmation. Session cookies, password hashing, account creation on signup, route protection middleware. (Plain email/password only.)

**Phase 2 — Data layer & dashboard shell**
Full Drizzle schema + migrations. Authenticated dashboard with templates list, submissions list, folders, search. Empty states.

**Phase 3 — Template builder** *(highest complexity)*
PDF upload → store to S3 → render pages client-side with pdf.js. Drag/drop + draw + resize fields on pages (normalized coords). All field types with their settings panels. Multi-submitter assignment (color-coded). Save template JSON. Conditional fields + formula editor.

**Phase 4 — Submissions & sending**
Create submission from template, add submitters, choose order, send invitation emails. Submission detail page with per-submitter status.

**Phase 5 — Signing experience** *(highest complexity)*
Public `/s/[slug]` form. Render document + field overlays. Step-by-step field filling per field type. Signature pad (draw/type/upload). Required-field enforcement, conditional logic, formulas. Decline + delegate. Completion screen.

**Phase 6 — PDF generation & signing**
On completion, merge values into the PDF with `pdf-lib` (text, checkmarks, signature images, dates, stamps), flatten, then apply a digital signature (`@signpdf` + `node-forge`, self-signed cert chain, SHA-256, PKCS#7). Generate audit-trail PDF. Store results to S3, expose signed download URLs.

**Phase 7 — Notifications, webhooks, API**
Email notifications (invitation, completion, reminders, copy). Webhook delivery with HMAC-SHA256 signatures + retry log. REST API surface (`/api/templates`, `/api/submissions`, `/api/submitters`, `/api/attachments`, `/api/tools`) with token auth + cursor pagination.

**Phase 8 — Settings, export, polish**
Account/profile/SMTP/branding settings, API token management, CSV/XLSX export, optional TOTP 2FA. UI/UX modernization pass.

**Phase 9 — Hardening & deploy**
Security audit (secrets, authz, file-access tokens), user-journey testing end to end, Netlify + Neon deployment, README with env vars and deploy steps.

---

## 6. Hard parts & how we handle them on serverless

These are the items that don't port 1:1 from Rails to Next.js/Netlify. Flagging them now so there are no surprises.

1. **PDF digital signing (highest risk).** HexaPDF has no direct JS equivalent. Plan: `pdf-lib` for content + `@signpdf/signpdf` with `node-forge` for the PKCS#7/CMS signature and a self-signed CA chain. Runs in a Netlify Background Function (longer timeout) rather than a normal request. Fallback if needed: a small separate signing microservice (containerized) called over HTTP.

2. **PDF page rendering.** Original renders pages to images server-side with Pdfium (native). We move rendering to the **client** with pdf.js/react-pdf — no native binary, better UX, less server cost.

3. **Background jobs.** No Sidekiq/Redis. Use Netlify Background Functions (async, up to 15 min) for PDF generation/email/webhooks, and Scheduled Functions (cron) for expiration sweeps and reminders. Optional Upstash QStash if we want a real queue.

4. **File storage.** Netlify has no persistent disk. All uploads/results go to **S3-compatible storage** (AWS S3 or Cloudflare R2) with short-lived signed URLs. Metadata rows in Postgres.

5. **Image processing.** ruby-vips → `sharp` (same libvips engine). Works in Netlify Functions.

6. **ONNX field auto-detection.** Heavy native ML inference; poor fit for serverless. **Defer** — the builder is fully usable manually. Revisit later via an external vision API or async microservice if you want it.

7. **Connection pooling.** Neon + serverless = use the **pooled** Neon connection string (`@neondatabase/serverless` driver) to avoid exhausting connections.

---

## 7. Workflow (agency specialists)

This conversion will move through the agency's specialist order:

1. ✅ **Conversion Specialist** — source decoded (this document).
2. **Senior Engineer & Developer** — builds each phase in Next.js from this brief, using current framework docs.
3. **Database Engineer** — finalizes Drizzle schema + migrations for Neon.
4. **UI/UX Specialist** — modern interface (shadcn/Tailwind) across builder, signer, dashboard.
5. **QnA Specialist** — verifies correctness and that data displays/saves properly.
6. **User Journey Specialist** — tests the running flows end to end.
7. **Security & Code Auditor** — secrets, authz, file-access, signature integrity.
8. **Deployment & Integration Specialist** — Netlify build config + Neon connection + README.

Output lands in this folder (`4 - Final Application/Doc-Signer`), with a dated build subfolder and README per agency convention.

---

## 8. Decisions locked (2026-06-25)

1. **v1 depth — Lean first.** Build auth + template builder + signing + PDF generation end-to-end before layering on conditional fields, formulas, payments, API, webhooks, and export.
2. **File storage — In-memory now, base64-in-Postgres later.** During early development, hold uploaded PDFs and signature images in browser/app state. For persistence, store files as **base64 text columns in Neon Postgres** rather than S3/R2. Storage is abstracted behind an interface so we can swap to S3/R2 later if base64 sizes become a problem (PDFs inflate ~33% as base64; fine for typical documents, watch the Postgres row/TOAST limits for very large files).
3. **2FA — Removed entirely.** Plain email + password only. No TOTP, no SMS, no second factor.
4. **Email — No external provider for v1.** Build a simple in-app version instead: generate signing links the sender can copy and share manually, plus an in-app notifications/activity view for status (sent, viewed, completed, declined). Real SMTP/Resend email can be added later behind the same notification interface.
5. **Multi-tenancy —** keep a lightweight account layer (one account per user for v1) so the schema stays compatible if teams are added later.

### What this means for the phases
- **Phase 1 (Auth):** plain email/password, no 2FA paths.
- **Phase 3 (Builder):** uploads held in app state; persisted as base64 in Postgres via the storage interface.
- **Phase 4 (Sending):** no email send — produce a shareable signing link + in-app status instead of "send invitation email."
- **Phase 6 (PDF):** signed PDF + audit trail stored as base64 in Postgres; download via app route.
- **Phase 7 (Notifications/webhooks/API):** deferred out of lean v1; in-app notifications cover the v1 need.

**Next step:** Senior Engineer begins **Phase 0 — project scaffold** on your go.
