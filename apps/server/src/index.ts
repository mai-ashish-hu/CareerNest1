import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import { v4 as uuidv4 } from 'uuid';
import { env } from './config/env';
import logger from './config/logger';
import { connectRedis, disconnectRedis, isRedisAvailable, getRedisClient } from './config/redis';
import { defaultRateLimiter, authenticatedRateLimiter, writeRateLimiter } from './middleware/rateLimit.middleware';
import { AppError } from './utils/errors';
import { sendError } from './utils/response';

// Routes
import authRoutes from './routes/auth.routes';
import tenantRoutes from './routes/tenant.routes';
import companyRoutes from './routes/company.routes';
import driveRoutes from './routes/drive.routes';
import applicationRoutes from './routes/application.routes';
import studentRoutes from './routes/student.routes';
import campusChatRoutes from './routes/campus-chat.routes';
import collegeCampusChatRoutes from './routes/college-campus-chat.routes';
import courseRoutes from './routes/course.routes';
import announcementRoutes from './routes/announcement.routes';
import analyticsRoutes from './routes/analytics.routes';
import adminRoutes from './routes/admin.routes';
import interviewRoutes from './routes/interview.routes';
import interviewSignalRoutes from './routes/interview-signal.routes';
import streamRoutes from './routes/stream.routes';
import storageProxyRoutes from './routes/storage-proxy.routes';
// Jobs
import { registerEmailJobs } from './jobs/emailJob';
import { registerAnalyticsJobs } from './jobs/analyticsJob';
import { registerCascadeDeleteJobs } from './jobs/cascadeDeleteJob';
import { startInterviewReminderScheduler, stopInterviewReminderScheduler } from './jobs/interviewReminderJob';
import { registerCleanupJobs } from './jobs/cleanupJob';
import { registerFreeCoursesJobs } from './jobs/freeCoursesJob';
import { jobQueue } from './jobs/queue';

const app = express();

// Trust proxy headers when running behind a reverse proxy (e.g., nginx, ALB)
app.set('trust proxy', 1);
app.disable('x-powered-by');

// ─── Global Middleware ───
app.use(helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
}));
app.use(cors({
    origin: env.APP_URL,
    credentials: true,
}));
app.use(express.json({ limit: '35mb' }));
app.use(express.urlencoded({ extended: true, limit: '35mb' }));

// Attach a unique request ID to every request and log with pino-http
app.use(pinoHttp({
    logger,
    genReqId: (req) => (req.headers['x-request-id'] as string) || uuidv4(),
    customLogLevel: (_req, res, err) => {
        if (err || res.statusCode >= 500) return 'error';
        if (res.statusCode >= 400) return 'warn';
        return 'info';
    },
    serializers: {
        req(req) {
            return {
                id: req.id,
                method: req.method,
                url: req.url,
                remoteAddress: req.remoteAddress,
            };
        },
        res(res) {
            return { statusCode: res.statusCode };
        },
    },
}));

app.use(defaultRateLimiter);
app.use(authenticatedRateLimiter);
app.use(writeRateLimiter);

// ─── Health Check ───
app.get('/api/v1/health', async (_req, res) => {
    const redisOk = isRedisAvailable();
    let redisLatencyMs: number | null = null;

    if (redisOk) {
        const start = Date.now();
        try {
            await getRedisClient()?.ping();
            redisLatencyMs = Date.now() - start;
        } catch {
            redisLatencyMs = null;
        }
    }

    const status = redisOk ? 'healthy' : 'degraded';

    res.status(redisOk ? 200 : 207).json({
        status,
        version: '1.0.0',
        timestamp: new Date().toISOString(),
        environment: env.NODE_ENV,
        dependencies: {
            redis: {
                status: redisOk ? 'up' : 'down',
                latencyMs: redisLatencyMs,
            },
        },
    });
});

// ─── API Routes ───
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/tenants', tenantRoutes);
app.use('/api/v1/companies', companyRoutes);
app.use('/api/v1/drives', driveRoutes);
app.use('/api/v1/applications', applicationRoutes);
app.use('/api/v1/students', studentRoutes);
app.use('/api/v1/campus-chat', campusChatRoutes);
app.use('/api/v1/college-campus-chat', collegeCampusChatRoutes);
app.use('/api/v1/courses', courseRoutes);
app.use('/api/v1/announcements', announcementRoutes);
app.use('/api/v1/analytics', analyticsRoutes);
app.use('/api/v1/admin', adminRoutes);
app.use('/api/v1/interviews', interviewRoutes);
app.use('/api/v1/interview-signal', interviewSignalRoutes);
app.use('/api/v1/streams', streamRoutes);
app.use('/api/v1/storage', storageProxyRoutes);

// ─── 404 Handler ───
app.use((_req, res) => {
    sendError(res, 404, {
        code: 'NOT_FOUND',
        message: 'The requested endpoint does not exist',
    });
});

// ─── Global Error Handler ───
app.use((err: Error, req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const log = (req as typeof req & { log?: typeof logger }).log ?? logger;

    if (err instanceof AppError) {
        log.warn({ err, code: err.code }, err.message);
        sendError(res, err.statusCode, {
            code: err.code,
            message: err.message,
            details: err.details,
        });
        return;
    }

    log.error({ err }, 'Unhandled error');
    sendError(res, 500, {
        code: 'INTERNAL_ERROR',
        message: env.NODE_ENV === 'production' ? 'An unexpected error occurred' : err.message,
    });
});

function registerBackgroundJobs() {
    registerEmailJobs();
    registerAnalyticsJobs();
    registerCascadeDeleteJobs();
    registerCleanupJobs();
    registerFreeCoursesJobs();
}

function startPeriodicJobScheduler() {
    // Orphaned file cleanup: every 24 hours
    setInterval(() => {
        jobQueue.add('cleanup-orphaned-files', {}).catch((err) => {
            logger.error({ err }, 'Failed to queue cleanup-orphaned-files job');
        });
    }, 24 * 60 * 60 * 1000);

    // Free courses bot: every 6 hours (first run after 5 minutes to let DB warm up)
    setTimeout(() => {
        jobQueue.add('post-free-courses', {}).catch((err) => {
            logger.error({ err }, 'Failed to queue post-free-courses job');
        });
    }, 5 * 60 * 1000);
    setInterval(() => {
        jobQueue.add('post-free-courses', {}).catch((err) => {
            logger.error({ err }, 'Failed to queue post-free-courses job');
        });
    }, 6 * 60 * 60 * 1000);
}

if (env.NODE_ENV === 'test') {
    registerBackgroundJobs();
}

// ─── Start Server ───
if (env.NODE_ENV !== 'test') {
    (async () => {
        // Connect Redis before registering jobs so BullMQ workers are created
        // when Redis is available instead of falling back to in-memory handlers.
        await connectRedis();
        registerBackgroundJobs();
        startInterviewReminderScheduler();
        startPeriodicJobScheduler();

        const server = app.listen(env.PORT, () => {
            logger.info(
                { port: env.PORT, env: env.NODE_ENV },
                'CareerNest API server started'
            );
        });

        // ─── Graceful Shutdown ───
        let isShuttingDown = false;
        const shutdown = async (signal: string) => {
            if (isShuttingDown) return;
            isShuttingDown = true;

            logger.info({ signal }, 'Shutdown signal received');

            // Force exit if shutdown takes too long
            const forceTimer = setTimeout(() => {
                logger.error('Forced shutdown after timeout');
                process.exit(1);
            }, 15_000);
            forceTimer.unref();

            try {
                await new Promise<void>((resolve) => server.close(() => resolve()));
                stopInterviewReminderScheduler();
                await jobQueue.close();
                await disconnectRedis();
                logger.info('Server shut down gracefully');
            } catch (err) {
                logger.error({ err }, 'Error during shutdown');
            }
            process.exit(0);
        };

        process.on('SIGTERM', () => shutdown('SIGTERM'));
        process.on('SIGINT', () => shutdown('SIGINT'));

        process.on('unhandledRejection', (reason) => {
            logger.error({ reason }, 'Unhandled Promise Rejection');
        });
        process.on('uncaughtException', (error) => {
            logger.error({ error }, 'Uncaught Exception — shutting down');
            shutdown('uncaughtException');
        });
    })();
}

export default app;
