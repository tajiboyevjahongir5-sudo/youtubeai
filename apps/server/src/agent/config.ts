import fs from 'fs';
import path from 'path';

/** Durable data directory (Railway volume via DATA_PATH; otherwise ./data like the legacy services). */
export function dataDir(): string {
  return process.env.DATA_PATH || path.resolve(process.cwd(), 'data');
}

export function mediaDir(): string {
  const dir = process.env.MEDIA_DIR || path.join(dataDir(), 'agent-media');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

/** Public URL prefix under which mediaDir() is served. */
export const MEDIA_URL_PREFIX = '/media/agent';

export function mediaUrl(absPath: string): string {
  const rel = path.relative(mediaDir(), absPath).split(path.sep).join('/');
  return `${MEDIA_URL_PREFIX}/${rel}`;
}

export function runDir(runId: string): string {
  const dir = path.join(mediaDir(), 'runs', runId);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export const bins = {
  ffmpeg: () => process.env.FFMPEG_BIN || 'ffmpeg',
  ffprobe: () => process.env.FFPROBE_BIN || 'ffprobe',
  python: () => process.env.PYTHON_BIN || (process.platform === 'win32' ? 'python' : 'python3'),
  edgeTts: () => process.env.EDGE_TTS_BIN || 'edge-tts',
};

export function analysisScript(): string {
  const candidates = [
    path.resolve(__dirname, '../../scripts/agent/media_analysis.py'),
    path.resolve(process.cwd(), 'scripts/agent/media_analysis.py'),
    path.resolve(process.cwd(), 'apps/server/scripts/agent/media_analysis.py'),
  ];
  return candidates.find((p) => fs.existsSync(p)) || candidates[0];
}

export const limits = {
  /** Hard global cap for paid generation per UTC day (all workspaces). */
  dailyBudgetUsd: () => Number(process.env.AGENT_DAILY_BUDGET_USD || 20),
  /** Budget for admin test renders (per test run). */
  testRunBudgetUsd: () => Number(process.env.AGENT_TEST_RUN_BUDGET_USD || 3),
  maxShotAttempts: () => Number(process.env.AGENT_MAX_SHOT_ATTEMPTS || 2),
  maxStageAttempts: () => Number(process.env.AGENT_MAX_STAGE_ATTEMPTS || 4),
  providerPollTimeoutMs: () => Number(process.env.AGENT_PROVIDER_TIMEOUT_MS || 15 * 60 * 1000),
  /** Production starts this long before the scheduled slot. */
  productionLeadMs: () => Number(process.env.AGENT_PRODUCTION_LEAD_HOURS || 6) * 3600 * 1000,
  scheduleHorizonMs: () => Number(process.env.AGENT_SCHEDULE_HORIZON_DAYS || 7) * 86400 * 1000,
};

/** The fixture provider renders labelled test-pattern clips for automated tests. Never in production. */
export function fixtureProviderEnabled(): boolean {
  return process.env.NODE_ENV !== 'production' && process.env.AGENT_ENABLE_FIXTURE_PROVIDER === 'true';
}
