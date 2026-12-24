export interface CloudflareEnv {
  DB: import('@cloudflare/workers-types').D1Database;
  REIS_KAMER: import('@cloudflare/workers-types').DurableObjectNamespace;
  RATE_LIMITER: import('@cloudflare/workers-types').DurableObjectNamespace;
  NEXT_INC_CACHE_R2_BUCKET?: import('@cloudflare/workers-types').R2Bucket;
  ASSETS?: { fetch: (request: Request) => Promise<Response> };
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  ORS_API_KEY?: string;
  OSRM_BASE_URL?: string;
  RESEND_API_KEY?: string;
  RESEND_FROM?: string;
  LIVEKIT_API_KEY?: string;
  LIVEKIT_API_SECRET?: string;
  NEXT_PUBLIC_LIVEKIT_URL?: string;
  NEXT_PUBLIC_SITE_URL?: string;
  BELLEN_UIT?: string;
  TOKEN_ENC_KEY?: string;
  CRON_SECRET?: string;
  [key: string]: unknown;
}
