# Deploy Doc-Signer to Netlify (via GitHub)

Your repo: `https://github.com/jcsylvester000/doc-signer`
Next.js 16 is supported on Netlify with zero config — the Next.js runtime is auto-detected, and `netlify.toml` (already in the repo) sets the build command, Node 22, and the plugin.

## 1. Create the Neon tables first (one time)
Do this before the site goes live, or logging in will fail with "relation does not exist".
From the `Doc-Signer` folder (your local `.env` has `DATABASE_URL`):
```bash
npm install
npm run db:setup      # creates all tables on Neon
npm run db:verify     # optional 3-pass persistence check
```

## 2. Import the repo into Netlify
1. Go to https://app.netlify.com → **Add new site** → **Import an existing project**.
2. **Deploy with GitHub** → authorize Netlify if asked → pick **`doc-signer`**.
3. Build settings (auto-detected — leave as-is):
   - Build command: `npm run build`
   - Publish directory: `.next`
   - (Netlify adds the Next.js runtime automatically.)
4. **Don't click Deploy yet** — open **Add environment variables** / **Site configuration** first (next step). If you already deployed, that's fine; just add them and redeploy.

## 3. Add environment variables
Netlify → **Site configuration → Environment variables → Add a variable**:

| Key | Value |
|-----|-------|
| `DATABASE_URL` | your Neon **pooled** connection string (copy from your local `.env`) |
| `NEXT_PUBLIC_APP_URL` | your site URL, e.g. `https://doc-signer.netlify.app` (set after first deploy when you know it) |

Set the scope to **All / Production** (and Deploy previews if you want).

## 4. Deploy
Click **Deploy site**. First build takes a couple of minutes. When it's live:
- Open the site, log in with the seeded demo account: `demo@docsigner.local` / `password` (or register a new one).
- Set `NEXT_PUBLIC_APP_URL` to the real site URL if you hadn't, then **Deploys → Trigger deploy → Deploy site** so signing links use the right domain.

## 5. Future updates
Just `git push` to `main` — Netlify rebuilds and redeploys automatically.

---

## Troubleshooting

**Build fails with "secrets detected" / secret scanning** — Netlify scans build output for secret-looking values. `DATABASE_URL` is server-only and shouldn't leak, but if the scanner flags it, add an env var `SECRETS_SCAN_OMIT_KEYS = DATABASE_URL` (Site configuration → Environment variables) and redeploy.

**Login / pages error with "relation ... does not exist"** — the Neon tables aren't created. Run `npm run db:setup` (step 1).

**Site loads but data doesn't persist between actions** — `DATABASE_URL` isn't set in Netlify (it fell back to in-memory, which serverless functions don't share). Add it in step 3 and redeploy.

**Large signed-PDF generation times out** — PDF generation runs inside a serverless function on completion. For very large documents this can approach the function time limit; if you hit it, we can move generation to a Netlify Background Function later.
