import { pgTable, text, boolean, integer, jsonb, index, uniqueIndex } from "drizzle-orm/pg-core";
import type { Field, SchemaItem, TemplateSubmitter } from "../types";

// IDs and timestamps are app-generated strings (uuid / ISO). JSON columns use jsonb.

export const accounts = pgTable("accounts", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  locale: text("locale").notNull().default("en"),
  timezone: text("timezone").notNull().default("UTC"),
  created_at: text("created_at").notNull(),
});

export const users = pgTable("users", {
  id: text("id").primaryKey(),
  account_id: text("account_id").notNull(),
  email: text("email").notNull(),
  password_hash: text("password_hash").notNull(),
  first_name: text("first_name"),
  last_name: text("last_name"),
  role: text("role").notNull().default("admin"),
  created_at: text("created_at").notNull(),
}, (t) => [uniqueIndex("users_email_idx").on(t.email)]);

export const sessions = pgTable("sessions", {
  token: text("token").primaryKey(),
  user_id: text("user_id").notNull(),
  created_at: text("created_at").notNull(),
  expires_at: text("expires_at").notNull(),
});

export const templates = pgTable("templates", {
  id: text("id").primaryKey(),
  account_id: text("account_id").notNull(),
  author_id: text("author_id").notNull(),
  name: text("name").notNull(),
  slug: text("slug").notNull(),
  folder: text("folder"),
  schema: jsonb("schema").$type<SchemaItem[]>().notNull(),
  fields: jsonb("fields").$type<Field[]>().notNull(),
  submitters: jsonb("submitters").$type<TemplateSubmitter[]>().notNull(),
  shared_link: boolean("shared_link").notNull().default(false),
  archived_at: text("archived_at"),
  created_at: text("created_at").notNull(),
  updated_at: text("updated_at").notNull(),
}, (t) => [
  uniqueIndex("templates_slug_idx").on(t.slug),
  index("templates_account_idx").on(t.account_id),
]);

export const submissions = pgTable("submissions", {
  id: text("id").primaryKey(),
  account_id: text("account_id").notNull(),
  template_id: text("template_id").notNull(),
  created_by_user_id: text("created_by_user_id").notNull(),
  name: text("name"),
  slug: text("slug").notNull(),
  source: text("source").notNull().default("link"),
  submitters_order: text("submitters_order").notNull().default("preserved"),
  template_fields: jsonb("template_fields").$type<Field[]>().notNull(),
  template_schema: jsonb("template_schema").$type<SchemaItem[]>().notNull(),
  result_file_id: text("result_file_id"),
  require_verification: boolean("require_verification").notNull().default(false),
  archived_at: text("archived_at"),
  expire_at: text("expire_at"),
  created_at: text("created_at").notNull(),
  updated_at: text("updated_at").notNull(),
}, (t) => [
  uniqueIndex("submissions_slug_idx").on(t.slug),
  index("submissions_account_idx").on(t.account_id),
  index("submissions_template_idx").on(t.template_id),
]);

export const submitters = pgTable("submitters", {
  id: text("id").primaryKey(),
  submission_id: text("submission_id").notNull(),
  uuid: text("uuid").notNull(),
  slug: text("slug").notNull(),
  name: text("name"),
  email: text("email"),
  order: integer("order").notNull().default(1),
  values: jsonb("values").$type<Record<string, unknown>>().notNull(),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull(),
  sent_at: text("sent_at"),
  opened_at: text("opened_at"),
  completed_at: text("completed_at"),
  declined_at: text("declined_at"),
  decline_reason: text("decline_reason"),
  reminded_at: text("reminded_at"),
  reminder_count: integer("reminder_count").default(0),
}, (t) => [
  uniqueIndex("submitters_slug_idx").on(t.slug),
  index("submitters_submission_idx").on(t.submission_id),
]);

export const events = pgTable("events", {
  id: text("id").primaryKey(),
  submission_id: text("submission_id").notNull(),
  submitter_id: text("submitter_id"),
  event_type: text("event_type").notNull(),
  data: jsonb("data").$type<Record<string, unknown>>(),
  created_at: text("created_at").notNull(),
}, (t) => [index("events_submission_idx").on(t.submission_id)]);

export const files = pgTable("files", {
  id: text("id").primaryKey(),
  account_id: text("account_id"),
  filename: text("filename").notNull(),
  content_type: text("content_type").notNull(),
  data_base64: text("data_base64").notNull(),
  created_at: text("created_at").notNull(),
});

export const notifications = pgTable("notifications", {
  id: text("id").primaryKey(),
  account_id: text("account_id").notNull(),
  type: text("type").notNull(),
  title: text("title").notNull(),
  body: text("body"),
  link: text("link"),
  read: boolean("read").notNull().default(false),
  created_at: text("created_at").notNull(),
}, (t) => [index("notifications_account_idx").on(t.account_id)]);
