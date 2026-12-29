import { Redis } from '@upstash/redis';
import { Ratelimit } from '@upstash/ratelimit';
import { errorJson } from './http.js';

const DASHBOARD_CACHE_TTL_SEC = 300; // 5 minutes
const EXPORT_CACHE_TTL_SEC = 3600;   // 1 hour
const KEY_INDEX_TTL_SEC = 600;       // 10 minutes

let redisInstance = null;
let limiters = null;

export function isRedisConfigured() {
  return Boolean(
    process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
  );
}

export function getRedis() {
  if (!isRedisConfigured()) return null;
  if (!redisInstance) {
    redisInstance = new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL,
      token: process.env.UPSTASH_REDIS_REST_TOKEN,
    });
  }
  return redisInstance;
}

function getLimiters() {
  const redis = getRedis();
  if (!redis) return null;
  if (!limiters) {
    limiters = {
      read: new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(60, '1 m'),
        prefix: 'ut:rl:read',
        analytics: false,
      }),
      write: new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(20, '1 m'),
        prefix: 'ut:rl:write',
        analytics: false,
      }),
      auth: new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(5, '1 m'),
        prefix: 'ut:rl:auth',
        analytics: false,
      }),
    };
  }
  return limiters;
}

/**
 * Checks sliding-window rate limit for 'read' | 'write' | 'auth'.
 * Returns { allowed: true, headers } or { allowed: false, response }.
 */
export async function checkRateLimit(bucket, identifier) {
  const all = getLimiters();
  if (!all || !all[bucket]) {
    return { allowed: true, headers: {} };
  }

  try {
    const result = await all[bucket].limit(String(identifier || 'anon'));
    const retryAfterSec = Math.max(1, Math.ceil((result.reset - Date.now()) / 1000));
    const rlHeaders = {
      'X-RateLimit-Limit': String(result.limit),
      'X-RateLimit-Remaining': String(result.remaining),
      'X-RateLimit-Reset': String(result.reset),
    };

    if (!result.success) {
      return {
        allowed: false,
        response: errorJson(
          `Too many requests. Please try again in ${retryAfterSec}s.`,
          429,
          { retryAfter: retryAfterSec },
          { ...rlHeaders, 'Retry-After': String(retryAfterSec) }
        ),
      };
    }

    return { allowed: true, headers: rlHeaders };
  } catch (err) {
    // Fail open if Redis experiences a transient outage so users aren't locked out
    console.error('Rate limit check error (failing open):', err);
    return { allowed: true, headers: {} };
  }
}

export function dashboardCacheKey(userId, dateKey, range) {
  return `ut:dash:${userId}:${dateKey}:${range}`;
}

function userCacheIndexKey(userId) {
  return `ut:dashkeys:${userId}`;
}

export async function getCachedDashboard(userId, dateKey, range) {
  const redis = getRedis();
  if (!redis) return null;
  try {
    return await redis.get(dashboardCacheKey(userId, dateKey, range));
  } catch (err) {
    console.error('Redis GET dashboard error:', err);
    return null;
  }
}

export async function setCachedDashboard(userId, dateKey, range, payload) {
  const redis = getRedis();
  if (!redis) return;
  const key = dashboardCacheKey(userId, dateKey, range);
  const indexKey = userCacheIndexKey(userId);
  try {
    const pipeline = redis.pipeline();
    pipeline.set(key, payload, { ex: DASHBOARD_CACHE_TTL_SEC });
    pipeline.sadd(indexKey, key);
    pipeline.expire(indexKey, KEY_INDEX_TTL_SEC);
    await pipeline.exec();
  } catch (err) {
    console.error('Redis SET dashboard error:', err);
  }
}

/**
 * O(k) targeted invalidation using a per-user Redis Set — never uses KEYS *.
 */
export async function invalidateUserDashboardCache(userId) {
  const redis = getRedis();
  if (!redis || !userId) return;
  const indexKey = userCacheIndexKey(userId);
  try {
    const keys = await redis.smembers(indexKey);
    const pipeline = redis.pipeline();
    if (Array.isArray(keys) && keys.length > 0) {
      pipeline.del(...keys);
    }
    pipeline.del(indexKey);
    await pipeline.exec();
  } catch (err) {
    console.error('Redis cache invalidation error:', err);
  }
}

export async function setExportJobResult(jobId, data) {
  const redis = getRedis();
  if (!redis) return;
  try {
    await redis.set(`ut:export:${jobId}`, data, { ex: EXPORT_CACHE_TTL_SEC });
  } catch (err) {
    console.error('Redis SET export job error:', err);
  }
}

export async function getExportJobResult(jobId) {
  const redis = getRedis();
  if (!redis) return null;
  try {
    return await redis.get(`ut:export:${jobId}`);
  } catch (err) {
    console.error('Redis GET export job error:', err);
    return null;
  }
}

export async function pingRedis() {
  const redis = getRedis();
  if (!redis) return 'not_configured';
  try {
    const res = await redis.ping();
    return res === 'PONG' ? 'connected' : 'disconnected';
  } catch (err) {
    console.error('Redis PING error:', err);
    return 'disconnected';
  }
}
