CREATE TABLE "accounts" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"locale" text DEFAULT 'en' NOT NULL,
	"timezone" text DEFAULT 'UTC' NOT NULL,
	"created_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "events" (
	"id" text PRIMARY KEY NOT NULL,
	"submission_id" text NOT NULL,
	"submitter_id" text,
	"event_type" text NOT NULL,
	"data" jsonb,
	"created_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "files" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text,
	"filename" text NOT NULL,
	"content_type" text NOT NULL,
	"data_base64" text NOT NULL,
	"created_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"type" text NOT NULL,
	"title" text NOT NULL,
	"body" text,
	"link" text,
	"read" boolean DEFAULT false NOT NULL,
	"created_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"token" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"created_at" text NOT NULL,
	"expires_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "submissions" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"template_id" text NOT NULL,
	"created_by_user_id" text NOT NULL,
	"name" text,
	"slug" text NOT NULL,
	"source" text DEFAULT 'link' NOT NULL,
	"submitters_order" text DEFAULT 'preserved' NOT NULL,
	"template_fields" jsonb NOT NULL,
	"template_schema" jsonb NOT NULL,
	"result_file_id" text,
	"require_verification" boolean DEFAULT false NOT NULL,
	"archived_at" text,
	"expire_at" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "submitters" (
	"id" text PRIMARY KEY NOT NULL,
	"submission_id" text NOT NULL,
	"uuid" text NOT NULL,
	"slug" text NOT NULL,
	"name" text,
	"email" text,
	"order" integer DEFAULT 1 NOT NULL,
	"values" jsonb NOT NULL,
	"metadata" jsonb NOT NULL,
	"sent_at" text,
	"opened_at" text,
	"completed_at" text,
	"declined_at" text,
	"decline_reason" text,
	"reminded_at" text,
	"reminder_count" integer DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE "templates" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"author_id" text NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"folder" text,
	"schema" jsonb NOT NULL,
	"fields" jsonb NOT NULL,
	"submitters" jsonb NOT NULL,
	"shared_link" boolean DEFAULT false NOT NULL,
	"archived_at" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"first_name" text,
	"last_name" text,
	"role" text DEFAULT 'admin' NOT NULL,
	"created_at" text NOT NULL
);
--> statement-breakpoint
CREATE INDEX "events_submission_idx" ON "events" USING btree ("submission_id");--> statement-breakpoint
CREATE INDEX "notifications_account_idx" ON "notifications" USING btree ("account_id");--> statement-breakpoint
CREATE UNIQUE INDEX "submissions_slug_idx" ON "submissions" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "submissions_account_idx" ON "submissions" USING btree ("account_id");--> statement-breakpoint
CREATE INDEX "submissions_template_idx" ON "submissions" USING btree ("template_id");--> statement-breakpoint
CREATE UNIQUE INDEX "submitters_slug_idx" ON "submitters" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "submitters_submission_idx" ON "submitters" USING btree ("submission_id");--> statement-breakpoint
CREATE UNIQUE INDEX "templates_slug_idx" ON "templates" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "templates_account_idx" ON "templates" USING btree ("account_id");--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_idx" ON "users" USING btree ("email");