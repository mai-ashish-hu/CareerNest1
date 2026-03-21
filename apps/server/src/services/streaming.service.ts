import { ID, Query } from 'node-appwrite';
import { databases } from '../config/appwrite';
import { env } from '../config/env';
import { cache } from '../utils/cache';
import { NotFoundError, ValidationError, AppError } from '../utils/errors';
import type { CreateStreamInput, UpdateStreamInput } from '../validators/stream.schema';

export type StreamStatus = 'scheduled' | 'live' | 'ended';

export interface StreamSession {
    $id: string;
    courseId: string;
    tenantId: string;
    hostUserId: string;
    title: string;
    status: StreamStatus;
    scheduledAt: string;
    startedAt: string | null;
    endedAt: string | null;
    recordingFileId: string | null;
    enableChat: boolean;
    chatChannelId: string | null;
    roomName: string;
    $createdAt: string;
    $updatedAt: string;
}

const ACTIVE_STREAM_TTL = 300;
const activeStreamKey = (sessionId: string) => `stream:active:${sessionId}`;
const liveStreamsByTenantKey = (tenantId: string) => `stream:live:${tenantId}`;

function buildRoomName(tenantId: string, sessionId: string): string {
    return `cn-${tenantId}-${sessionId}`;
}

export class StreamingService {
    private readonly db = env.APPWRITE_DATABASE_ID;
    private readonly col = env.COLLECTION_STREAM_SESSIONS;

    private async verifyCourseExists(courseId: string, tenantId: string): Promise<void> {
        try {
            const course = await databases.getDocument(
                this.db,
                env.COLLECTION_COURSES,
                courseId,
            ) as Record<string, unknown>;
            if (course.tenantId !== tenantId) throw new NotFoundError('Course');
        } catch (err) {
            if (err instanceof NotFoundError) throw err;
            throw new NotFoundError('Course');
        }
    }

    private async getSession(sessionId: string, tenantId: string): Promise<Record<string, unknown>> {
        let doc: Record<string, unknown>;
        try {
            doc = await databases.getDocument(this.db, this.col, sessionId) as Record<string, unknown>;
        } catch {
            throw new NotFoundError('Stream session');
        }
        if (doc.tenantId !== tenantId) throw new NotFoundError('Stream session');
        return doc;
    }

    async create(
        tenantId: string,
        hostUserId: string,
        input: CreateStreamInput,
    ): Promise<Record<string, unknown>> {
        await this.verifyCourseExists(input.courseId, tenantId);

        const sessionId = ID.unique();
        const roomName = buildRoomName(tenantId, sessionId);

        const doc = await databases.createDocument(this.db, this.col, sessionId, {
            courseId: input.courseId,
            tenantId,
            hostUserId,
            title: input.title.trim(),
            status: 'scheduled' as StreamStatus,
            scheduledAt: input.scheduledAt,
            startedAt: null,
            endedAt: null,
            recordingFileId: null,
            enableChat: input.enableChat ?? true,
            chatChannelId: null,
            roomName,
        });

        return doc as Record<string, unknown>;
    }

    async getById(sessionId: string, tenantId: string): Promise<Record<string, unknown>> {
        return this.getSession(sessionId, tenantId);
    }

    async list(tenantId: string, opts: {
        status?: StreamStatus;
        courseId?: string;
        page: number;
        limit: number;
    }): Promise<{ sessions: Record<string, unknown>[]; total: number }> {
        const queries = [
            Query.equal('tenantId', tenantId),
            Query.limit(opts.limit),
            Query.offset((opts.page - 1) * opts.limit),
            Query.orderDesc('scheduledAt'),
        ];

        if (opts.status) queries.push(Query.equal('status', opts.status));
        if (opts.courseId) queries.push(Query.equal('courseId', opts.courseId));

        const result = await databases.listDocuments(this.db, this.col, queries);
        return {
            sessions: result.documents as unknown as Record<string, unknown>[],
            total: result.total,
        };
    }

    async update(
        sessionId: string,
        tenantId: string,
        requesterId: string,
        input: UpdateStreamInput,
    ): Promise<Record<string, unknown>> {
        const session = await this.getSession(sessionId, tenantId);

        if (session.hostUserId !== requesterId) {
            throw new AppError(403, 'FORBIDDEN', 'Only the host can update this stream');
        }
        if ((session.status as string) === 'ended') {
            throw new ValidationError('Cannot update an ended stream session');
        }

        const data: Record<string, unknown> = {};
        if (input.title !== undefined) data.title = input.title.trim();
        if (input.scheduledAt !== undefined) data.scheduledAt = input.scheduledAt;
        if (input.enableChat !== undefined) data.enableChat = input.enableChat;
        if (input.recordingFileId !== undefined) data.recordingFileId = input.recordingFileId;

        const updated = await databases.updateDocument(this.db, this.col, sessionId, data);

        await cache.del(activeStreamKey(sessionId));
        await cache.del(liveStreamsByTenantKey(tenantId));

        return updated as Record<string, unknown>;
    }

    async delete(sessionId: string, tenantId: string, requesterId: string): Promise<void> {
        const session = await this.getSession(sessionId, tenantId);

        if (session.hostUserId !== requesterId) {
            throw new AppError(403, 'FORBIDDEN', 'Only the host can delete this stream');
        }
        if ((session.status as string) === 'live') {
            throw new ValidationError('Cannot delete an active live stream. End the stream first.');
        }

        await databases.deleteDocument(this.db, this.col, sessionId);
        await cache.del(activeStreamKey(sessionId));
        await cache.del(liveStreamsByTenantKey(tenantId));
    }

    async startStream(sessionId: string, tenantId: string, hostUserId: string): Promise<{
        session: Record<string, unknown>;
    }> {
        const session = await this.getSession(sessionId, tenantId);

        if (session.hostUserId !== hostUserId) {
            throw new AppError(403, 'FORBIDDEN', 'Only the host can start the stream');
        }
        if ((session.status as string) === 'live') {
            throw new ValidationError('Stream is already live');
        }
        if ((session.status as string) === 'ended') {
            throw new ValidationError('Cannot restart an ended stream');
        }

        const updated = await databases.updateDocument(this.db, this.col, sessionId, {
            status: 'live' as StreamStatus,
            startedAt: new Date().toISOString(),
        });

        await cache.set(activeStreamKey(sessionId), updated, ACTIVE_STREAM_TTL);
        await cache.del(liveStreamsByTenantKey(tenantId));

        return {
            session: updated as Record<string, unknown>,
        };
    }

    async endStream(sessionId: string, tenantId: string, hostUserId: string): Promise<Record<string, unknown>> {
        const session = await this.getSession(sessionId, tenantId);

        if (session.hostUserId !== hostUserId) {
            throw new AppError(403, 'FORBIDDEN', 'Only the host can end the stream');
        }
        if ((session.status as string) !== 'live') {
            throw new ValidationError('Stream is not currently live');
        }

        const updated = await databases.updateDocument(this.db, this.col, sessionId, {
            status: 'ended' as StreamStatus,
            endedAt: new Date().toISOString(),
        });

        await cache.del(activeStreamKey(sessionId));
        await cache.del(liveStreamsByTenantKey(tenantId));

        return updated as Record<string, unknown>;
    }

    async joinStream(
        sessionId: string,
        tenantId: string,
        userId: string,
        displayName: string,
    ): Promise<{
        session: Record<string, unknown>;
        chatChannelId: string | null;
    }> {
        let session = await cache.get<Record<string, unknown>>(activeStreamKey(sessionId));
        if (!session) {
            session = await this.getSession(sessionId, tenantId);
        }

        if ((session.status as string) !== 'live') {
            throw new ValidationError('Stream is not currently live');
        }

        return {
            session,
            chatChannelId: (session.chatChannelId as string | null) ?? null,
        };
    }

    async listForCourse(courseId: string, tenantId: string): Promise<Record<string, unknown>[]> {
        const result = await databases.listDocuments(this.db, this.col, [
            Query.equal('courseId', courseId),
            Query.equal('tenantId', tenantId),
            Query.notEqual('status', 'ended'),
            Query.orderAsc('scheduledAt'),
            Query.limit(50),
        ]);
        return result.documents as unknown as Record<string, unknown>[];
    }

    async deleteAllForCourse(courseId: string, tenantId: string): Promise<void> {
        const result = await databases.listDocuments(this.db, this.col, [
            Query.equal('courseId', courseId),
            Query.equal('tenantId', tenantId),
            Query.limit(200),
        ]);

        await Promise.allSettled(
            result.documents.map(async (session) => {
                await databases.deleteDocument(this.db, this.col, session.$id).catch(() => {});
                await cache.del(activeStreamKey(session.$id)).catch(() => {});
            }),
        );

        await cache.del(liveStreamsByTenantKey(tenantId));
    }
}

export const streamingService = new StreamingService();
