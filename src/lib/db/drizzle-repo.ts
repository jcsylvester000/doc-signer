import { eq, and, desc, asc, isNull, isNotNull } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { getDrizzle } from "./client";
import * as t from "./schema";
import type {
  Account, User, Session, Template, Submission, Submitter,
  SubmissionEvent, FileBlob, Notification,
} from "../types";
import { nowISO, uuid } from "../utils";
import type { Repo } from "./repo";

const clean = <T extends Record<string, unknown>>(o: T): Partial<T> =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Partial<T>;

export class DrizzleRepo implements Repo {
  private db = getDrizzle();

  async ensureSeed() {
    const existing = await this.db.select().from(t.users).limit(1);
    if (existing.length > 0) return;
    const account: Account = { id: uuid(), name: "Demo Workspace", locale: "en", timezone: "UTC", created_at: nowISO() };
    const user: User = { id: uuid(), account_id: account.id, email: "demo@docsigner.local", password_hash: bcrypt.hashSync("password", 10), first_name: "Demo", last_name: "User", role: "admin", created_at: nowISO() };
    await this.db.insert(t.accounts).values(account);
    await this.db.insert(t.users).values(user);
  }

  async createAccount(name: string) { const a: Account = { id: uuid(), name, locale: "en", timezone: "UTC", created_at: nowISO() }; await this.db.insert(t.accounts).values(a); return a; }
  async findAccount(id: string) { return (await this.db.select().from(t.accounts).where(eq(t.accounts.id, id)).limit(1))[0] as Account | undefined; }
  async updateAccount(id: string, patch: Partial<Account>) { const r = await this.db.update(t.accounts).set(clean(patch)).where(eq(t.accounts.id, id)).returning(); return r[0] as Account | undefined; }

  async createUser(u: Omit<User, "id" | "created_at">) { const user = { ...u, id: uuid(), created_at: nowISO() } as User; await this.db.insert(t.users).values(user); return user; }
  async findUserByEmail(email: string) { return (await this.db.select().from(t.users).where(eq(t.users.email, email)).limit(1))[0] as User | undefined; }
  async findUser(id: string) { return (await this.db.select().from(t.users).where(eq(t.users.id, id)).limit(1))[0] as User | undefined; }
  async updateUser(id: string, patch: Partial<User>) { const r = await this.db.update(t.users).set(clean(patch)).where(eq(t.users.id, id)).returning(); return r[0] as User | undefined; }

  async createSession(s: Session) { await this.db.insert(t.sessions).values(s); return s; }
  async findSession(token: string) { return (await this.db.select().from(t.sessions).where(eq(t.sessions.token, token)).limit(1))[0] as Session | undefined; }
  async findSessionWithUser(token: string) {
    const rows = await this.db.select().from(t.sessions).innerJoin(t.users, eq(t.sessions.user_id, t.users.id)).where(eq(t.sessions.token, token)).limit(1);
    if (!rows[0]) return undefined;
    return { session: rows[0].sessions as Session, user: rows[0].users as User };
  }
  async deleteSession(token: string) { await this.db.delete(t.sessions).where(eq(t.sessions.token, token)); }

  async createTemplate(tm: Template) { await this.db.insert(t.templates).values(tm); return tm; }
  async listTemplates(accountId: string) { return (await this.db.select().from(t.templates).where(and(eq(t.templates.account_id, accountId), isNull(t.templates.archived_at))).orderBy(desc(t.templates.updated_at))) as unknown as Template[]; }
  async listArchivedTemplates(accountId: string) { return (await this.db.select().from(t.templates).where(and(eq(t.templates.account_id, accountId), isNotNull(t.templates.archived_at))).orderBy(desc(t.templates.archived_at))) as unknown as Template[]; }
  async findTemplate(id: string) { return (await this.db.select().from(t.templates).where(eq(t.templates.id, id)).limit(1))[0] as unknown as Template | undefined; }
  async updateTemplate(id: string, patch: Partial<Template>) { const r = await this.db.update(t.templates).set({ ...clean(patch), updated_at: nowISO() }).where(eq(t.templates.id, id)).returning(); return r[0] as unknown as Template | undefined; }
  async archiveTemplate(id: string) { await this.db.update(t.templates).set({ archived_at: nowISO() }).where(eq(t.templates.id, id)); }
  async restoreTemplate(id: string) { await this.db.update(t.templates).set({ archived_at: null }).where(eq(t.templates.id, id)); }

  async createSubmission(s: Submission) { await this.db.insert(t.submissions).values(s); return s; }
  async listSubmissions(accountId: string) { return (await this.db.select().from(t.submissions).where(and(eq(t.submissions.account_id, accountId), isNull(t.submissions.archived_at))).orderBy(desc(t.submissions.created_at))) as unknown as Submission[]; }
  async findSubmission(id: string) { return (await this.db.select().from(t.submissions).where(eq(t.submissions.id, id)).limit(1))[0] as unknown as Submission | undefined; }
  async updateSubmission(id: string, patch: Partial<Submission>) { const r = await this.db.update(t.submissions).set(clean(patch)).where(eq(t.submissions.id, id)).returning(); return r[0] as unknown as Submission | undefined; }

  async createSubmitter(s: Submitter) { await this.db.insert(t.submitters).values(s); return s; }
  async submittersFor(submissionId: string) { return (await this.db.select().from(t.submitters).where(eq(t.submitters.submission_id, submissionId)).orderBy(asc(t.submitters.order))) as unknown as Submitter[]; }
  async submittersForAccount(accountId: string) {
    const rows = await this.db.select().from(t.submitters).innerJoin(t.submissions, eq(t.submitters.submission_id, t.submissions.id)).where(eq(t.submissions.account_id, accountId));
    return rows.map((r) => r.submitters) as unknown as Submitter[];
  }
  async findSubmitterBySlug(slug: string) { return (await this.db.select().from(t.submitters).where(eq(t.submitters.slug, slug)).limit(1))[0] as unknown as Submitter | undefined; }
  async findSubmitter(id: string) { return (await this.db.select().from(t.submitters).where(eq(t.submitters.id, id)).limit(1))[0] as unknown as Submitter | undefined; }
  async updateSubmitter(id: string, patch: Partial<Submitter>) { const r = await this.db.update(t.submitters).set(clean(patch)).where(eq(t.submitters.id, id)).returning(); return r[0] as unknown as Submitter | undefined; }

  async addEvent(e: Omit<SubmissionEvent, "id" | "created_at">) { const ev = { ...e, id: uuid(), created_at: nowISO() } as SubmissionEvent; await this.db.insert(t.events).values(ev); return ev; }
  async eventsFor(submissionId: string) { return (await this.db.select().from(t.events).where(eq(t.events.submission_id, submissionId)).orderBy(asc(t.events.created_at))) as unknown as SubmissionEvent[]; }

  async putFile(f: Omit<FileBlob, "id" | "created_at">) { const file = { ...f, id: uuid(), created_at: nowISO() } as FileBlob; await this.db.insert(t.files).values(file); return file; }
  async findFile(id: string) { return (await this.db.select().from(t.files).where(eq(t.files.id, id)).limit(1))[0] as FileBlob | undefined; }

  async addNotification(n: Omit<Notification, "id" | "created_at" | "read"> & { read?: boolean }) { const note: Notification = { ...n, read: n.read ?? false, id: uuid(), created_at: nowISO() }; await this.db.insert(t.notifications).values(note); return note; }
  async listNotifications(accountId: string) { return (await this.db.select().from(t.notifications).where(eq(t.notifications.account_id, accountId)).orderBy(desc(t.notifications.created_at))) as unknown as Notification[]; }
  async unreadCount(accountId: string) { const r = await this.db.select().from(t.notifications).where(and(eq(t.notifications.account_id, accountId), eq(t.notifications.read, false))); return r.length; }
  async markAllNotificationsRead(accountId: string) { await this.db.update(t.notifications).set({ read: true }).where(and(eq(t.notifications.account_id, accountId), eq(t.notifications.read, false))); }
}
