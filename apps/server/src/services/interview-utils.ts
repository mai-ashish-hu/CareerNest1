import { ID, Query } from 'node-appwrite';
import { rawDatabases as databases } from '../config/appwrite';
import { env } from '../config/env';

export type AppwriteDoc = Record<string, any>;

export const DEFAULT_TIMEZONE = 'Asia/Kolkata';

export function nowIso(): string {
    return new Date().toISOString();
}

export function compactJson(value: unknown): string {
    return JSON.stringify(value);
}

export function parseJsonArray(value: unknown): any[] {
    if (typeof value !== 'string' || !value.trim()) return [];
    try {
        const parsed = JSON.parse(value);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

export function addMinutesIso(iso: string, minutes: number): string {
    return new Date(new Date(iso).getTime() + minutes * 60_000).toISOString();
}

export function activeScheduleKey(tenantId: string, roundId: string, status: string, interviewId: string): string {
    return status === 'scheduled' || status === 'ongoing'
        ? `${tenantId}:${roundId}:active`
        : `inactive:${interviewId}`;
}

export function extractCompanyIdFromDrive(drive: AppwriteDoc): string {
    const ref = drive.companies;
    if (Array.isArray(ref)) {
        const first = ref[0];
        return typeof first === 'string' ? first : String(first?.$id || '');
    }
    return typeof ref === 'string' ? ref : String(ref?.$id || '');
}

export async function listAllDocuments(collectionId: string, queries: string[] = [], limit = 100): Promise<AppwriteDoc[]> {
    const documents: AppwriteDoc[] = [];
    let cursor: string | undefined;

    while (true) {
        const pageQueries = [...queries, Query.limit(limit)];
        if (cursor) pageQueries.push(Query.cursorAfter(cursor));
        const result = await databases.listDocuments(env.APPWRITE_DATABASE_ID, collectionId, pageQueries);
        documents.push(...result.documents as AppwriteDoc[]);
        if (result.documents.length < limit) break;
        cursor = result.documents[result.documents.length - 1].$id;
    }

    return documents;
}

export function uniqueId(prefix?: string): string {
    const id = ID.unique();
    return prefix ? `${prefix}_${id}` : id;
}
