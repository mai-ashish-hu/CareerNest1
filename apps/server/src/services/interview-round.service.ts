import { rawDatabases as databases } from '../config/appwrite';
import { env } from '../config/env';
import { ID, Query } from 'node-appwrite';
import { ConflictError, NotFoundError } from '../utils/errors';
import { compactJson, nowIso, type AppwriteDoc } from './interview-utils';
import { interviewPipelineService } from './interview-pipeline.service';

export class InterviewRoundService {
    private readonly databaseId = env.APPWRITE_DATABASE_ID;
    private readonly collectionId = env.COLLECTION_INTERVIEW_ROUNDS;

    async getById(tenantId: string, roundId: string): Promise<AppwriteDoc> {
        try {
            const doc = await databases.getDocument(this.databaseId, this.collectionId, roundId) as AppwriteDoc;
            if (doc.tenantId !== tenantId) throw new NotFoundError('Interview round');
            return doc;
        } catch (err) {
            if (err instanceof NotFoundError) throw err;
            throw new NotFoundError('Interview round');
        }
    }

    async listForPipeline(tenantId: string, pipelineId: string): Promise<AppwriteDoc[]> {
        const result = await databases.listDocuments(this.databaseId, this.collectionId, [
            Query.equal('tenantId', tenantId),
            Query.equal('pipelineId', pipelineId),
            Query.orderAsc('sequence'),
            Query.limit(100),
        ]);
        return result.documents as AppwriteDoc[];
    }

    async create(tenantId: string, pipelineId: string, data: {
        name?: string;
        type?: string;
        sequence?: number;
        format?: string;
        preparationNotes?: string;
        candidateInstructions?: string;
        plannedScorecardTemplateId?: string;
        autoAdvance?: boolean;
    }): Promise<AppwriteDoc> {
        const pipeline = await interviewPipelineService.getById(tenantId, pipelineId);
        const rounds = await this.listForPipeline(tenantId, pipelineId);
        const sequence = data.sequence || (rounds.reduce((max, round) => Math.max(max, Number(round.sequence || 0)), 0) + 1);
        if (rounds.some((round) => Number(round.sequence) === sequence)) {
            throw new ConflictError(`Round sequence ${sequence} already exists`);
        }
        const previousComplete = sequence === 1 || rounds
            .filter((round) => Number(round.sequence) < sequence)
            .every((round) => ['completed', 'skipped', 'cancelled'].includes(round.status));
        const doc = await databases.createDocument(this.databaseId, this.collectionId, ID.unique(), {
            tenantId,
            pipelineId,
            applicationId: pipeline.applicationId,
            driveId: pipeline.driveId,
            studentId: pipeline.studentId,
            companyId: pipeline.companyId,
            sequence,
            name: data.name || 'Interview',
            type: data.type || 'general',
            status: previousComplete ? 'ready_to_schedule' : 'planned',
            outcome: 'pending',
            format: data.format,
            isGroupRound: data.type === 'group_discussion',
            preparationNotes: data.preparationNotes || '',
            candidateInstructions: data.candidateInstructions || '',
            plannedScorecardTemplateId: data.plannedScorecardTemplateId,
            requiredFeedbackCount: 0,
            submittedFeedbackCount: 0,
            autoAdvance: Boolean(data.autoAdvance),
            version: 1,
        });
        await interviewPipelineService.recalculateCurrentRound(tenantId, pipelineId).catch(() => undefined);
        return doc as AppwriteDoc;
    }

    async getOrCreateFirstReadyRound(tenantId: string, pipelineId: string, data: { name?: string; type?: string; format?: string } = {}): Promise<AppwriteDoc> {
        const rounds = await this.listForPipeline(tenantId, pipelineId);
        const existing = rounds.find((round) => ['ready_to_schedule', 'scheduled', 'active', 'feedback_pending'].includes(round.status))
            || rounds.find((round) => Number(round.sequence) === 1);
        if (existing) return existing;
        return this.create(tenantId, pipelineId, { sequence: 1, name: data.name || 'Interview', type: data.type || 'general', format: data.format });
    }

    async update(tenantId: string, roundId: string, data: Record<string, unknown>): Promise<AppwriteDoc> {
        const round = await this.getById(tenantId, roundId);
        const allowed = ['name', 'type', 'format', 'status', 'outcome', 'preparationNotes', 'candidateInstructions', 'notes', 'autoAdvance'];
        const updateData: Record<string, unknown> = {};
        for (const key of allowed) {
            if (data[key] !== undefined) updateData[key] = data[key];
        }
        updateData.version = Number(round.version || 1) + 1;
        const updated = await databases.updateDocument(this.databaseId, this.collectionId, roundId, updateData) as AppwriteDoc;
        await interviewPipelineService.recalculateCurrentRound(tenantId, round.pipelineId).catch(() => undefined);
        return updated;
    }

    async markScheduled(tenantId: string, roundId: string, data: {
        interviewId: string;
        scheduledAt: string;
        durationMinutes: number;
        timezone: string;
        format: string;
        scorecardTemplateId?: string;
        scorecardSnapshotJson?: string;
        requiredFeedbackCount: number;
    }): Promise<AppwriteDoc> {
        const round = await this.getById(tenantId, roundId);
        const updated = await databases.updateDocument(this.databaseId, this.collectionId, roundId, {
            status: 'scheduled',
            scheduledInterviewId: data.interviewId,
            scheduledAt: data.scheduledAt,
            durationMinutes: data.durationMinutes,
            timezone: data.timezone,
            format: data.format,
            scorecardTemplateId: data.scorecardTemplateId,
            scorecardSnapshotJson: data.scorecardSnapshotJson,
            scorecardSnapshotVersion: data.scorecardSnapshotJson ? 1 : undefined,
            scorecardSnapshotAt: data.scorecardSnapshotJson ? nowIso() : undefined,
            scorecardSnapshotStatus: data.scorecardSnapshotJson ? 'current' : 'legacy_missing',
            requiredFeedbackCount: data.requiredFeedbackCount,
            version: Number(round.version || 1) + 1,
        }) as AppwriteDoc;
        await interviewPipelineService.activate(tenantId, round.pipelineId, '').catch(() => undefined);
        await interviewPipelineService.recalculateCurrentRound(tenantId, round.pipelineId).catch(() => undefined);
        return updated;
    }

    async complete(tenantId: string, roundId: string, actorUserId: string, outcome: string, notes = '', force = false): Promise<AppwriteDoc> {
        const round = await this.getById(tenantId, roundId);
        if (!force && Number(round.requiredFeedbackCount || 0) > Number(round.submittedFeedbackCount || 0)) {
            throw new ConflictError('Required feedback is not complete');
        }
        const updated = await databases.updateDocument(this.databaseId, this.collectionId, roundId, {
            status: outcome === 'no_show' ? 'no_show' : 'completed',
            outcome,
            decisionBy: actorUserId,
            decisionAt: nowIso(),
            notes,
            version: Number(round.version || 1) + 1,
        }) as AppwriteDoc;
        await interviewPipelineService.recalculateCurrentRound(tenantId, round.pipelineId, actorUserId).catch(() => undefined);
        return updated;
    }

    async incrementSubmittedFeedback(tenantId: string, roundId: string): Promise<AppwriteDoc> {
        const round = await this.getById(tenantId, roundId);
        const submitted = Number(round.submittedFeedbackCount || 0) + 1;
        const status = Number(round.requiredFeedbackCount || 0) > submitted ? 'feedback_pending' : round.status;
        const updated = await databases.updateDocument(this.databaseId, this.collectionId, roundId, {
            submittedFeedbackCount: submitted,
            status,
            version: Number(round.version || 1) + 1,
        }) as AppwriteDoc;
        await interviewPipelineService.recalculateCurrentRound(tenantId, round.pipelineId).catch(() => undefined);
        return updated;
    }

    async writeSummary(tenantId: string, roundId: string, summary: unknown): Promise<void> {
        const round = await this.getById(tenantId, roundId);
        await databases.updateDocument(this.databaseId, this.collectionId, roundId, {
            metadataJson: compactJson(summary),
            version: Number(round.version || 1) + 1,
        });
    }
}

export const interviewRoundService = new InterviewRoundService();
