// Apply the generated Drizzle migration to Neon. Run: node scripts/migrate.mjs
import { neon } from "@neondatabase/serverless";
import fs from "fs";
import path from "path";

function loadEnv() {
  if (process.env.DATABASE_URL) return;
  try {
    const env = fs.readFileSync(".env", "utf8");
    for (const line of env.split("\n")) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
      if (m) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  } catch {}
}
loadEnv();

const url = process.env.DATABASE_URL;
if (!url) { console.error("DATABASE_URL not set (add it to .env)"); process.exit(1); }

const sql = neon(url);
const dir = "drizzle";
const files = fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
if (files.length === 0) { console.error("No migration SQL found in ./drizzle"); process.exit(1); }

let applied = 0, skipped = 0;
for (const f of files) {
  const content = fs.readFileSync(path.join(dir, f), "utf8");
  for (const raw of content.split("--> statement-breakpoint")) {
    const stmt = raw.trim();
    if (!stmt) continue;
    try { await sql.query(stmt); applied++; }
    catch (e) {
      if (/already exists/i.test(e.message)) { skipped++; }
      else { console.error("Statement failed:\n", stmt.slice(0, 120), "\n->", e.message); process.exit(1); }
    }
  }
  console.log(`Applied ${f}`);
}
console.log(`Migration complete. statements applied: ${applied}, skipped(existing): ${skipped}`);

// Seed a demo user (idempotent) so the demo login works in Postgres mode.
import bcrypt from "bcryptjs";
import crypto from "crypto";
const existing = await sql.query(`select 1 from users where email=$1 limit 1`, ["demo@docsigner.local"]);
if (existing.length === 0) {
  const accId = crypto.randomUUID(), userId = crypto.randomUUID(), now = new Date().toISOString();
  await sql.query(`insert into accounts (id,name,locale,timezone,created_at) values ($1,'Demo Workspace','en','UTC',$2)`, [accId, now]);
  await sql.query(`insert into users (id,account_id,email,password_hash,first_name,last_name,role,created_at) values ($1,$2,'demo@docsigner.local',$3,'Demo','User','admin',$4)`,
    [userId, accId, bcrypt.hashSync("password", 10), now]);
  console.log("Seeded demo user: demo@docsigner.local / password");
} else {
  console.log("Demo user already exists — skipping seed.");
}
