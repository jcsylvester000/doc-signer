# Doc-Signer

Open-source **document filling & signing** app — a Next.js / React / TypeScript conversion of DocuSeal.
Upload a PDF, place fields with a drag-and-drop builder, send it for signature via a shareable link,
and get back a flattened, signed PDF.

> **v1 status (lean build):** Auth → Template Builder → Send → Sign → PDF generation work end-to-end.
> Data is stored **in memory** (persisted to `./.data/db.json` in dev). Neon Postgres + base64 file
> persistence, real email, webhooks, and the REST API are planned follow-ups (see `GAME-PLAN.md`).

## Tech stack
- **Next.js 16** (App Router) + **React 19** + **TypeScript**
- **Tailwind CSS v4**
- **pdf.js** (`pdfjs-dist`) — client-side PDF rendering
- **pdf-lib** — server-side PDF fill & flatten
- **signature_pad** — draw/type signatures
- **bcryptjs** — password hashing; HTTP-only cookie sessions
- In-memory data store (swap-in ready for **Drizzle + Neon Postgres**)

## Run locally
```bash
npm install
npm run dev
# open http://localhost:3000
```
No environment variables are required for v1.

### Demo login (pre-seeded)
```
email:    demo@docsigner.local
password: password
```
Or click **Create one** to register a new account.

## How to use
1. **New document** → upload a PDF.
2. In the **builder**, pick a field type on the left, then click on the page to place it. Drag to move, use the corner handle to resize. Add parties (signers) and assign fields to them on the right.
3. Click **Send for signing** → add recipients → **Create & get links**.
4. On the **submission** page, copy each signer's link and share it (or open it yourself to test).
5. The signer fills fields and signs, then clicks **Complete**.
6. When all signers finish, a **signed PDF** is generated — download it from the submission page.

## Features in v1
- Email/password register, login, logout (no SSO/SAML, no SMS, no 2FA — by design)
- PDF upload + multi-page rendering
- WYSIWYG field builder with normalized (resolution-independent) coordinates
- 16 field types: text, signature, initials, date, date-signed, number, checkbox, radio, select, multiple, image, file, cells, stamp, phone, heading
- Multiple signing parties with color coding and enforced signing order
- Shareable signing links + in-app status/activity (in place of email sending for v1)
- Draw or type signatures
- Required-field enforcement, conditional-field evaluation, decline flow
- Flattened signed PDF generation (text, marks, signature images) + download

## Project structure
```
src/
  app/
    (auth)/            login, register
    (dashboard)/       dashboard, templates, submissions  (auth-guarded)
    s/[slug]/          public signing page
    api/               file upload/serve, attachments, signed-PDF download
  components/
    builder/           template builder (field placement, send modal)
    signing/           signing form + signature pad
    submission/        submission detail view
    pdf/               pdf.js page renderer
    ui/                shared UI primitives
  lib/
    store.ts           in-memory data store (-> Neon later)
    auth.ts            sessions + password hashing
    pdf.ts             signed-PDF generation (pdf-lib)
    fields.ts          field-type metadata
    actions/           server actions (auth, templates, submissions, signing)
    types.ts           domain model
```

## Data persistence (Neon Postgres)

Doc-Signer runs in two modes, decided at runtime by the `DATABASE_URL` env var:

- **No `DATABASE_URL`** → in-memory store, persisted to `./.data/db.json` (great for local dev; per-process only).
- **`DATABASE_URL` set** → **Neon Postgres** via Drizzle ORM. Uploaded files are stored as base64 in the `files` table.

Only `src/lib/store.ts` chooses the backend; both implement the same async interface (`src/lib/db/repo.ts`).

### Connect your Neon database (quick start)
`.env` already contains your `DATABASE_URL`. From the project folder:
```bash
npm install
npm run db:setup     # creates all tables on Neon (idempotent)
npm run db:verify    # 3-pass persistence check: write → reopen → update/cleanup
npm run dev          # app now reads/writes Neon (demo user auto-seeds)
```
`npm run db:verify` writes a labeled object graph, reopens fresh connections to confirm the
rows persisted, applies an update, and cleans up — printing a pass/fail line per check.

### Switch to Neon (details)
1. Create a project at https://neon.tech and copy the **pooled** connection string (host contains `-pooler`).
2. Put it in `.env`:
   ```
   DATABASE_URL=postgresql://USER:PASSWORD@ep-xxxx-pooler.REGION.aws.neon.tech/dbname?sslmode=require
   ```
3. Create the tables:
   ```bash
   npm run db:migrate     # applies drizzle/0000_*.sql
   # or, for a quick push without migration files:
   npm run db:push
   ```
4. Start the app — a demo user (`demo@docsigner.local` / `password`) is seeded automatically on first run.

DB scripts: `npm run db:generate` (create SQL from schema changes), `npm run db:migrate` (apply), `npm run db:push` (sync schema directly).

## Deploying to Netlify
1. Push this folder to **GitHub**.
2. In **Netlify**, "Add new site" → import the repo. `netlify.toml` (included) sets the build command and the Next.js runtime; Node 22.
3. Add environment variables in Netlify → Site settings → Environment:
   - `DATABASE_URL` — your Neon **pooled** connection string.
   - `NEXT_PUBLIC_APP_URL` — your site URL (optional; used for signing links).
4. Deploy. Run `npm run db:migrate` once against the Neon database (locally with the prod `DATABASE_URL`, or via a one-off job).

> Neon's pooled endpoint + the `@neondatabase/serverless` HTTP driver are used so each serverless function gets fast, connection-pooled access.

See `GAME-PLAN.md` for the overall architecture.
