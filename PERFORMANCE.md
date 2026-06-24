# Performance notes

## The main cause of the lag: database region distance
Your Neon database is in **`ap-southeast-1` (Singapore)**, but Netlify runs your functions in the **US** by default. Every database query is a round-trip of ~**200–250 ms**, and each page makes several — so pages felt slow (multiple seconds).

### Fix (biggest win): put the database near Netlify
Move the Neon database to a US region close to Netlify's functions. Your data is small/fresh, so this is cheap:

1. **Neon console → New Project** (or new branch) in **AWS US East (N. Virginia)** — i.e. `us-east-1`.
2. Copy the new **pooled** connection string.
3. Update `DATABASE_URL` in **both** places:
   - Netlify → Site configuration → Environment variables.
   - your local `.env`.
4. Create the tables + demo user on the new database:
   ```bash
   npm run db:setup
   ```
5. Netlify → **Deploys → Trigger deploy → Deploy site**.

That alone should take queries from ~230 ms to ~5–20 ms each.

## Code optimizations already applied (this update)
These cut the number of round-trips per page, so it's faster even before moving regions:

- **Auth in one query, once per request.** `getCurrentUser` now does a single `sessions⋈users` SQL join and is memoized per request (React `cache`), so the layout, the page, and any server actions share one lookup. Previously each page caused up to **4** auth queries; now it's **1**.
- **No more N+1 on lists.** The dashboard and submissions list fetched the signers for each submission in a separate query (1 + N). They now fetch **all** of an account's signers in a **single** joined query and group them in memory. Dashboard = 3 parallel queries total; submissions list = 2.
- **Parallelized independent queries.** The dashboard and submission detail pages run their independent reads with `Promise.all` instead of one-after-another.
- **No seed query on cold starts.** The demo-user seed now runs only for local in-memory mode (and via `npm run db:setup` for Postgres), removing a database call on every serverless cold start.

## Other things that affect perceived speed
- **Cold starts.** The first request after idle spins up a Netlify function (a second or two); subsequent requests are warm. Normal for serverless.
- **Keep the pooled connection string** (the one with `-pooler` in the host). You're already using it.
- **PDF generation** runs on document completion inside a function; for very large PDFs this can be slow — we can move it to a Netlify Background Function if needed.
