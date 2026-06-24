import type {
  Account, User, Session, Template, Submission, Submitter,
  SubmissionEvent, FileBlob, Notification,
} from "../types";

// One async data-access contract. Implemented by MemoryRepo and DrizzleRepo.
export interface Repo {
  ensureSeed(): Promise<void>;

  createAccount(name: string): Promise<Account>;
  findAccount(id: string): Promise<Account | undefined>;
  updateAccount(id: string, patch: Partial<Account>): Promise<Account | undefined>;

  createUser(u: Omit<User, "id" | "created_at">): Promise<User>;
  findUserByEmail(email: string): Promise<User | undefined>;
  findUser(id: string): Promise<User | undefined>;
  updateUser(id: string, patch: Partial<User>): Promise<User | undefined>;

  createSession(s: Session): Promise<Session>;
  findSession(token: string): Promise<Session | undefined>;
  findSessionWithUser(token: string): Promise<{ session: Session; user: User } | undefined>;
  deleteSession(token: string): Promise<void>;

  createTemplate(t: Template): Promise<Template>;
  listTemplates(accountId: string): Promise<Template[]>;
  listArchivedTemplates(accountId: string): Promise<Template[]>;
  findTemplate(id: string): Promise<Template | undefined>;
  updateTemplate(id: string, patch: Partial<Template>): Promise<Template | undefined>;
  archiveTemplate(id: string): Promise<void>;
  restoreTemplate(id: string): Promise<void>;

  createSubmission(s: Submission): Promise<Submission>;
  listSubmissions(accountId: string): Promise<Submission[]>;
  findSubmission(id: string): Promise<Submission | undefined>;
  updateSubmission(id: string, patch: Partial<Submission>): Promise<Submission | undefined>;

  createSubmitter(s: Submitter): Promise<Submitter>;
  submittersFor(submissionId: string): Promise<Submitter[]>;
  submittersForAccount(accountId: string): Promise<Submitter[]>;
  findSubmitterBySlug(slug: string): Promise<Submitter | undefined>;
  findSubmitter(id: string): Promise<Submitter | undefined>;
  updateSubmitter(id: string, patch: Partial<Submitter>): Promise<Submitter | undefined>;

  addEvent(e: Omit<SubmissionEvent, "id" | "created_at">): Promise<SubmissionEvent>;
  eventsFor(submissionId: string): Promise<SubmissionEvent[]>;

  putFile(f: Omit<FileBlob, "id" | "created_at">): Promise<FileBlob>;
  findFile(id: string): Promise<FileBlob | undefined>;

  addNotification(n: Omit<Notification, "id" | "created_at" | "read"> & { read?: boolean }): Promise<Notification>;
  listNotifications(accountId: string): Promise<Notification[]>;
  unreadCount(accountId: string): Promise<number>;
  markAllNotificationsRead(accountId: string): Promise<void>;
}
