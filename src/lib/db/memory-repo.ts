import fs from "fs";
import path from "path";
import bcrypt from "bcryptjs";
import type {
  Account, User, Session, Template, Submission, Submitter,
  SubmissionEvent, FileBlob, Notification,
} from "../types";
import { nowISO, uuid } from "../utils";
import type { Repo } from "./repo";

interface DB {
  accounts: Account[]; users: User[]; sessions: Session[]; templates: Template[];
  submissions: Submission[]; submitters: Submitter[]; events: SubmissionEvent[];
  files: FileBlob[]; notifications: Notification[];
}
const empty = (): DB => ({ accounts: [], users: [], sessions: [], templates: [], submissions: [], submitters: [], events: [], files: [], notifications: [] });

const DATA_DIR = path.join(process.cwd(), ".data");
const DB_FILE = path.join(DATA_DIR, "db.json");

function load(): DB {
  try { if (fs.existsSync(DB_FILE)) return { ...empty(), ...JSON.parse(fs.readFileSync(DB_FILE, "utf8")) }; } catch {}
  return empty();
}

const g = globalThis as unknown as { __docsigner_db?: DB };
const db: DB = g.__docsigner_db ?? (g.__docsigner_db = load());
function persist() { try { if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true }); fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2)); } catch {} }

export class MemoryRepo implements Repo {
  async ensureSeed() {
    if (db.users.length > 0) return;
    const account: Account = { id: uuid(), name: "Demo Workspace", locale: "en", timezone: "UTC", created_at: nowISO() };
    const user: User = { id: uuid(), account_id: account.id, email: "demo@docsigner.local", password_hash: bcrypt.hashSync("password", 10), first_name: "Demo", last_name: "User", role: "admin", created_at: nowISO() };
    db.accounts.push(account); db.users.push(user); persist();
  }

  async createAccount(name: string) { const a: Account = { id: uuid(), name, locale: "en", timezone: "UTC", created_at: nowISO() }; db.accounts.push(a); persist(); return a; }
  async findAccount(id: string) { return db.accounts.find((a) => a.id === id); }
  async updateAccount(id: string, patch: Partial<Account>) { const a = db.accounts.find((x) => x.id === id); if (!a) return undefined; Object.assign(a, patch); persist(); return a; }

  async createUser(u: Omit<User, "id" | "created_at">) { const user: User = { ...u, id: uuid(), created_at: nowISO() }; db.users.push(user); persist(); return user; }
  async findUserByEmail(email: string) { return db.users.find((u) => u.email.toLowerCase() === email.toLowerCase()); }
  async findUser(id: string) { return db.users.find((u) => u.id === id); }
  async updateUser(id: string, patch: Partial<User>) { const u = db.users.find((x) => x.id === id); if (!u) return undefined; Object.assign(u, patch); persist(); return u; }

  async createSession(s: Session) { db.sessions.push(s); persist(); return s; }
  async findSession(token: string) { return db.sessions.find((s) => s.token === token); }
  async findSessionWithUser(token: string) {
    const session = db.sessions.find((s) => s.token === token);
    if (!session) return undefined;
    const user = db.users.find((u) => u.id === session.user_id);
    if (!user) return undefined;
    return { session, user };
  }
  async deleteSession(token: string) { const i = db.sessions.findIndex((s) => s.token === token); if (i >= 0) { db.sessions.splice(i, 1); persist(); } }

  async createTemplate(t: Template) { db.templates.push(t); persist(); return t; }
  async listTemplates(accountId: string) { return db.templates.filter((t) => t.account_id === accountId && !t.archived_at).sort((a, b) => b.updated_at.localeCompare(a.updated_at)); }
  async listArchivedTemplates(accountId: string) { return db.templates.filter((t) => t.account_id === accountId && t.archived_at).sort((a, b) => (b.archived_at || "").localeCompare(a.archived_at || "")); }
  async findTemplate(id: string) { return db.templates.find((t) => t.id === id); }
  async updateTemplate(id: string, patch: Partial<Template>) { const t = db.templates.find((x) => x.id === id); if (!t) return undefined; Object.assign(t, patch, { updated_at: nowISO() }); persist(); return t; }
  async archiveTemplate(id: string) { const t = db.templates.find((x) => x.id === id); if (t) { t.archived_at = nowISO(); persist(); } }
  async restoreTemplate(id: string) { const t = db.templates.find((x) => x.id === id); if (t) { t.archived_at = null; persist(); } }

  async createSubmission(s: Submission) { db.submissions.push(s); persist(); return s; }
  async listSubmissions(accountId: string) { return db.submissions.filter((s) => s.account_id === accountId && !s.archived_at).sort((a, b) => b.created_at.localeCompare(a.created_at)); }
  async findSubmission(id: string) { return db.submissions.find((s) => s.id === id); }
  async updateSubmission(id: string, patch: Partial<Submission>) { const s = db.submissions.find((x) => x.id === id); if (!s) return undefined; Object.assign(s, patch); persist(); return s; }

  async createSubmitter(s: Submitter) { db.submitters.push(s); persist(); return s; }
  async submittersFor(submissionId: string) { return db.submitters.filter((s) => s.submission_id === submissionId).sort((a, b) => a.order - b.order); }
  async submittersForAccount(accountId: string) {
    const ids = new Set(db.submissions.filter((s) => s.account_id === accountId).map((s) => s.id));
    return db.submitters.filter((s) => ids.has(s.submission_id));
  }
  async findSubmitterBySlug(slug: string) { return db.submitters.find((s) => s.slug === slug); }
  async findSubmitter(id: string) { return db.submitters.find((s) => s.id === id); }
  async updateSubmitter(id: string, patch: Partial<Submitter>) { const s = db.submitters.find((x) => x.id === id); if (!s) return undefined; Object.assign(s, patch); persist(); return s; }

  async addEvent(e: Omit<SubmissionEvent, "id" | "created_at">) { const ev: SubmissionEvent = { ...e, id: uuid(), created_at: nowISO() }; db.events.push(ev); persist(); return ev; }
  async eventsFor(submissionId: string) { return db.events.filter((e) => e.submission_id === submissionId); }

  async putFile(f: Omit<FileBlob, "id" | "created_at">) { const file: FileBlob = { ...f, id: uuid(), created_at: nowISO() }; db.files.push(file); persist(); return file; }
  async findFile(id: string) { return db.files.find((f) => f.id === id); }

  async addNotification(n: Omit<Notification, "id" | "created_at" | "read"> & { read?: boolean }) { const note: Notification = { ...n, read: n.read ?? false, id: uuid(), created_at: nowISO() }; db.notifications.push(note); persist(); return note; }
  async listNotifications(accountId: string) { return db.notifications.filter((n) => n.account_id === accountId).sort((a, b) => b.created_at.localeCompare(a.created_at)); }
  async unreadCount(accountId: string) { return db.notifications.filter((n) => n.account_id === accountId && !n.read).length; }
  async markAllNotificationsRead(accountId: string) { let ch = false; for (const n of db.notifications) if (n.account_id === accountId && !n.read) { n.read = true; ch = true; } if (ch) persist(); }
}
