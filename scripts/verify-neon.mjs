// 3-pass persistence verification against Neon. Run: node scripts/verify-neon.mjs
// Writes a labeled object graph, reads it back across fresh connections, updates, then cleans up.
import { neon } from "@neondatabase/serverless";
import fs from "fs";
import crypto from "crypto";

function loadEnv() {
  if (process.env.DATABASE_URL) return;
  try {
    for (const line of fs.readFileSync(".env", "utf8").split("\n")) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
      if (m) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  } catch {}
}
loadEnv();
const url = process.env.DATABASE_URL;
if (!url) { console.error("DATABASE_URL not set (add it to .env)"); process.exit(1); }

const now = () => new Date().toISOString();
const id = (p) => `${p}_${crypto.randomBytes(5).toString("hex")}`;
const run = id("vtest");                       // unique run prefix for easy cleanup
const ids = {
  account: `${run}_acc`, user: `${run}_usr`, template: `${run}_tpl`,
  submission: `${run}_sub`, submitter: `${run}_smt`, file: `${run}_file`,
  note: `${run}_note`, event: `${run}_evt`,
};

let pass = 0, fail = 0;
const check = (label, cond) => { (cond ? pass++ : fail++); console.log(`  ${cond ? "✓" : "✗ FAIL"} ${label}`); };

const fields = [{ uuid: "f1", type: "text", name: "Full Name", submitter_uuid: "p1", required: true,
  areas: [{ page: 0, attachment_uuid: "d1", x: 0.1, y: 0.1, w: 0.3, h: 0.03 }] }];
const schema = [{ attachment_uuid: "d1", name: "doc.pdf", file_id: ids.file, pages: 1 }];

async function tablesExist(sql) {
  try { await sql.query("select 1 from accounts limit 1"); return true; }
  catch (e) { if (/relation .* does not exist/i.test(e.message)) return false; throw e; }
}

(async () => {
  console.log(`\nNeon persistence verification — run id ${run}\n`);

  // ---------- PASS 1: write + read back (same connection) ----------
  console.log("PASS 1 — write a full object graph, read back");
  const sql1 = neon(url);
  if (!(await tablesExist(sql1))) {
    console.error("\nTables not found. Run `node scripts/migrate.mjs` first.\n"); process.exit(1);
  }
  await sql1.query(`insert into accounts (id,name,locale,timezone,created_at) values ($1,$2,'en','UTC',$3)`, [ids.account, "Verify WS", now()]);
  await sql1.query(`insert into users (id,account_id,email,password_hash,first_name,role,created_at) values ($1,$2,$3,'x','Vee','admin',$4)`, [ids.user, ids.account, `${run}@example.com`, now()]);
  await sql1.query(`insert into files (id,account_id,filename,content_type,data_base64,created_at) values ($1,$2,'doc.pdf','application/pdf',$3,$4)`, [ids.file, ids.account, Buffer.from("PDFDATA").toString("base64"), now()]);
  await sql1.query(`insert into templates (id,account_id,author_id,name,slug,schema,fields,submitters,shared_link,created_at,updated_at) values ($1,$2,$3,'Verify Doc',$4,$5,$6,$7,false,$8,$8)`,
    [ids.template, ids.account, ids.user, `${run}-slug`, JSON.stringify(schema), JSON.stringify(fields), JSON.stringify([{ uuid: "p1", name: "Party 1", order: 1 }]), now()]);
  await sql1.query(`insert into submissions (id,account_id,template_id,created_by_user_id,name,slug,source,submitters_order,template_fields,template_schema,require_verification,created_at,updated_at) values ($1,$2,$3,$4,'Verify Doc',$5,'link','preserved',$6,$7,false,$8,$8)`,
    [ids.submission, ids.account, ids.template, ids.user, `${run}-ssl`, JSON.stringify(fields), JSON.stringify(schema), now()]);
  await sql1.query(`insert into submitters (id,submission_id,uuid,slug,name,email,"order",values,metadata,sent_at) values ($1,$2,'p1',$3,'Jane',$4,1,$5,$6,$7)`,
    [ids.submitter, ids.submission, `${run}-lnk`, `${run}@signer.com`, JSON.stringify({}), JSON.stringify({ ip: "203.0.113.9" }), now()]);
  await sql1.query(`insert into events (id,submission_id,event_type,created_at) values ($1,$2,'submission.created',$3)`, [ids.event, ids.submission, now()]);
  await sql1.query(`insert into notifications (id,account_id,type,title,read,created_at) values ($1,$2,'test','Verify note',false,$3)`, [ids.note, ids.account, now()]);

  const t1 = (await sql1.query(`select * from templates where id=$1`, [ids.template]))[0];
  check("account+user+template inserted", !!t1);
  check("template jsonb fields round-trip", Array.isArray(t1.fields) && t1.fields[0].name === "Full Name");
  check("template jsonb schema round-trip", t1.schema[0].pages === 1);
  const f1 = (await sql1.query(`select * from files where id=$1`, [ids.file]))[0];
  check("file base64 round-trip", Buffer.from(f1.data_base64, "base64").toString() === "PDFDATA");

  // ---------- PASS 2: fresh connection, confirm durability ----------
  console.log("\nPASS 2 — reopen a fresh connection, confirm rows persisted");
  const sql2 = neon(url);
  const u2 = (await sql2.query(`select * from users where id=$1`, [ids.user]))[0];
  check("user persisted across new connection", u2 && u2.email === `${run}@example.com`);
  const subs2 = await sql2.query(`select * from submitters where submission_id=$1 order by "order"`, [ids.submission]);
  check("submitter persisted", subs2.length === 1 && subs2[0].name === "Jane");
  check("submitter metadata jsonb persisted", subs2[0].metadata && subs2[0].metadata.ip === "203.0.113.9");
  const unread2 = await sql2.query(`select count(*)::int as c from notifications where account_id=$1 and read=false`, [ids.account]);
  check("notification unread count = 1", unread2[0].c === 1);

  // ---------- PASS 3: fresh connection, update + verify + cleanup ----------
  console.log("\nPASS 3 — fresh connection, update (complete signing) then verify + clean up");
  const sql3 = neon(url);
  const completedAt = now();
  await sql3.query(`update submitters set completed_at=$1, values=$2 where id=$3`, [completedAt, JSON.stringify({ f1: "Jane Doe" }), ids.submitter]);
  await sql3.query(`update submissions set result_file_id=$1 where id=$2`, [ids.file, ids.submission]);
  const sql3b = neon(url); // verify with yet another fresh client
  const s3 = (await sql3b.query(`select * from submitters where id=$1`, [ids.submitter]))[0];
  check("update persisted: completed_at set", !!s3.completed_at);
  check("update persisted: values jsonb updated", s3.values && s3.values.f1 === "Jane Doe");
  const subm3 = (await sql3b.query(`select * from submissions where id=$1`, [ids.submission]))[0];
  check("update persisted: submission.result_file_id", subm3.result_file_id === ids.file);

  // cleanup
  for (const [tbl, col, val] of [
    ["events","submission_id",ids.submission],["submitters","submission_id",ids.submission],
    ["submissions","id",ids.submission],["templates","id",ids.template],
    ["notifications","id",ids.note],["files","id",ids.file],
    ["users","id",ids.user],["accounts","id",ids.account],
  ]) await sql3b.query(`delete from ${tbl} where ${col}=$1`, [val]);
  const left = await sql3b.query(`select count(*)::int as c from accounts where id=$1`, [ids.account]);
  check("cleanup removed test rows", left[0].c === 0);

  console.log(`\nRESULT: ${pass} checks passed, ${fail} failed.`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error("VERIFY ERROR:", e.message); process.exit(1); });
