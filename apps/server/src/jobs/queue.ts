import { Queue, Worker, Job } from 'bullmq';
import { env } from '../config/env';
import { isRedisAvailable } from '../config/redis';

/**
 * BullMQ-backed job queue with in-memory fallback.
 * Maintains the same register()/add() API as the previous in-memory queue
 * so existing callers require no changes.
 *
 * BullMQ bundles its own ioredis, so we pass plain connection options rather
 * than an ioredis instance to avoid type/version conflicts.
 */

type JobHandler = (data: unknown) => Promise<void>;

/**
 * Build BullMQ-compatible connection options from REDIS_URL.
 * BullMQ constructs its own internal ioredis client from these options.
 */
function makeBullMQConnection() {
    const url = new URL(env.REDIS_URL);
    return {
        host: url.hostname || '127.0.0.1',
        port: parseInt(url.port || '6379', 10),
        password: url.password || undefined,
        db: url.pathname ? parseInt(url.pathname.slice(1) || '0', 10) : 0,
        maxRetriesPerRequest: null as null, // required by BullMQ
        enableReadyCheck: true,
    };
}

// One BullMQ Queue + Worker pair per job name; created lazily when handlers register.
const queues = new Map<string, Queue>();
const workers = new Map<string, Worker>();

// In-memory fallback used when Redis is unavailable.
const memHandlers = new Map<string, JobHandler>();
let memProcessing = false;
const memQueue: Array<{ name: string; data: unknown }> = [];

async function processMemQueue(): Promise<void> {
    if (memProcessing) return;
    memProcessing = true;
    while (memQueue.length > 0) {
        const job = memQueue.shift()!;
        const handler = memHandlers.get(job.name);
        if (!handler) {
            console.error(`[JobQueue] No handler for job: ${job.name}`);
            continue;
        }
        try {
            await handler(job.data);
        } catch (err) {
            console.error(`[JobQueue] In-memory job failed: ${job.name}`, err);
        }
    }
    memProcessing = false;
}

function getOrCreateQueue(jobName: string): Queue | null {
    if (!isRedisAvailable()) return null;
    if (queues.has(jobName)) return queues.get(jobName)!;

    const queue = new Queue(jobName, {
        connection: makeBullMQConnection(),
        defaultJobOptions: {
            attempts: 3,
            backoff: { type: 'exponential', delay: 2000 },
            removeOnComplete: 100,
            removeOnFail: 200,
        },
    });

    queue.on('error', (err) => {
        console.error(`[JobQueue] Queue error (${jobName}):`, err.message);
    });

    queues.set(jobName, queue);
    return queue;
}

const jobQueueImpl = {
    /**
     * Register a handler for a named job type.
     * Creates a BullMQ Worker if Redis is available; otherwise stores for in-memory processing.
     */
    register(jobName: string, handler: JobHandler): void {
        memHandlers.set(jobName, handler);

        if (!isRedisAvailable()) {
            console.log(`[JobQueue] Registered (in-memory): ${jobName}`);
            return;
        }

        const worker = new Worker(
            jobName,
            async (job: Job) => {
                await handler(job.data as unknown);
            },
            {
                connection: makeBullMQConnection(),
                concurrency: 5,
            }
        );

        worker.on('completed', (job) => {
            console.log(`[JobQueue] Completed: ${jobName} (${job.id})`);
        });

        worker.on('failed', (job, err) => {
            console.error(`[JobQueue] Failed: ${jobName} (${job?.id})`, err.message);
        });

        workers.set(jobName, worker);
        console.log(`[JobQueue] Registered (BullMQ): ${jobName}`);
    },

    /**
     * Add a job to the queue.
     * Falls back to in-process execution if Redis is unavailable.
     */
    async add(jobName: string, data: unknown): Promise<void> {
        const queue = getOrCreateQueue(jobName);

        if (queue) {
            try {
                await queue.add(jobName, data);
                return;
            } catch (err) {
                console.error(`[JobQueue] Failed to enqueue via BullMQ, falling back: ${jobName}`, err);
            }
        }

        memQueue.push({ name: jobName, data });
        processMemQueue().catch((err) => {
            console.error('[JobQueue] In-memory queue error:', err);
        });
    },

    /**
     * Gracefully close all BullMQ queues and workers.
     * Call during application shutdown.
     */
    async close(): Promise<void> {
        const closes: Promise<void>[] = [];
        for (const worker of workers.values()) closes.push(worker.close());
        for (const queue of queues.values()) closes.push(queue.close());
        await Promise.allSettled(closes);
        workers.clear();
        queues.clear();
    },
};

export const jobQueue = jobQueueImpl;
