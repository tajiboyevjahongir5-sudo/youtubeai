/**
 * Channel agent schema (migration 0001_channel_agent.sql).
 *
 * Videos are produced by external AI video providers (fal.ai, Google Veo …). Jpilot plans the shots,
 * submits them, downloads the clips and assembles the final MP4 (ffmpeg); it never draws the video itself.
 *
 * Three concepts are stored separately:
 *  - Video type   (video_types + video_type_versions): e.g. "ASMR · kinetik qum". The recipe that
 *                 teaches the generator lives in a versioned JSON document.
 *  - Video topic  (production_runs.selected_idea): e.g. "Uch rangli qumdan spiral naqsh kesish".
 *  - Publish format (recipe.format): e.g. 30-second 9:16 Shorts.
 */
import { pgTable, text, timestamp, boolean, jsonb, integer, real, bigint, uniqueIndex, index } from 'drizzle-orm/pg-core';
import { workspaces, youtubeChannels } from './schema';

export const videoTypes = pgTable('video_types', {
  id: text('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  description: text('description'),
  generatorKey: text('generator_key').notNull(),
  status: text('status').notNull().default('draft'), // draft | active | archived
  activeVersionId: text('active_version_id'),
  coverAssetId: text('cover_asset_id'),
  sampleAssetId: text('sample_asset_id'),
  sortOrder: integer('sort_order').default(100),
  createdBy: text('created_by'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const videoTypeVersions = pgTable('video_type_versions', {
  id: text('id').primaryKey(),
  videoTypeId: text('video_type_id').references(() => videoTypes.id).notNull(),
  version: integer('version').notNull(),
  status: text('status').notNull(), // draft | active | superseded
  recipe: jsonb('recipe').notNull(),
  validation: jsonb('validation'),
  changeNote: text('change_note'),
  basedOnVersionId: text('based_on_version_id'),
  activatedAt: timestamp('activated_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (t) => ({
  typeVersionUq: uniqueIndex('video_type_versions_type_version_uq').on(t.videoTypeId, t.version),
}));

export const videoTypeAssets = pgTable('video_type_assets', {
  id: text('id').primaryKey(),
  videoTypeId: text('video_type_id').references(() => videoTypes.id).notNull(),
  kind: text('kind').notNull(), // sample_video | sample_image | sample_audio | cover
  fileName: text('file_name'),
  storagePath: text('storage_path').notNull(),
  publicUrl: text('public_url').notNull(),
  posterUrl: text('poster_url'),
  mimeType: text('mime_type'),
  sizeBytes: bigint('size_bytes', { mode: 'number' }),
  durationSeconds: real('duration_seconds'),
  width: integer('width'),
  height: integer('height'),
  metadata: jsonb('metadata'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const channelFormats = pgTable('channel_formats', {
  id: text('id').primaryKey(),
  workspaceId: text('workspace_id').references(() => workspaces.id).notNull(),
  channelRowId: text('channel_row_id').references(() => youtubeChannels.id).notNull(),
  videoTypeId: text('video_type_id').references(() => videoTypes.id).notNull(),
  pinnedVersionId: text('pinned_version_id'),
  enabled: boolean('enabled').default(true).notNull(),
  // [{ "weekday": 1..7 (ISO, 1 = Monday), "time": "HH:MM" }] in the channel timezone
  schedule: jsonb('schedule').notNull(),
  privacyStatus: text('privacy_status'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (t) => ({
  channelTypeUq: uniqueIndex('channel_formats_channel_type_uq').on(t.channelRowId, t.videoTypeId),
}));

export const trendScans = pgTable('trend_scans', {
  id: text('id').primaryKey(),
  workspaceId: text('workspace_id'),
  scopeKey: text('scope_key').notNull(), // channel row id or "global"
  videoTypeId: text('video_type_id').references(() => videoTypes.id).notNull(),
  source: text('source'), // youtube_api_key | youtube_oauth
  status: text('status').notNull(), // running | ok | error | skipped
  queries: jsonb('queries'),
  resultCount: integer('result_count').default(0),
  errorCode: text('error_code'),
  errorMessage: text('error_message'),
  startedAt: timestamp('started_at').defaultNow().notNull(),
  finishedAt: timestamp('finished_at'),
}, (t) => ({
  scopeIdx: index('trend_scans_scope_idx').on(t.scopeKey, t.videoTypeId, t.startedAt),
}));

export const trendItems = pgTable('trend_items', {
  id: text('id').primaryKey(),
  scopeKey: text('scope_key').notNull(),
  videoTypeId: text('video_type_id').references(() => videoTypes.id).notNull(),
  platform: text('platform').notNull().default('youtube'),
  externalId: text('external_id').notNull(),
  url: text('url').notNull(),
  title: text('title').notNull(),
  channelTitle: text('channel_title'),
  publishedAt: timestamp('published_at'),
  durationSeconds: real('duration_seconds'),
  language: text('language'),
  thumbnailUrl: text('thumbnail_url'),
  tags: text('tags').array(),
  matchedQuery: text('matched_query'),
  selectionReason: text('selection_reason'),
  firstSeenAt: timestamp('first_seen_at').defaultNow().notNull(),
  lastSeenAt: timestamp('last_seen_at').defaultNow().notNull(),
}, (t) => ({
  scopeItemUq: uniqueIndex('trend_items_scope_item_uq').on(t.scopeKey, t.videoTypeId, t.externalId),
}));

export const trendObservations = pgTable('trend_observations', {
  id: text('id').primaryKey(),
  trendItemId: text('trend_item_id').references(() => trendItems.id).notNull(),
  scanId: text('scan_id'),
  observedAt: timestamp('observed_at').defaultNow().notNull(),
  viewCount: bigint('view_count', { mode: 'number' }),
  likeCount: bigint('like_count', { mode: 'number' }),
  commentCount: bigint('comment_count', { mode: 'number' }),
}, (t) => ({
  itemIdx: index('trend_observations_item_idx').on(t.trendItemId, t.observedAt),
}));

export const productionRuns = pgTable('production_runs', {
  id: text('id').primaryKey(),
  kind: text('kind').notNull(), // test | scheduled | manual | first_preview
  workspaceId: text('workspace_id'),
  channelRowId: text('channel_row_id'),
  channelFormatId: text('channel_format_id'),
  videoTypeId: text('video_type_id').references(() => videoTypes.id).notNull(),
  versionId: text('version_id').references(() => videoTypeVersions.id).notNull(),
  versionNumber: integer('version_number').notNull(),
  scheduledFor: timestamp('scheduled_for'),
  // queued | running | awaiting_approval | ready | publishing | published | failed | rejected | cancelled | completed
  status: text('status').notNull(),
  currentStage: text('current_stage'),
  stages: jsonb('stages').notNull(),
  trend: jsonb('trend'),
  ideas: jsonb('ideas'),
  selectedIdea: jsonb('selected_idea'),
  rationale: text('rationale'),
  script: jsonb('script'),
  render: jsonb('render'),
  qc: jsonb('qc'),
  metadata: jsonb('metadata'),
  approval: jsonb('approval'),
  feedback: jsonb('feedback'),
  youtubeVideoId: text('youtube_video_id'),
  youtubeUrl: text('youtube_url'),
  publishedAt: timestamp('published_at'),
  errorCode: text('error_code'),
  lastError: text('last_error'),
  recoveryAction: text('recovery_action'),
  attempt: integer('attempt').default(0).notNull(),
  nextAttemptAt: timestamp('next_attempt_at'),
  lockedBy: text('locked_by'),
  leaseExpiresAt: timestamp('lease_expires_at'),
  seed: integer('seed').notNull(),
  createdBy: text('created_by'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (t) => ({
  slotUq: uniqueIndex('production_runs_slot_uq').on(t.channelFormatId, t.scheduledFor),
  statusIdx: index('production_runs_status_idx').on(t.status, t.nextAttemptAt),
  channelIdx: index('production_runs_channel_idx').on(t.channelRowId, t.scheduledFor),
}));

export const publishUploads = pgTable('publish_uploads', {
  id: text('id').primaryKey(),
  runId: text('run_id').references(() => productionRuns.id).notNull().unique(),
  workspaceId: text('workspace_id').notNull(),
  channelRowId: text('channel_row_id').notNull(),
  idempotencyKey: text('idempotency_key').notNull().unique(),
  marker: text('marker').notNull(),
  // pending | session_created | uploading | uploaded | failed
  status: text('status').notNull(),
  sessionUrlEncrypted: text('session_url_encrypted'),
  sessionCreatedAt: timestamp('session_created_at'),
  bytesSent: bigint('bytes_sent', { mode: 'number' }).default(0),
  totalBytes: bigint('total_bytes', { mode: 'number' }),
  attempts: integer('attempts').default(0).notNull(),
  privacyStatus: text('privacy_status'),
  youtubeVideoId: text('youtube_video_id'),
  thumbnailSet: boolean('thumbnail_set').default(false),
  lastErrorCode: text('last_error_code'),
  lastError: text('last_error'),
  startedAt: timestamp('started_at'),
  completedAt: timestamp('completed_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const videoPerformance = pgTable('video_performance', {
  id: text('id').primaryKey(),
  runId: text('run_id').references(() => productionRuns.id).notNull(),
  workspaceId: text('workspace_id').notNull(),
  channelRowId: text('channel_row_id').notNull(),
  videoTypeId: text('video_type_id').notNull(),
  versionId: text('version_id').notNull(),
  youtubeVideoId: text('youtube_video_id').notNull(),
  observedAt: timestamp('observed_at').defaultNow().notNull(),
  hoursSincePublish: real('hours_since_publish'),
  views: bigint('views', { mode: 'number' }),
  likes: bigint('likes', { mode: 'number' }),
  comments: bigint('comments', { mode: 'number' }),
  avgViewPercentage: real('avg_view_percentage'),
  avgViewDurationSeconds: real('avg_view_duration_seconds'),
  source: text('source'),
}, (t) => ({
  runIdx: index('video_performance_run_idx').on(t.runId, t.observedAt),
}));

export const providerUsage = pgTable('provider_usage', {
  id: text('id').primaryKey(),
  workspaceId: text('workspace_id'),
  runId: text('run_id'),
  provider: text('provider').notNull(),
  operation: text('operation').notNull(),
  paid: boolean('paid').default(false).notNull(),
  costUsd: real('cost_usd').default(0).notNull(),
  status: text('status').notNull(), // ok | error | blocked
  detail: text('detail'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => ({
  dayIdx: index('provider_usage_day_idx').on(t.workspaceId, t.createdAt),
}));

/**
 * AI video model profiles (admin-editable). Prices are estimates entered by the admin and are used for
 * budget guards before any paid request is sent.
 */
export const providerModels = pgTable('provider_models', {
  id: text('id').primaryKey(),
  provider: text('provider').notNull(), // fal | google_veo | fixture (tests only)
  modelId: text('model_id').notNull(), // e.g. fal-ai/kling-video/v2.5-turbo/pro/text-to-video
  imageModelId: text('image_model_id'), // optional image-to-video endpoint for shot continuity
  label: text('label').notNull(),
  tier: text('tier').notNull(), // economy | premium
  pricePerSecondUsd: real('price_per_second_usd').notNull(),
  priceNote: text('price_note'),
  durations: jsonb('durations').notNull(), // allowed clip lengths in seconds, e.g. [5, 10]
  resolution: text('resolution').default('720p'),
  aspectRatios: jsonb('aspect_ratios').notNull(),
  nativeAudio: boolean('native_audio').default(false).notNull(),
  supportsImageInput: boolean('supports_image_input').default(false).notNull(),
  params: jsonb('params'), // provider-specific request mapping
  enabled: boolean('enabled').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

/** One provider request per shot attempt. The external request id is stored before polling so a worker
 * restart resumes polling instead of paying for the same clip twice. */
export const providerJobs = pgTable('provider_jobs', {
  id: text('id').primaryKey(),
  runId: text('run_id').references(() => productionRuns.id).notNull(),
  shotIndex: integer('shot_index').notNull(),
  attempt: integer('attempt').default(1).notNull(),
  provider: text('provider').notNull(),
  modelProfileId: text('model_profile_id'),
  modelId: text('model_id').notNull(),
  request: jsonb('request'),
  externalRequestId: text('external_request_id'),
  statusUrl: text('status_url'),
  responseUrl: text('response_url'),
  status: text('status').notNull(), // pending | submitted | running | succeeded | failed | blocked
  seconds: real('seconds'),
  costEstimateUsd: real('cost_estimate_usd').default(0).notNull(),
  outputUrl: text('output_url'),
  localPath: text('local_path'),
  errorCode: text('error_code'),
  error: text('error'),
  submittedAt: timestamp('submitted_at'),
  completedAt: timestamp('completed_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (t) => ({
  shotUq: uniqueIndex('provider_jobs_run_shot_attempt_uq').on(t.runId, t.shotIndex, t.attempt),
}));
