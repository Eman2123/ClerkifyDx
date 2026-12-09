import type { ClientRateLimitInfo, Options, Store } from "express-rate-limit";
import { exec, queryOne } from "./db.js";

/**
 * Rate-limit counters kept in Postgres. On Vercel every request can land on a different serverless instance,
 * so the default in-memory store would give each instance its own counter and the limits would barely apply.
 */
export class PgStore implements Store {
  private windowMs = 60_000;
  constructor(private ns: string) {}
  init(options: Options) { this.windowMs = options.windowMs; }

  async increment(key: string): Promise<ClientRateLimitInfo> {
    const now = Date.now();
    const row = await queryOne<{ hits: number; reset_at: number }>(
      `INSERT INTO rate_limits (key, hits, reset_at) VALUES ($1, 1, $2)
       ON CONFLICT (key) DO UPDATE SET
         hits = CASE WHEN rate_limits.reset_at <= $3 THEN 1 ELSE rate_limits.hits + 1 END,
         reset_at = CASE WHEN rate_limits.reset_at <= $3 THEN $2 ELSE rate_limits.reset_at END
       RETURNING hits, reset_at`,
      [this.ns + key, now + this.windowMs, now],
    );
    if (Math.random() < 0.01) exec("DELETE FROM rate_limits WHERE reset_at < $1", [now]).catch(() => {});
    return { totalHits: Number(row?.hits ?? 1), resetTime: new Date(Number(row?.reset_at ?? now + this.windowMs)) };
  }
  async decrement(key: string) { await exec("UPDATE rate_limits SET hits = GREATEST(hits - 1, 0) WHERE key = $1", [this.ns + key]); }
  async resetKey(key: string) { await exec("DELETE FROM rate_limits WHERE key = $1", [this.ns + key]); }
}
