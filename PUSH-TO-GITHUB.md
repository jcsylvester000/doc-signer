# Push Doc-Signer to GitHub → deploy on Netlify

> These commands run on **your machine** (the assistant's sandbox has no network/git access to GitHub).

## 0. Remove the partial `.git` folder
The assistant tried to initialize git here, but this synced folder blocks the file operations git needs, so a broken `.git` was left behind. Delete it first.

**Windows PowerShell** (in the `Doc-Signer` folder):
```powershell
Remove-Item -Recurse -Force .git
```
(or in CMD: `rmdir /s /q .git`)

## 1. Push to GitHub
```bash
git init
git add .
git commit -m "Doc-Signer: Next.js conversion of DocuSeal"
git branch -M main
git remote add origin https://github.com/jcsylvester000/doc-signer.git
git push -u origin main
```

### ⚠️ Do NOT commit your `.env`
`.env` holds your Neon password and is already in `.gitignore`, so `git add .` will skip it.
Quick sanity check before pushing — this should print nothing:
```bash
git status --porcelain | findstr ".env"
```
Set the database URL in **Netlify** instead (next section), never in the repo.

## 2. Connect Netlify (via GitHub)
1. Netlify → **Add new site** → **Import an existing project** → **GitHub** → pick `doc-signer`.
2. Build settings are auto-detected from `netlify.toml` (build `npm run build`, Next.js runtime, Node 22). Just confirm.
3. **Site settings → Environment variables**, add:
   - `DATABASE_URL` = your Neon **pooled** connection string (the one in your local `.env`).
   - `NEXT_PUBLIC_APP_URL` = your Netlify site URL, e.g. `https://doc-signer.netlify.app` (used for signing links).
4. **Deploy site.**

## 3. Create the database tables on Neon (one time)
Run locally with your `.env` present (so it has `DATABASE_URL`):
```bash
npm install
npm run db:setup     # creates all tables on Neon
npm run db:verify    # optional: 3-pass persistence check
```
After this, your deployed site reads/writes Neon. A demo user (`demo@docsigner.local` / `password`) seeds automatically on first run.

## Notes
- Without `DATABASE_URL`, the app runs on the in-memory store (local dev only). On Netlify you must set it, since serverless functions don't share memory.
- To redeploy, just `git push` — Netlify rebuilds automatically.

---

## Troubleshooting

### `git init` → "could not lock config file .git/config: File exists"
A broken `.git` folder is still there. Delete it, then re-init. In PowerShell, from the `Doc-Signer` folder:
```powershell
cmd /c "rmdir /s /q .git"     # force-remove the broken repo
git init
git add .
git commit -m "Doc-Signer: Next.js conversion of DocuSeal"
git branch -M main
git remote add origin https://github.com/jcsylvester000/doc-signer.git
git push -u origin main
```
If `rmdir` says access denied, run PowerShell as Administrator, or delete the `.git` folder via File Explorer (enable "Hidden items" in the View menu first).

### `npm run dev` CSS error (fixed)
This was a stylesheet bug (a font `@import` in the wrong place). It's fixed. Stop the dev server (Ctrl+C) and run `npm run dev` again. If it still shows, clear the cache: `cmd /c "rmdir /s /q .next"` then `npm run dev`.

### Login fails / "relation does not exist" with `.env` present
You're pointed at Neon but the tables don't exist yet. Run `npm run db:setup` once to create them. To test locally without Neon instead, rename `.env` to `.env.off` (the app then uses the in-memory store).
