import { getCloudflareContext } from '@opennextjs/cloudflare';
import type { CloudflareEnv } from '@/cloudflare-env';

export type D1Value = string | number | null;

export interface D1PreparedStatementLike {
  bind(...values: D1Value[]): D1PreparedStatementLike;
  first<T = Record<string, unknown>>(column?: string): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<{ success: boolean; meta?: unknown }>;
}

export interface D1DatabaseLike {
  prepare(query: string): D1PreparedStatementLike;
  batch<T = Record<string, unknown>>(statements: D1PreparedStatementLike[]): Promise<Array<{ results: T[]; success: boolean }>>;
}

export function getCloudflareEnv(): CloudflareEnv {
  const context = getCloudflareContext();
  return context.env as unknown as CloudflareEnv;
}

export function getD1(): D1DatabaseLike {
  const env = getCloudflareEnv();
  const db = env.DB as unknown as D1DatabaseLike | undefined;
  if (!db) {
    throw new Error('D1-binding "DB" ontbreekt. Gebruik wrangler dev/preview of initOpenNextCloudflareForDev().');
  }
  return db;
}

export function getOptionalEnv(): Partial<CloudflareEnv> {
  try {
    return getCloudflareEnv();
  } catch {
    return {};
  }
}

export function envValue(key: keyof CloudflareEnv | string): string {
  const fromBinding = getOptionalEnv()[key];
  if (typeof fromBinding === 'string') return fromBinding;
  return process.env[key as string] || '';
}
