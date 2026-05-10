import { rawDatabases as databases } from '../config/appwrite';
import { env } from '../config/env';
import { ID, Query } from 'node-appwrite';
import { ConflictError, ForbiddenError, NotFoundError } from '../utils/errors';
import { compactJson, nowIso, type AppwriteDoc } from './interview-utils';
import { interviewRoundService } from './interview-round.service';
import { interviewSessionLogService } from './interview-session-log.service';

export class InterviewFeedbackService {
    private readonly databaseId = env.APPWRITE_DATABASE_ID;
    private readonly collectionId = env.COLLECTION_INTERVIEW_FEEDBACK;

    async getById(tenantId: string, feedbackId: string): Promise<AppwriteDoc> {
        try {
            const doc = await databases.getDocument(this.databaseId, this.collectionId, feedbackId) as AppwriteDoc;
            if (doc.tenantId !== tenantId) throw new NotFoundError('Interview feedback');
            return doc;
        } catch (err) {
            if (err instanceof NotFoundError) throw err;
            throw new NotFoundError('Interview feedback');
        }
    }

    async listForRound(tenantId: string, roundId: string): Promise<AppwriteDoc[]> {
        const result = await databases.listDocuments(this.databaseId, this.collectionId, [
            Query.equal('tenantId', tenantId),
            Query.equal('roundId', roundId),
            Query.limit(100),
        ]);
        return result.documents as AppwriteDoc[];
    }

    async listDueForEvaluator(tenantId: string, evaluatorUserId: string): Promise<AppwriteDoc[]> {
        const result = await databases.listDocuments(this.databaseId, this.collectionId, [
            Query.equal('tenantId', tenantId),
            Query.equal('evaluatorUserId', evaluatorUserId),
            Query.equal('status', ['draft', 'reopened']),
            Query.limit(100),
        ]);
        return result.documents as AppwriteDoc[];
    }

    async upsertDraft(tenantId: string, roundId: string, actorUserId: string, actorName: string, data: AppwriteDoc): Promise<AppwriteDoc> {
        const round = await interviewRoundService.getById(tenantId, roundId);
        const existing = await databases.listDocuments(this.databaseId, this.collectionId, [
            Query.equal('tenantId', tenantId),
            Query.equal('roundId', roundId),
            Query.equal('evaluatorUserId', actorUserId),
            Query.limit(1),
        ]);
        const payload = {
            tenantId,
            pipelineId: round.pipelineId,
            roundId,
            interviewId: round.scheduledInterviewId,
            groupId: round.groupId,
            groupMemberId: round.groupMemberId,
            applicationId: round.applicationId,
            driveId: round.driveId,
            studentId: round.studentId,
            companyId: round.companyId,
            participantId: data.participantId,
            evaluatorUserId: actorUserId,
            evaluatorName: actorName,
            status: 'draft',
            recommendation: data.recommendation || 'hold',
            roundOutcomeVote: data.roundOutcomeVote || 'hold',
            overallScore: data.overallScore,
            criteriaSnapshotJson: round.scorecardSnapshotJson || compactJson([{ id: 'overall', label: 'Overall', weight: 1, scale: '0-100', required: false }]),
            ratingsJson: compactJson(data.ratings || []),
            privateNotes: data.privateNotes || '',
            summary: data.summary || '',
            strengths: data.strengths || '',
            concerns: data.concerns || '',
            visibility: data.visibility || 'internal',
        };
        const found = existing.documents[0] as AppwriteDoc | undefined;
        if (found) {
            if (found.status === 'submitted') throw new ConflictError('Submitted feedback is locked');
            return databases.updateDocument(this.databaseId, this.collectionId, found.$id, {
                ...payload,
                version: Number(found.version || 1) + 1,
            }) as Promise<AppwriteDoc>;
        }
        return databases.createDocument(this.databaseId, this.collectionId, ID.unique(), {
            ...payload,
            version: 1,
        }) as Promise<AppwriteDoc>;
    }

    async saveLiveDraft(tenantId: string, roundId: string, actorUserId: string, actorName: string, data: AppwriteDoc): Promise<AppwriteDoc> {
        const draft = await this.upsertDraft(tenantId, roundId, actorUserId, actorName, {
            participantId: data.participantId,
            recommendation: 'hold',
            roundOutcomeVote: 'hold',
            ratings: [],
            privateNotes: data.privateNotes || '',
        });
        const updated = await databases.updateDocument(this.databaseId, this.collectionId, draft.$id, {
            liveRatingsDraftJson: compactJson({
                ratings: data.ratings || [],
                clientVersion: data.clientVersion,
                savedAt: nowIso(),
            }),
            privateNotes: data.privateNotes || draft.privateNotes || '',
            version: Number(draft.version || 1) + 1,
        }) as AppwriteDoc;
        await interviewSessionLogService.append({
            tenantId,
            pipelineId: updated.pipelineId,
            roundId,
            interviewId: updated.interviewId,
            roomId: data.roomId || updated.interviewId,
            participantId: data.participantId,
            userId: actorUserId,
            eventType: 'live_score_draft_saved',
            payload: { panelSignal: data.panelSignal || 'none' },
        }).catch(() => undefined);
        return updated;
    }

    async submit(tenantId: string, feedbackId: string, actorUserId: string): Promise<AppwriteDoc> {
        const feedback = await this.getById(tenantId, feedbackId);
        if (feedback.evaluatorUserId && feedback.evaluatorUserId !== actorUserId) {
            throw new ForbiddenError('Only the evaluator can submit this feedback');
        }
        if (feedback.status === 'submitted') return feedback;
        const updated = await databases.updateDocument(this.databaseId, this.collectionId, feedbackId, {
            status: 'submitted',
            submittedAt: nowIso(),
            version: Number(feedback.version || 1) + 1,
        }) as AppwriteDoc;
        await interviewRoundService.incrementSubmittedFeedback(tenantId, feedback.roundId);
        await interviewSessionLogService.append({
            tenantId,
            pipelineId: feedback.pipelineId,
            roundId: feedback.roundId,
            interviewId: feedback.interviewId,
            roomId: feedback.interviewId,
            userId: actorUserId,
            participantId: feedback.participantId,
            eventType: 'feedback_submitted',
        }).catch(() => undefined);
        return updated;
    }

    async reopen(tenantId: string, feedbackId: string, actorUserId: string): Promise<AppwriteDoc> {
        const feedback = await this.getById(tenantId, feedbackId);
        return databases.updateDocument(this.databaseId, this.collectionId, feedbackId, {
            status: 'reopened',
            reopenedBy: actorUserId,
            reopenedAt: nowIso(),
            version: Number(feedback.version || 1) + 1,
        }) as Promise<AppwriteDoc>;
    }
}

export const interviewFeedbackService = new InterviewFeedbackService();
