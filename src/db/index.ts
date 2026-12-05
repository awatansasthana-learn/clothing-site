import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool, type PoolConfig } from 'pg';
import * as schema from './schema.ts';

export const DATABASE_NOT_CONFIGURED_CODE = 'DATABASE_URL_MISSING' as const;

export class DatabaseNotConfiguredError extends Error {
  readonly code = DATABASE_NOT_CONFIGURED_CODE;
  readonly statusCode = 503;

  constructor(
    message = 'DATABASE_URL is not configured. Add your Neon PostgreSQL connection string to server environment secrets and restart the server.',
  ) {
    super(message);
    this.name = 'DatabaseNotConfiguredError';
  }
}

declare global {
  var _neonPostgresPool: Pool | undefined;
  var _neonPostgresPoolUrl: string | undefined;
  var _neonDrizzleDb: NodePgDatabase<typeof schema> | undefined;
}

export function getDatabaseUrl(): string | null {
  const raw = process.env.DATABASE_URL?.trim();
  if (!raw) return null;
  return raw;
}

export function isDatabaseConfigured(): boolean {
  return getDatabaseUrl() !== null;
}

/**
 * Resolves SSL settings safely for Neon PostgreSQL (and local/CI PostgreSQL URLs).
 * Never logs or exposes the connection string.
 */
export function buildPgPoolConfig(connectionString: string): PoolConfig {
  let useSsl = false;
  let isNeon = false;

  try {
    const parsed = new URL(connectionString);
    const host = parsed.hostname.toLowerCase();
    const sslMode = (parsed.searchParams.get('sslmode') || '').toLowerCase();
    isNeon = host.includes('neon.tech') || host.includes('neon.build');

    if (sslMode === 'disable') {
      useSsl = false;
    } else if (
      isNeon ||
      sslMode === 'require' ||
      sslMode === 'verify-ca' ||
      sslMode === 'verify-full' ||
      sslMode === 'prefer'
    ) {
      useSsl = true;
    }
  } catch {
    useSsl = connectionString.includes('sslmode=require') || connectionString.includes('neon.tech');
  }

  return {
    connectionString,
    // Neon serverless pooler handles large fan-out; keep per-instance pool lean and responsive
    max: isNeon ? 10 : 10,
    idleTimeoutMillis: 20_000,
    connectionTimeoutMillis: 15_000,
    allowExitOnIdle: true,
    ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
  };
}

export function getDatabaseHostSummary(): {
  configured: boolean;
  provider: 'neon-postgresql' | 'postgresql' | 'unconfigured';
  isPooled: boolean;
  sslEnabled: boolean;
} {
  const url = getDatabaseUrl();
  if (!url) {
    return {
      configured: false,
      provider: 'unconfigured',
      isPooled: false,
      sslEnabled: false,
    };
  }
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    const isNeon = host.includes('neon.tech') || host.includes('neon.build');
    const sslMode = (parsed.searchParams.get('sslmode') || '').toLowerCase();
    return {
      configured: true,
      provider: isNeon ? 'neon-postgresql' : 'postgresql',
      isPooled: host.includes('-pooler'),
      sslEnabled: sslMode !== 'disable' && (isNeon || sslMode === 'require'),
    };
  } catch {
    return {
      configured: true,
      provider: 'postgresql',
      isPooled: false,
      sslEnabled: url.includes('sslmode=require'),
    };
  }
}

export function createPool(): Pool {
  const url = getDatabaseUrl();
  if (!url) {
    throw new DatabaseNotConfiguredError();
  }

  if (global._neonPostgresPool && global._neonPostgresPoolUrl === url) {
    return global._neonPostgresPool;
  }

  if (global._neonPostgresPool) {
    void global._neonPostgresPool.end().catch(() => {});
  }

  const pool = new Pool(buildPgPoolConfig(url));
  pool.on('error', (err) => {
    console.error('Unexpected error on idle Neon PostgreSQL pool client:', err.message);
  });

  global._neonPostgresPool = pool;
  global._neonPostgresPoolUrl = url;
  global._neonDrizzleDb = drizzle(pool, { schema });
  return pool;
}

export function getDb(): NodePgDatabase<typeof schema> {
  const url = getDatabaseUrl();
  if (!url) {
    throw new DatabaseNotConfiguredError();
  }
  if (!global._neonDrizzleDb || global._neonPostgresPoolUrl !== url) {
    const pool = createPool();
    global._neonDrizzleDb = drizzle(pool, { schema });
  }
  return global._neonDrizzleDb;
}

/**
 * Lazy proxy around the Drizzle PostgreSQL instance so importing `db` at module
 * load time never crashes the server when `DATABASE_URL` is not yet configured;
 * any actual query attempt raises `DatabaseNotConfiguredError` cleanly.
 */
export const db: NodePgDatabase<typeof schema> = new Proxy(
  {} as NodePgDatabase<typeof schema>,
  {
    get(_target, prop, receiver) {
      const instance = getDb();
      const value = Reflect.get(instance, prop, receiver);
      return typeof value === 'function' ? value.bind(instance) : value;
    },
  },
);

export interface DatabaseHealthReport {
  ok: boolean;
  configured: boolean;
  provider: 'neon-postgresql' | 'postgresql' | 'unconfigured';
  isPooled: boolean;
  sslEnabled: boolean;
  latencyMs?: number;
  postgresVersion?: string;
  tableCount?: number;
  tables?: string[];
  code?: string;
  error?: string;
  checkedAt: string;
}

export async function checkDatabaseHealth(): Promise<DatabaseHealthReport> {
  const summary = getDatabaseHostSummary();
  const checkedAt = new Date().toISOString();

  if (!summary.configured) {
    return {
      ok: false,
      ...summary,
      code: DATABASE_NOT_CONFIGURED_CODE,
      error:
        'DATABASE_URL is not configured. Set your Neon PostgreSQL connection string in server environment secrets (DATABASE_URL) and run database migrations.',
      checkedAt,
    };
  }

  const started = Date.now();
  try {
    const pool = createPool();
    const [pingRes, tablesRes] = await Promise.all([
      pool.query<{ version: string }>('SELECT version() AS version'),
      pool.query<{ table_name: string }>(
        `SELECT table_name
         FROM information_schema.tables
         WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
         ORDER BY table_name`,
      ),
    ]);

    const latencyMs = Date.now() - started;
    const rawVersion = pingRes.rows[0]?.version || 'PostgreSQL';
    const shortVersion = rawVersion.split(',')[0] || rawVersion;
    const tables = tablesRes.rows.map((r) => r.table_name);

    return {
      ok: true,
      ...summary,
      latencyMs,
      postgresVersion: shortVersion,
      tableCount: tables.length,
      tables,
      checkedAt,
    };
  } catch (err: any) {
    return {
      ok: false,
      ...summary,
      latencyMs: Date.now() - started,
      code: 'DATABASE_CONNECTION_ERROR',
      error: err?.message || 'Unable to connect to Neon PostgreSQL database.',
      checkedAt,
    };
  }
}

export async function closePool(): Promise<void> {
  if (global._neonPostgresPool) {
    await global._neonPostgresPool.end();
    global._neonPostgresPool = undefined;
    global._neonPostgresPoolUrl = undefined;
    global._neonDrizzleDb = undefined;
  }
}
