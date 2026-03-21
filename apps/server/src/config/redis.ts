import Redis from 'ioredis';
import { env } from './env';

/**
 * Redis client singleton for caching and job queue backing.
 * Gracefully degrades — the app continues to work if Redis is unavailable,
 * with caching and job queue features disabled.
 */

let redis: Redis | null = null;
let redisAvailable = false;

function createRedisClient(): Redis {
    const client = new Redis(env.REDIS_URL, {
        maxRetriesPerRequest: null, // Required by BullMQ
        enableReadyCheck: true,
        retryStrategy(times) {
            if (times > 10) {
                console.error('[Redis] Max retries reached, giving up reconnection');
                return null;
            }
            return Math.min(times * 200, 5000);
        },
        lazyConnect: true,
    });

    client.on('connect', () => {
        redisAvailable = true;
        console.log('[Redis] Connected successfully');
    });

    client.on('ready', () => {
        redisAvailable = true;
    });

    client.on('error', (err) => {
        redisAvailable = false;
        console.error('[Redis] Connection error:', err.message);
    });

    client.on('close', () => {
        redisAvailable = false;
    });

    return client;
}

export function getRedisClient(): Redis | null {
    if (!env.REDIS_URL) return null;

    if (!redis) {
        redis = createRedisClient();
    }
    return redis;
}

export async function connectRedis(): Promise<void> {
    const client = getRedisClient();
    if (!client) {
        console.log('[Redis] No REDIS_URL configured, running without Redis');
        return;
    }

    try {
        await client.connect();
    } catch (err) {
        console.error(
            '[Redis] Failed to connect (app will continue without Redis):',
            (err as Error).message,
        );
    }
}

export async function disconnectRedis(): Promise<void> {
    if (redis) {
        try {
            await redis.quit();
        } catch {
            redis.disconnect();
        }
        redis = null;
        redisAvailable = false;
    }
}

export function isRedisAvailable(): boolean {
    return redisAvailable;
}

export function createRedisConnection(): Redis | null {
    if (!env.REDIS_URL) return null;
    return new Redis(env.REDIS_URL, {
        maxRetriesPerRequest: null,
        enableReadyCheck: true,
    });
}
