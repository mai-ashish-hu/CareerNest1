import type { Request } from 'express';
import rateLimit from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';

type AuthenticatedPayload = {
    userId: string | null;
    role: string | null;
};

function getAuthenticatedPayload(req: Request): AuthenticatedPayload {
    const authHeader = req.headers.authorization;
    const bearerToken = authHeader?.startsWith('Bearer ')
        ? authHeader.slice('Bearer '.length).trim()
        : '';
    const token = bearerToken;
    if (!token) {
        return { userId: null, role: null };
    }

    try {
        const decoded = jwt.verify(token, env.JWT_SECRET) as { userId?: string; role?: string };
        return {
            userId: decoded.userId || null,
            role: decoded.role || null,
        };
    } catch {
        return { userId: null, role: null };
    }
}

/**
 * Default rate limiter for all API routes (per IP)
 */
export const defaultRateLimiter = rateLimit({
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    max: env.RATE_LIMIT_MAX_REQUESTS,
    message: {
        success: false,
        error: {
            code: 'RATE_LIMIT_EXCEEDED',
            message: 'Too many requests from this IP, please try again later.',
        },
    },
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => {
        if (req.path.startsWith('/api/v1/auth')) return true;
        return Boolean(getAuthenticatedPayload(req).userId);
    },
});

/**
 * Stricter rate limiter for auth routes (login attempts, per IP)
 */
export const authRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // 100 login attempts per 15 min
    message: {
        success: false,
        error: {
            code: 'RATE_LIMIT_EXCEEDED',
            message: 'Too many login attempts. Please try again in 15 minutes.',
        },
    },
    standardHeaders: true,
    legacyHeaders: false,
});

/**
 * Per-user rate limiter for authenticated routes.
 * Uses user ID from JWT (req.user.$id) as the key instead of IP.
 * This prevents a single authenticated user from flooding endpoints
 * even if they share an IP with other users.
 */
export const authenticatedRateLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 60, // 60 requests per minute per user
    keyGenerator: (req) => {
        const auth = getAuthenticatedPayload(req);
        // Use authenticated user ID if available, fall back to IP
        return (req as any).user?.$id || auth.userId || req.ip || 'unknown';
    },
    message: {
        success: false,
        error: {
            code: 'RATE_LIMIT_EXCEEDED',
            message: 'Too many requests. Please slow down.',
        },
    },
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => {
        if (req.path.startsWith('/api/v1/auth')) return true;
        const auth = getAuthenticatedPayload(req);
        if (!auth.userId) return true;
        // Don't rate limit super admins
        return (req as any).user?.role === 'super_admin' || auth.role === 'super_admin';
    },
});

/**
 * Stricter per-user rate limiter for write operations (POST/PATCH/DELETE).
 * Prevents abuse of create/update/delete endpoints.
 */
export const writeRateLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 20, // 20 write operations per minute per user
    keyGenerator: (req) => {
        const auth = getAuthenticatedPayload(req);
        return (req as any).user?.$id || auth.userId || req.ip || 'unknown';
    },
    message: {
        success: false,
        error: {
            code: 'RATE_LIMIT_EXCEEDED',
            message: 'Too many write operations. Please slow down.',
        },
    },
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => {
        if (req.path.startsWith('/api/v1/auth')) return true;
        if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase())) return true;
        const auth = getAuthenticatedPayload(req);
        if (!auth.userId) return true;
        return (req as any).user?.role === 'super_admin' || auth.role === 'super_admin';
    },
});
