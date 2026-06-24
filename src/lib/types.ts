// ---------- Domain types (ported from DocuSeal concepts) ----------

export type FieldType =
  | "text" | "signature" | "initials" | "date" | "datenow" | "number"
  | "image" | "file" | "select" | "checkbox" | "multiple" | "radio"
  | "cells" | "stamp" | "phone" | "heading";

export interface Area {
  page: number;            // 0-based page index within the document
  attachment_uuid: string; // which uploaded document/page set
  x: number;               // normalized 0..1 (left)
  y: number;               // normalized 0..1 (top)
  w: number;               // normalized 0..1 (width)
  h: number;               // normalized 0..1 (height)
  option_uuid?: string;    // for radio/multiple options
  cell_w?: number;
}

export interface FieldOption {
  uuid: string;
  value: string;
}

export interface FieldValidation {
  pattern?: string;
  min?: number;
  max?: number;
  message?: string;
}

export interface FieldPreferences {
  color?: string;
  font?: string;
  font_size?: number;
  format?: string;
  formula?: string;
  price?: number;
  currency?: string;
}

export interface FieldCondition {
  field_uuid: string;
  action:
    | "empty" | "not_empty" | "checked" | "unchecked"
    | "equal" | "not_equal" | "contains" | "does_not_contain"
    | "greater_than" | "less_than";
  value?: string | number;
  operation?: "and" | "or";
}

export interface Field {
  uuid: string;
  type: FieldType;
  name: string;
  submitter_uuid: string;
  required?: boolean;
  readonly?: boolean;
  default_value?: string | boolean | number | string[];
  options?: FieldOption[];
  areas: Area[];
  validation?: FieldValidation;
  preferences?: FieldPreferences;
  conditions?: FieldCondition[];
  description?: string;
}

// A page of a document, referencing a stored file blob
export interface SchemaItem {
  attachment_uuid: string; // stable id for the document
  name: string;
  file_id: string;         // stored blob id (the PDF)
  pages: number;           // number of pages in this document
}

export interface TemplateSubmitter {
  uuid: string;
  name: string;
  email?: string;
  order?: number;
  optional?: boolean;
}

export interface Template {
  id: string;
  account_id: string;
  author_id: string;
  name: string;
  slug: string;
  folder?: string | null;
  schema: SchemaItem[];
  fields: Field[];
  submitters: TemplateSubmitter[];
  shared_link: boolean;
  archived_at?: string | null;
  created_at: string;
  updated_at: string;
}

export type SubmitterStatus = "awaiting" | "sent" | "opened" | "completed" | "declined";

export interface Submitter {
  id: string;
  submission_id: string;
  uuid: string;            // matches a TemplateSubmitter.uuid
  slug: string;            // public signing link token
  name?: string;
  email?: string;
  order: number;
  values: Record<string, unknown>;
  metadata: { ip?: string; ua?: string; timezone?: string; verified?: boolean; verify_code?: string; verify_expires?: string };
  sent_at?: string | null;
  opened_at?: string | null;
  completed_at?: string | null;
  declined_at?: string | null;
  decline_reason?: string | null;
  reminded_at?: string | null;
  reminder_count?: number;
}

export type SubmissionStatus = "pending" | "completed" | "declined" | "expired" | "archived";

export interface Submission {
  id: string;
  account_id: string;
  template_id: string;
  created_by_user_id: string;
  name?: string;
  slug: string;
  source: string;
  submitters_order: "preserved" | "random";
  // snapshot of the template at send time
  template_fields: Field[];
  template_schema: SchemaItem[];
  archived_at?: string | null;
  expire_at?: string | null;
  result_file_id?: string | null;
  require_verification?: boolean;
  created_at: string;
  updated_at: string;
}

export interface SubmissionEvent {
  id: string;
  submission_id: string;
  submitter_id?: string;
  event_type: string;
  data?: Record<string, unknown>;
  created_at: string;
}

export interface Account {
  id: string;
  name: string;
  locale: string;
  timezone: string;
  created_at: string;
}

export interface User {
  id: string;
  account_id: string;
  email: string;
  password_hash: string;
  first_name?: string;
  last_name?: string;
  role: string;
  created_at: string;
}

export interface Session {
  token: string;
  user_id: string;
  created_at: string;
  expires_at: string;
}

// Stored file blob (base64). In-memory now; base64-in-Postgres later.
export interface FileBlob {
  id: string;
  account_id?: string;
  filename: string;
  content_type: string;
  data_base64: string;
  created_at: string;
}

export interface Notification {
  id: string;
  account_id: string;
  type: string;
  title: string;
  body?: string;
  link?: string;
  read: boolean;
  created_at: string;
}
