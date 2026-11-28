-- Channel agent: video type catalog, AI provider model profiles and jobs, channel formats/schedules,
-- trend observations, production runs (pipeline), idempotent YouTube uploads, performance, provider usage.
-- Existing rows are untouched; new columns are nullable or have defaults.
CREATE TABLE IF NOT EXISTS "channel_formats" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"channel_row_id" text NOT NULL,
	"video_type_id" text NOT NULL,
	"pinned_version_id" text,
	"enabled" boolean DEFAULT true NOT NULL,
	"schedule" jsonb NOT NULL,
	"privacy_status" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "production_runs" (
	"id" text PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"workspace_id" text,
	"channel_row_id" text,
	"channel_format_id" text,
	"video_type_id" text NOT NULL,
	"version_id" text NOT NULL,
	"version_number" integer NOT NULL,
	"scheduled_for" timestamp,
	"status" text NOT NULL,
	"current_stage" text,
	"stages" jsonb NOT NULL,
	"trend" jsonb,
	"ideas" jsonb,
	"selected_idea" jsonb,
	"rationale" text,
	"script" jsonb,
	"render" jsonb,
	"qc" jsonb,
	"metadata" jsonb,
	"approval" jsonb,
	"feedback" jsonb,
	"youtube_video_id" text,
	"youtube_url" text,
	"published_at" timestamp,
	"error_code" text,
	"last_error" text,
	"recovery_action" text,
	"attempt" integer DEFAULT 0 NOT NULL,
	"next_attempt_at" timestamp,
	"locked_by" text,
	"lease_expires_at" timestamp,
	"seed" integer NOT NULL,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "provider_jobs" (
	"id" text PRIMARY KEY NOT NULL,
	"run_id" text NOT NULL,
	"shot_index" integer NOT NULL,
	"attempt" integer DEFAULT 1 NOT NULL,
	"provider" text NOT NULL,
	"model_profile_id" text,
	"model_id" text NOT NULL,
	"request" jsonb,
	"external_request_id" text,
	"status_url" text,
	"response_url" text,
	"status" text NOT NULL,
	"seconds" real,
	"cost_estimate_usd" real DEFAULT 0 NOT NULL,
	"output_url" text,
	"local_path" text,
	"error_code" text,
	"error" text,
	"submitted_at" timestamp,
	"completed_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "provider_models" (
	"id" text PRIMARY KEY NOT NULL,
	"provider" text NOT NULL,
	"model_id" text NOT NULL,
	"image_model_id" text,
	"label" text NOT NULL,
	"tier" text NOT NULL,
	"price_per_second_usd" real NOT NULL,
	"price_note" text,
	"durations" jsonb NOT NULL,
	"resolution" text DEFAULT '720p',
	"aspect_ratios" jsonb NOT NULL,
	"native_audio" boolean DEFAULT false NOT NULL,
	"supports_image_input" boolean DEFAULT false NOT NULL,
	"params" jsonb,
	"enabled" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "provider_usage" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text,
	"run_id" text,
	"provider" text NOT NULL,
	"operation" text NOT NULL,
	"paid" boolean DEFAULT false NOT NULL,
	"cost_usd" real DEFAULT 0 NOT NULL,
	"status" text NOT NULL,
	"detail" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "publish_uploads" (
	"id" text PRIMARY KEY NOT NULL,
	"run_id" text NOT NULL,
	"workspace_id" text NOT NULL,
	"channel_row_id" text NOT NULL,
	"idempotency_key" text NOT NULL,
	"marker" text NOT NULL,
	"status" text NOT NULL,
	"session_url_encrypted" text,
	"session_created_at" timestamp,
	"bytes_sent" bigint DEFAULT 0,
	"total_bytes" bigint,
	"attempts" integer DEFAULT 0 NOT NULL,
	"privacy_status" text,
	"youtube_video_id" text,
	"thumbnail_set" boolean DEFAULT false,
	"last_error_code" text,
	"last_error" text,
	"started_at" timestamp,
	"completed_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "publish_uploads_run_id_unique" UNIQUE("run_id"),
	CONSTRAINT "publish_uploads_idempotency_key_unique" UNIQUE("idempotency_key")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "trend_items" (
	"id" text PRIMARY KEY NOT NULL,
	"scope_key" text NOT NULL,
	"video_type_id" text NOT NULL,
	"platform" text DEFAULT 'youtube' NOT NULL,
	"external_id" text NOT NULL,
	"url" text NOT NULL,
	"title" text NOT NULL,
	"channel_title" text,
	"published_at" timestamp,
	"duration_seconds" real,
	"language" text,
	"thumbnail_url" text,
	"tags" text[],
	"matched_query" text,
	"selection_reason" text,
	"first_seen_at" timestamp DEFAULT now() NOT NULL,
	"last_seen_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "trend_observations" (
	"id" text PRIMARY KEY NOT NULL,
	"trend_item_id" text NOT NULL,
	"scan_id" text,
	"observed_at" timestamp DEFAULT now() NOT NULL,
	"view_count" bigint,
	"like_count" bigint,
	"comment_count" bigint
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "trend_scans" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text,
	"scope_key" text NOT NULL,
	"video_type_id" text NOT NULL,
	"source" text,
	"status" text NOT NULL,
	"queries" jsonb,
	"result_count" integer DEFAULT 0,
	"error_code" text,
	"error_message" text,
	"started_at" timestamp DEFAULT now() NOT NULL,
	"finished_at" timestamp
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "video_performance" (
	"id" text PRIMARY KEY NOT NULL,
	"run_id" text NOT NULL,
	"workspace_id" text NOT NULL,
	"channel_row_id" text NOT NULL,
	"video_type_id" text NOT NULL,
	"version_id" text NOT NULL,
	"youtube_video_id" text NOT NULL,
	"observed_at" timestamp DEFAULT now() NOT NULL,
	"hours_since_publish" real,
	"views" bigint,
	"likes" bigint,
	"comments" bigint,
	"avg_view_percentage" real,
	"avg_view_duration_seconds" real,
	"source" text
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "video_type_assets" (
	"id" text PRIMARY KEY NOT NULL,
	"video_type_id" text NOT NULL,
	"kind" text NOT NULL,
	"file_name" text,
	"storage_path" text NOT NULL,
	"public_url" text NOT NULL,
	"poster_url" text,
	"mime_type" text,
	"size_bytes" bigint,
	"duration_seconds" real,
	"width" integer,
	"height" integer,
	"metadata" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "video_type_versions" (
	"id" text PRIMARY KEY NOT NULL,
	"video_type_id" text NOT NULL,
	"version" integer NOT NULL,
	"status" text NOT NULL,
	"recipe" jsonb NOT NULL,
	"validation" jsonb,
	"change_note" text,
	"based_on_version_id" text,
	"activated_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "video_types" (
	"id" text PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"generator_key" text NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"active_version_id" text,
	"cover_asset_id" text,
	"sample_asset_id" text,
	"sort_order" integer DEFAULT 100,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "video_types_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "content_items" ADD COLUMN IF NOT EXISTS "source" text;--> statement-breakpoint
ALTER TABLE "content_items" ADD COLUMN IF NOT EXISTS "legacy_payload" jsonb;--> statement-breakpoint
ALTER TABLE "youtube_channels" ADD COLUMN IF NOT EXISTS "owner_user_id" text;--> statement-breakpoint
ALTER TABLE "youtube_channels" ADD COLUMN IF NOT EXISTS "custom_url" text;--> statement-breakpoint
ALTER TABLE "youtube_channels" ADD COLUMN IF NOT EXISTS "uploads_playlist_id" text;--> statement-breakpoint
ALTER TABLE "youtube_channels" ADD COLUMN IF NOT EXISTS "setup_step" text DEFAULT 'confirm';--> statement-breakpoint
ALTER TABLE "youtube_channels" ADD COLUMN IF NOT EXISTS "setup_state" jsonb;--> statement-breakpoint
ALTER TABLE "youtube_channels" ADD COLUMN IF NOT EXISTS "setup_completed_at" timestamp;--> statement-breakpoint
ALTER TABLE "youtube_channels" ADD COLUMN IF NOT EXISTS "language" text;--> statement-breakpoint
ALTER TABLE "youtube_channels" ADD COLUMN IF NOT EXISTS "region" text;--> statement-breakpoint
ALTER TABLE "youtube_channels" ADD COLUMN IF NOT EXISTS "timezone" text;--> statement-breakpoint
ALTER TABLE "youtube_channels" ADD COLUMN IF NOT EXISTS "publish_mode" text DEFAULT 'approve_each';--> statement-breakpoint
ALTER TABLE "youtube_channels" ADD COLUMN IF NOT EXISTS "autopublish_paused" boolean DEFAULT false;--> statement-breakpoint
ALTER TABLE "youtube_channels" ADD COLUMN IF NOT EXISTS "paused_at" timestamp;--> statement-breakpoint
ALTER TABLE "youtube_channels" ADD COLUMN IF NOT EXISTS "default_privacy" text DEFAULT 'public';--> statement-breakpoint
ALTER TABLE "youtube_channels" ADD COLUMN IF NOT EXISTS "monetized" boolean DEFAULT false;--> statement-breakpoint
ALTER TABLE "youtube_channels" ADD COLUMN IF NOT EXISTS "monthly_budget_usd" real DEFAULT 30;--> statement-breakpoint
ALTER TABLE "youtube_channels" ADD COLUMN IF NOT EXISTS "per_video_max_usd" real DEFAULT 2.5;--> statement-breakpoint
ALTER TABLE "youtube_channels" ADD COLUMN IF NOT EXISTS "error_code" text;--> statement-breakpoint
ALTER TABLE "youtube_channels" ADD COLUMN IF NOT EXISTS "last_error" text;--> statement-breakpoint
ALTER TABLE "youtube_channels" ADD COLUMN IF NOT EXISTS "last_error_at" timestamp;--> statement-breakpoint
ALTER TABLE "youtube_oauth_connections" ADD COLUMN IF NOT EXISTS "youtube_channel_row_id" text;--> statement-breakpoint
ALTER TABLE "youtube_oauth_connections" ADD COLUMN IF NOT EXISTS "status" text DEFAULT 'active';--> statement-breakpoint
ALTER TABLE "youtube_oauth_connections" ADD COLUMN IF NOT EXISTS "last_refresh_error" text;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "channel_formats" ADD CONSTRAINT "channel_formats_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "channel_formats" ADD CONSTRAINT "channel_formats_channel_row_id_youtube_channels_id_fk" FOREIGN KEY ("channel_row_id") REFERENCES "public"."youtube_channels"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "channel_formats" ADD CONSTRAINT "channel_formats_video_type_id_video_types_id_fk" FOREIGN KEY ("video_type_id") REFERENCES "public"."video_types"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "production_runs" ADD CONSTRAINT "production_runs_video_type_id_video_types_id_fk" FOREIGN KEY ("video_type_id") REFERENCES "public"."video_types"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "production_runs" ADD CONSTRAINT "production_runs_version_id_video_type_versions_id_fk" FOREIGN KEY ("version_id") REFERENCES "public"."video_type_versions"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "provider_jobs" ADD CONSTRAINT "provider_jobs_run_id_production_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."production_runs"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "publish_uploads" ADD CONSTRAINT "publish_uploads_run_id_production_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."production_runs"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "trend_items" ADD CONSTRAINT "trend_items_video_type_id_video_types_id_fk" FOREIGN KEY ("video_type_id") REFERENCES "public"."video_types"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "trend_observations" ADD CONSTRAINT "trend_observations_trend_item_id_trend_items_id_fk" FOREIGN KEY ("trend_item_id") REFERENCES "public"."trend_items"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "trend_scans" ADD CONSTRAINT "trend_scans_video_type_id_video_types_id_fk" FOREIGN KEY ("video_type_id") REFERENCES "public"."video_types"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "video_performance" ADD CONSTRAINT "video_performance_run_id_production_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."production_runs"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "video_type_assets" ADD CONSTRAINT "video_type_assets_video_type_id_video_types_id_fk" FOREIGN KEY ("video_type_id") REFERENCES "public"."video_types"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "video_type_versions" ADD CONSTRAINT "video_type_versions_video_type_id_video_types_id_fk" FOREIGN KEY ("video_type_id") REFERENCES "public"."video_types"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "channel_formats_channel_type_uq" ON "channel_formats" USING btree ("channel_row_id","video_type_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "production_runs_slot_uq" ON "production_runs" USING btree ("channel_format_id","scheduled_for");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "production_runs_status_idx" ON "production_runs" USING btree ("status","next_attempt_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "production_runs_channel_idx" ON "production_runs" USING btree ("channel_row_id","scheduled_for");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "provider_jobs_run_shot_attempt_uq" ON "provider_jobs" USING btree ("run_id","shot_index","attempt");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "provider_usage_day_idx" ON "provider_usage" USING btree ("workspace_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "trend_items_scope_item_uq" ON "trend_items" USING btree ("scope_key","video_type_id","external_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "trend_observations_item_idx" ON "trend_observations" USING btree ("trend_item_id","observed_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "trend_scans_scope_idx" ON "trend_scans" USING btree ("scope_key","video_type_id","started_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "video_performance_run_idx" ON "video_performance" USING btree ("run_id","observed_at");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "video_type_versions_type_version_uq" ON "video_type_versions" USING btree ("video_type_id","version");--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "youtube_oauth_connections" ADD CONSTRAINT "youtube_oauth_connections_youtube_channel_row_id_youtube_channels_id_fk" FOREIGN KEY ("youtube_channel_row_id") REFERENCES "public"."youtube_channels"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "youtube_channels_workspace_channel_uq" ON "youtube_channels" USING btree ("workspace_id","channel_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "youtube_oauth_connections_channel_row_uq" ON "youtube_oauth_connections" USING btree ("youtube_channel_row_id");