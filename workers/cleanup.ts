export async function runCleanup(env: any): Promise<{ trips: number; caches: number }> {
  const db = env?.DB;
  if (!db) return { trips: 0, caches: 0 };
  const now = new Date().toISOString();
  let trips = 0;
  let caches = 0;

  for (let i = 0; i < 5; i += 1) {
    const res = await db
      .prepare("DELETE FROM trips WHERE id IN (SELECT id FROM trips WHERE expires_at IS NOT NULL AND expires_at < ? LIMIT 100)")
      .bind(now)
      .run();
    const changed = Number(res?.meta?.changes || 0);
    trips += changed;
    if (changed < 100) break;
  }

  for (let i = 0; i < 5; i += 1) {
    const media = await db
      .prepare("DELETE FROM media_cache WHERE cache_key IN (SELECT cache_key FROM media_cache WHERE expires_at < ? LIMIT 200)")
      .bind(now)
      .run();
    const geo = await db
      .prepare("DELETE FROM geo_cache WHERE query_key IN (SELECT query_key FROM geo_cache WHERE expires_at < ? LIMIT 200)")
      .bind(now)
      .run();
    const changed = Number(media?.meta?.changes || 0) + Number(geo?.meta?.changes || 0);
    caches += changed;
    if (changed === 0) break;
  }

  return { trips, caches };
}
