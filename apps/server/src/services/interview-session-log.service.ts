import { rawDatabases as databases } from '../config/appwrite';
import { env } from '../config/env';
import { ID, Query } from 'node-appwrite';
import { compactJson, nowIso, type AppwriteDoc } from './interview-utils';

export class InterviewSessionLogService {
    private readonly databaseId = env.APPWRITE_DATABASE_ID;
    private readonly collectionId = env.COLLECTION_INTERVIEW_SESSION_LOGS;

    async append(data: {
        tenantId: string;
        pipelineId: string;
        roundId: string;
        interviewId: string;
        roomId: string;
        eventType: string;
        source?: 'server' | 'client' | 'ably_webhook' | 'system_job';
        eventAt?: string;
        participantId?: string;
        userId?: string;
        groupId?: string;
        payload?: unknown;
        sequenceNumber?: number;
    }) {
        return databases.createDocument(this.databaseId, this.collectionId, ID.unique(), {
            tenantId: data.tenantId,
            pipelineId: data.pipelineId,
            roundId: data.roundId,
            interviewId: data.interviewId,
            groupId: data.groupId,
            participantId: data.participantId,
            userId: data.userId,
            roomId: data.roomId,
            eventType: data.eventType,
            eventAt: data.eventAt || nowIso(),
            receivedAt: nowIso(),
            source: data.source || 'server',
            payloadJson: data.payload ? compactJson(data.payload) : undefined,
            sequenceNumber: data.sequenceNumber,
        });
    }

    async listForInterview(tenantId: string, interviewId: string, limit = 100): Promise<AppwriteDoc[]> {
        const result = await databases.listDocuments(this.databaseId, this.collectionId, [
            Query.equal('tenantId', tenantId),
            Query.equal('interviewId', interviewId),
            Query.orderAsc('eventAt'),
            Query.limit(limit),
        ]);
        return result.documents as AppwriteDoc[];
    }
}

export const interviewSessionLogService = new InterviewSessionLogService();
