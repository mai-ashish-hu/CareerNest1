import crypto from 'crypto';
import { databases } from '../config/appwrite';
import { env } from '../config/env';
import { Query } from 'node-appwrite';
import { campusChatService } from './campus-chat.service';
import { scrapeFreeCourses, type ScrapedCourse } from '../utils/courseScraper';
import { buildCourseLink } from '../utils/affiliate';
import { getRedisClient, isRedisAvailable } from '../config/redis';

const DEDUP_REDIS_KEY = `${env.REDIS_KEY_PREFIX}bot:posted_courses`;
const DEDUP_REDIS_TTL_SECONDS = 60 * 60 * 24 * 30;
const RUN_LOCK_REDIS_KEY = `${env.REDIS_KEY_PREFIX}bot:free_courses_run_lock`;
const RUN_LOCK_TTL_SECONDS = 60 * 10;

let inProcessRunLock = false;

function hashUrl(url: string): string {
    return crypto.createHash('sha256').update(url).digest('hex');
}

async function wasAlreadyPosted(courseUrl: string): Promise<boolean> {
    if (!isRedisAvailable()) return false;
    const client = getRedisClient();
    if (!client) return false;
    const hash = hashUrl(courseUrl);
    const result = await client.sismember(DEDUP_REDIS_KEY, hash);
    return result === 1;
}

async function markAsPosted(courseUrl: string): Promise<void> {
    if (!isRedisAvailable()) return;
    const client = getRedisClient();
    if (!client) return;
    const hash = hashUrl(courseUrl);
    await client.sadd(DEDUP_REDIS_KEY, hash);
    await client.expire(DEDUP_REDIS_KEY, DEDUP_REDIS_TTL_SECONDS);
}

async function acquireRunLock(): Promise<string | null> {
    if (!isRedisAvailable()) {
        if (inProcessRunLock) return null;
        inProcessRunLock = true;
        return 'in-process-lock';
    }

    const client = getRedisClient();
    if (!client) {
        if (inProcessRunLock) return null;
        inProcessRunLock = true;
        return 'in-process-lock';
    }

    const token = crypto.randomUUID();
    const result = await client.set(RUN_LOCK_REDIS_KEY, token, 'EX', RUN_LOCK_TTL_SECONDS, 'NX');
    return result === 'OK' ? token : null;
}

async function releaseRunLock(token: string | null): Promise<void> {
    if (!token) return;

    if (token === 'in-process-lock') {
        inProcessRunLock = false;
        return;
    }

    if (!isRedisAvailable()) return;
    const client = getRedisClient();
    if (!client) return;

    const currentToken = await client.get(RUN_LOCK_REDIS_KEY);
    if (currentToken === token) {
        await client.del(RUN_LOCK_REDIS_KEY);
    }
}

function formatCourseMessage(course: ScrapedCourse): string {
    const enrollLink = buildCourseLink(course.courseUrl, course.platform);
    return [
        'Free Course Available',
        '',
        `Title: ${course.title}`,
        `Platform: ${course.platform}`,
        `Rating: ${course.rating}`,
        '',
        `Original Price: ${course.originalPrice}`,
        'Now: FREE',
        '',
        'Enroll Now:',
        enrollLink,
        '',
        'Shared by CareerNest',
    ].join('\n');
}

async function listAllTenantIds(): Promise<string[]> {
    try {
        const result = await databases.listDocuments(
            env.APPWRITE_DATABASE_ID,
            env.COLLECTION_TENANTS,
            [Query.limit(500), Query.orderAsc('$createdAt')],
        );
        return result.documents.map((doc) => String((doc as Record<string, any>).$id || ''));
    } catch (error) {
        console.error('[FreeCoursesService] Failed to list tenants:', error);
        return [];
    }
}

export async function postFreeCoursesToAllTenants(): Promise<void> {
    const runLockToken = await acquireRunLock();
    if (!runLockToken) {
        console.log('[FreeCoursesService] Another run is already in progress, skipping overlap');
        return;
    }

    try {
        console.log('[FreeCoursesService] Starting free courses posting run');

        const courses = await scrapeFreeCourses();
        if (courses.length === 0) {
            console.log('[FreeCoursesService] No courses fetched this run');
            return;
        }

        const tenantIds = await listAllTenantIds();
        if (tenantIds.length === 0) {
            console.log('[FreeCoursesService] No tenants found');
            return;
        }

        console.log(`[FreeCoursesService] Posting ${courses.length} courses to ${tenantIds.length} tenants`);

        for (const course of courses) {
            if (!course.courseUrl || !course.title) continue;

            const alreadyPosted = await wasAlreadyPosted(course.courseUrl);
            if (alreadyPosted) {
                console.log(`[FreeCoursesService] Skipping duplicate: ${course.title}`);
                continue;
            }

            const body = formatCourseMessage(course);

            for (const tenantId of tenantIds) {
                try {
                    const channelId = await campusChatService.getOrCreateCoursesChannel(tenantId);
                    if (!channelId) continue;
                    await campusChatService.postBotMessage(tenantId, channelId, body);
                } catch (error) {
                    console.error(`[FreeCoursesService] Failed to post to tenant ${tenantId}:`, error);
                }
            }

            await markAsPosted(course.courseUrl);
            console.log(`[FreeCoursesService] Posted: ${course.title}`);
        }
    } finally {
        await releaseRunLock(runLockToken);
    }
}
