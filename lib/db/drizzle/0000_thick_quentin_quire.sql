CREATE TABLE "sentry_users" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text DEFAULT '' NOT NULL,
	"email" text DEFAULT '' NOT NULL,
	"authentication_provider" text DEFAULT 'clerk' NOT NULL,
	"preferences" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sentry_gmail_connections" (
	"user_id" text PRIMARY KEY NOT NULL,
	"gmail_email" text NOT NULL,
	"encrypted_access_token" text NOT NULL,
	"encrypted_refresh_token" text NOT NULL,
	"token_expiry" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sentry_oauth_states" (
	"state_hash" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"encrypted_verifier" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sentry_emails" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"gmail_message_id" text NOT NULL,
	"gmail_thread_id" text NOT NULL,
	"message_header_id" text DEFAULT '' NOT NULL,
	"sender" text NOT NULL,
	"sender_email" text NOT NULL,
	"recipient" text NOT NULL,
	"subject" text NOT NULL,
	"body" text NOT NULL,
	"snippet" text NOT NULL,
	"received_at" timestamp with time zone NOT NULL,
	"category" text NOT NULL,
	"priority_score" integer NOT NULL,
	"urgency_level" text NOT NULL,
	"summary" text NOT NULL,
	"key_points" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"important_dates" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"requires_reply" boolean NOT NULL,
	"recommended_action" text NOT NULL,
	"reply_reasoning" text NOT NULL,
	"is_unread" boolean DEFAULT true NOT NULL,
	"attachments" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"processed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sentry_priority_range" CHECK ("sentry_emails"."priority_score" >= 0 AND "sentry_emails"."priority_score" <= 100)
);
--> statement-breakpoint
CREATE TABLE "sentry_drafts" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"email_id" integer NOT NULL,
	"subject" text NOT NULL,
	"recipient" text NOT NULL,
	"content" text NOT NULL,
	"tone" text NOT NULL,
	"status" text DEFAULT 'local' NOT NULL,
	"gmail_draft_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "sentry_gmail_connections" ADD CONSTRAINT "sentry_gmail_connections_user_id_sentry_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."sentry_users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sentry_oauth_states" ADD CONSTRAINT "sentry_oauth_states_user_id_sentry_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."sentry_users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sentry_emails" ADD CONSTRAINT "sentry_emails_user_id_sentry_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."sentry_users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sentry_drafts" ADD CONSTRAINT "sentry_drafts_user_id_sentry_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."sentry_users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sentry_drafts" ADD CONSTRAINT "sentry_drafts_email_id_sentry_emails_id_fk" FOREIGN KEY ("email_id") REFERENCES "public"."sentry_emails"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "sentry_oauth_expiry_idx" ON "sentry_oauth_states" USING btree ("expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "sentry_email_user_message_idx" ON "sentry_emails" USING btree ("user_id","gmail_message_id");--> statement-breakpoint
CREATE INDEX "sentry_email_user_received_idx" ON "sentry_emails" USING btree ("user_id","received_at");--> statement-breakpoint
CREATE INDEX "sentry_email_user_category_idx" ON "sentry_emails" USING btree ("user_id","category");--> statement-breakpoint
CREATE INDEX "sentry_draft_user_idx" ON "sentry_drafts" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "sentry_draft_user_email_idx" ON "sentry_drafts" USING btree ("user_id","email_id");