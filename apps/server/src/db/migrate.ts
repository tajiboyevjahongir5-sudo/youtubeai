/**
 * Minimal, transparent migration runner for the SQL files in apps/server/drizzle.
 *
 * - Files are applied in the order of drizzle/meta/_journal.json (compatible with `drizzle-kit generate`).
 * - Every migration runs inside its own transaction and is recorded in jpilot_schema_migrations.
 * - A Postgres advisory lock prevents two server instances from migrating at the same time.
 * - All shipped migrations are idempotent, so databases created earlier with `drizzle-kit push`
 *   keep their data.
 *
 * CLI: `pnpm db:migrate`.
 */
import fs from 'fs';
import path from 'path';
import type { Pool, PoolClient } from 'pg';

const MIGRATION_LOCK_ID = 727001;

export function resolveMigrationsDir(): string {
  const candidates = [
    path.resolve(__dirname, '../../drizzle'),
    path.resolve(process.cwd(), 'drizzle'),
    path.resolve(process.cwd(), 'apps/server/drizzle'),
  ];
  const found = candidates.find((dir) => fs.existsSync(path.join(dir, 'meta', '_journal.json')));
  if (!found) throw new Error(`Migratsiya papkasi topilmadi (${candidates.join(', ')})`);
  return found;
}

export interface MigrationResult {
  applied: string[];
  skipped: string[];
}

export async function runMigrations(pool: Pool, log: (msg: string) => void = console.log): Promise<MigrationResult> {
  const dir = resolveMigrationsDir();
  const journal = JSON.parse(fs.readFileSync(path.join(dir, 'meta', '_journal.json'), 'utf-8'));
  const entries: Array<{ idx: number; tag: string }> = journal.entries || [];
  const client: PoolClient = await pool.connect();
  const result: MigrationResult = { applied: [], skipped: [] };
  try {
    await client.query('SELECT pg_advisory_lock($1)', [MIGRATION_LOCK_ID]);
    await client.query(`CREATE TABLE IF NOT EXISTS jpilot_schema_migrations (
      tag text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    )`);
    const done = new Set((await client.query('SELECT tag FROM jpilot_schema_migrations')).rows.map((r) => r.tag));
    for (const entry of entries.sort((a, b) => a.idx - b.idx)) {
      if (done.has(entry.tag)) {
        result.skipped.push(entry.tag);
        continue;
      }
      const sql = fs.readFileSync(path.join(dir, `${entry.tag}.sql`), 'utf-8');
      const statements = sql.split('--> statement-breakpoint').map((s) => s.trim()).filter(Boolean);
      await client.query('BEGIN');
      try {
        for (const stmt of statements) await client.query(stmt);
        await client.query('INSERT INTO jpilot_schema_migrations(tag) VALUES ($1)', [entry.tag]);
        await client.query('COMMIT');
        result.applied.push(entry.tag);
        log(`✅ [Migrate] ${entry.tag} qo'llandi (${statements.length} ta buyruq)`);
      } catch (err) {
        await client.query('ROLLBACK');
        throw new Error(`Migratsiya ${entry.tag} xatosi: ${(err as Error).message}`);
      }
    }
    return result;
  } finally {
    try { await client.query('SELECT pg_advisory_unlock($1)', [MIGRATION_LOCK_ID]); } catch { /* ignore */ }
    client.release();
  }
}

/** Records a one-off data step (e.g. legacy JSON import) in the same migrations table. */
export async function hasDataStep(pool: Pool, tag: string): Promise<boolean> {
  const r = await pool.query('SELECT 1 FROM jpilot_schema_migrations WHERE tag = $1', [tag]);
  return (r.rowCount || 0) > 0;
}

export async function markDataStep(pool: Pool, tag: string): Promise<void> {
  await pool.query('INSERT INTO jpilot_schema_migrations(tag) VALUES ($1) ON CONFLICT DO NOTHING', [tag]);
}

if (require.main === module) {
  (async () => {
    const { pool } = await import('./index');
    try {
      const res = await runMigrations(pool);
      console.log(`Migratsiyalar: ${res.applied.length} ta yangi, ${res.skipped.length} ta avval qo'llangan.`);
      await pool.end();
      process.exit(0);
    } catch (err) {
      console.error('❌ Migratsiya muvaffaqiyatsiz:', (err as Error).message);
      await pool.end();
      process.exit(1);
    }
  })();
}
