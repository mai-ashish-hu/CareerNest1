import { rawDatabases as databases } from '../config/appwrite';
import { env } from '../config/env';
import { ID, Query } from 'node-appwrite';
import { ConflictError, NotFoundError } from '../utils/errors';
import { applicationService } from './application.service';
import { driveService } from './drive.service';
import { compactJson, extractCompanyIdFromDrive, nowIso, type AppwriteDoc } from './interview-utils';

export class InterviewPipelineService {
    private readonly databaseId = env.APPWRITE_DATABASE_ID;
    private readonly collectionId = env.COLLECTION_INTERVIEW_PIPELINES;
    private readonly roundsCollectionId = env.COLLECTION_INTERVIEW_ROUNDS;

    async getById(tenantId: string, pipelineId: string): Promise<AppwriteDoc> {
        try {
            const doc = await databases.getDocument(this.databaseId, this.collectionId, pipelineId) as AppwriteDoc;
            if (doc.tenantId !== tenantId) throw new NotFoundError('Interview pipeline');
            return doc;
        } catch (err) {
            if (err instanceof NotFoundError) throw err;
            throw new NotFoundError('Interview pipeline');
        }
    }

    async getByApplication(tenantId: string, applicationId: string): Promise<AppwriteDoc | null> {
        const result = await databases.listDocuments(this.databaseId, this.collectionId, [
            Query.equal('tenantId', tenantId),
            Query.equal('applicationId', applicationId),
            Query.limit(1),
        ]);
        return (result.documents[0] as AppwriteDoc | undefined) || null;
    }

    async createForApplication(params: {
        tenantId: string;
        applicationId: string;
        actorUserId: string;
        source?: 'legacy_interview' | 'manual' | 'bulk_schedule' | 'drive_template';
        ownerUserId?: string;
    }): Promise<AppwriteDoc> {
        const existing = await this.getByApplication(params.tenantId, params.applicationId);
        if (existing) return existing;

        const application = await applicationService.getById(params.applicationId, params.tenantId) as AppwriteDoc;
        const drive = await driveService.getById(application.driveId, params.tenantId) as AppwriteDoc;
        const companyId = extractCompanyIdFromDrive(drive) || String(application.companyId || '');
        if (!companyId) throw new ConflictError('Cannot create interview pipeline without companyId');

        const now = nowIso();
        return databases.createDocument(this.databaseId, this.collectionId, ID.unique(), {
            tenantId: params.tenantId,
            applicationId: params.applicationId,
            driveId: application.driveId,
            studentId: application.studentId,
            companyId,
            status: 'draft',
            decision: 'pending',
            lastActivityAt: now,
            createdBy: params.actorUserId,
            source: params.source || 'manual',
            ownerUserId: params.ownerUserId,
            version: 1,
        });
    }

    async list(tenantId: string, filters: {
        driveId?: string;
        companyId?: string;
        studentId?: string;
        status?: string;
        page?: number;
        limit?: number;
    }): Promise<{ pipelines: AppwriteDoc[]; total: number }> {
        const limit = filters.limit || 25;
        const page = filters.page || 1;
        const queries = [
            Query.equal('tenantId', tenantId),
            Query.limit(limit),
            Query.offset((page - 1) * limit),
            Query.orderDesc('lastActivityAt'),
        ];
        if (filters.driveId) queries.push(Query.equal('driveId', filters.driveId));
        if (filters.companyId) queries.push(Query.equal('companyId', filters.companyId));
        if (filters.studentId) queries.push(Query.equal('studentId', filters.studentId));
        if (filters.status) queries.push(Query.equal('status', filters.status));
        const result = await databases.listDocuments(this.databaseId, this.collectionId, queries);
        return { pipelines: result.documents as AppwriteDoc[], total: result.total };
    }

    async detail(tenantId: string, pipelineId: string): Promise<AppwriteDoc> {
        const pipeline = await this.getById(tenantId, pipelineId);
        const rounds = await databases.listDocuments(this.databaseId, this.roundsCollectionId, [
            Query.equal('tenantId', tenantId),
            Query.equal('pipelineId', pipelineId),
            Query.orderAsc('sequence'),
            Query.limit(100),
        ]);
        return { ...pipeline, rounds: rounds.documents };
    }

    async recalculateCurrentRound(tenantId: string, pipelineId: string, actorUserId?: string): Promise<AppwriteDoc> {
        const pipeline = await this.getById(tenantId, pipelineId);
        const roundsRes = await databases.listDocuments(this.databaseId, this.roundsCollectionId, [
            Query.equal('tenantId', tenantId),
            Query.equal('pipelineId', pipelineId),
            Query.orderAsc('sequence'),
            Query.limit(100),
        ]);
        const rounds = roundsRes.documents as AppwriteDoc[];
        const actionable = ['active', 'feedback_pending', 'scheduled', 'ready_to_schedule'];
        const current = rounds.find((round) => actionable.includes(round.status))
            || rounds.find((round) => round.status === 'planned')
            || [...rounds].reverse().find((round) => round.status !== 'cancelled')
            || null;
        const nextInterview = rounds
            .filter((round) => round.scheduledAt && ['scheduled', 'active'].includes(round.status))
            .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime())[0];
        const roundSummary = rounds.map((round) => ({
            roundId: round.$id,
            sequence: round.sequence,
            name: round.name,
            status: round.status,
            outcome: round.outcome,
            scheduledAt: round.scheduledAt,
        }));
        return databases.updateDocument(this.databaseId, this.collectionId, pipelineId, {
            currentRoundId: current?.$id,
            currentRoundSequence: current?.sequence,
            currentRoundName: current?.name,
            currentRoundStatus: current?.status,
            nextInterviewAt: nextInterview?.scheduledAt,
            roundSummaryJson: compactJson(roundSummary),
            lastActivityAt: nowIso(),
            version: Number(pipeline.version || 1) + 1,
            ...(actorUserId ? { ownerUserId: pipeline.ownerUserId || actorUserId } : {}),
        });
    }

    async activate(tenantId: string, pipelineId: string, actorUserId: string): Promise<AppwriteDoc> {
        const pipeline = await this.getById(tenantId, pipelineId);
        const updated = await databases.updateDocument(this.databaseId, this.collectionId, pipelineId, {
            status: 'active',
            activatedAt: pipeline.activatedAt || nowIso(),
            lastActivityAt: nowIso(),
            version: Number(pipeline.version || 1) + 1,
        });
        await this.recalculateCurrentRound(tenantId, pipelineId, actorUserId).catch(() => undefined);
        return updated as AppwriteDoc;
    }

    async decision(tenantId: string, pipelineId: string, actorUserId: string, decision: 'selected' | 'rejected' | 'hold' | 'withdrawn', force = false): Promise<AppwriteDoc> {
        const pipeline = await this.getById(tenantId, pipelineId);
        if (decision === 'selected' || decision === 'rejected') {
            await applicationService.updateStage(pipeline.applicationId, tenantId, decision, pipeline.companyId);
        }
        return databases.updateDocument(this.databaseId, this.collectionId, pipelineId, {
            decision,
            status: decision === 'hold' ? 'active' : 'completed',
            completedAt: decision === 'hold' ? undefined : nowIso(),
            lastActivityAt: nowIso(),
            metadataJson: compactJson({ finalDecisionBy: actorUserId, force }),
            version: Number(pipeline.version || 1) + 1,
        });
    }

    async cancel(tenantId: string, pipelineId: string, actorUserId: string, reason: string): Promise<AppwriteDoc> {
        const pipeline = await this.getById(tenantId, pipelineId);
        return databases.updateDocument(this.databaseId, this.collectionId, pipelineId, {
            status: 'cancelled',
            cancelledAt: nowIso(),
            lastActivityAt: nowIso(),
            metadataJson: compactJson({ cancelledBy: actorUserId, reason }),
            version: Number(pipeline.version || 1) + 1,
        });
    }
}

export const interviewPipelineService = new InterviewPipelineService();
