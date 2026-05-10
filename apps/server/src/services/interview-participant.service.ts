import { rawDatabases as databases } from '../config/appwrite';
import { env } from '../config/env';
import { ID, Query } from 'node-appwrite';
import { NotFoundError } from '../utils/errors';
import { compactJson, nowIso, type AppwriteDoc } from './interview-utils';

function permissionFor(role: string): string {
    if (role === 'observer') return 'subscriber';
    if (role === 'coordinator') return 'moderator';
    return 'publisher';
}

export class InterviewParticipantService {
    private readonly databaseId = env.APPWRITE_DATABASE_ID;
    private readonly collectionId = env.COLLECTION_INTERVIEW_PARTICIPANTS;

    async getById(tenantId: string, participantId: string): Promise<AppwriteDoc> {
        try {
            const doc = await databases.getDocument(this.databaseId, this.collectionId, participantId) as AppwriteDoc;
            if (doc.tenantId !== tenantId) throw new NotFoundError('Interview participant');
            return doc;
        } catch (err) {
            if (err instanceof NotFoundError) throw err;
            throw new NotFoundError('Interview participant');
        }
    }

    async listForInterview(tenantId: string, interviewId: string): Promise<AppwriteDoc[]> {
        const result = await databases.listDocuments(this.databaseId, this.collectionId, [
            Query.equal('tenantId', tenantId),
            Query.equal('interviewId', interviewId),
            Query.limit(100),
        ]);
        return result.documents as AppwriteDoc[];
    }

    async listForRound(tenantId: string, roundId: string): Promise<AppwriteDoc[]> {
        const result = await databases.listDocuments(this.databaseId, this.collectionId, [
            Query.equal('tenantId', tenantId),
            Query.equal('roundId', roundId),
            Query.limit(100),
        ]);
        return result.documents as AppwriteDoc[];
    }

    async findForUser(tenantId: string, interviewId: string, userId: string): Promise<AppwriteDoc | null> {
        const result = await databases.listDocuments(this.databaseId, this.collectionId, [
            Query.equal('tenantId', tenantId),
            Query.equal('interviewId', interviewId),
            Query.equal('userId', userId),
            Query.limit(1),
        ]);
        return (result.documents[0] as AppwriteDoc | undefined) || null;
    }

    async create(data: AppwriteDoc): Promise<AppwriteDoc> {
        const role = data.role || 'interviewer';
        const doc = await databases.createDocument(this.databaseId, this.collectionId, ID.unique(), {
            tenantId: data.tenantId,
            pipelineId: data.pipelineId,
            roundId: data.roundId,
            interviewId: data.interviewId,
            groupId: data.groupId,
            groupMemberId: data.groupMemberId,
            applicationId: data.applicationId,
            driveId: data.driveId,
            studentId: data.studentId,
            companyId: data.companyId,
            userId: data.userId,
            externalEmail: data.externalEmail || undefined,
            displayName: data.displayName,
            role,
            roomPermission: data.roomPermission || permissionFor(role),
            isRequired: data.isRequired ?? role !== 'observer',
            isEvaluator: data.isEvaluator ?? role === 'interviewer',
            feedbackRequired: data.feedbackRequired ?? role === 'interviewer',
            canViewPrivatePanelChat: role !== 'candidate',
            canViewOtherCandidates: Boolean(data.canViewOtherCandidates),
            attendanceStatus: data.attendanceStatus || 'invited',
            invitedAt: data.invitedAt || nowIso(),
            agoraUid: data.agoraUid,
            ablyClientId: data.ablyClientId,
            metadataJson: data.metadata ? compactJson(data.metadata) : undefined,
        }) as AppwriteDoc;
        return doc;
    }

    async ensureCandidate(interview: AppwriteDoc, displayName = 'Candidate'): Promise<AppwriteDoc> {
        const existing = await databases.listDocuments(this.databaseId, this.collectionId, [
            Query.equal('tenantId', interview.tenantId),
            Query.equal('interviewId', interview.$id),
            Query.equal('role', 'candidate'),
            Query.limit(1),
        ]);
        if (existing.documents[0]) return existing.documents[0] as AppwriteDoc;
        return this.create({
            tenantId: interview.tenantId,
            pipelineId: interview.pipelineId,
            roundId: interview.roundId,
            interviewId: interview.$id,
            groupId: interview.groupId,
            groupMemberId: interview.groupMemberId,
            applicationId: interview.applicationId,
            driveId: interview.driveId,
            studentId: interview.studentId,
            companyId: interview.companyId,
            userId: interview.studentId,
            displayName,
            role: 'candidate',
            isRequired: true,
            isEvaluator: false,
            feedbackRequired: false,
        });
    }

    async markJoined(tenantId: string, participantId: string): Promise<AppwriteDoc> {
        const participant = await this.getById(tenantId, participantId);
        return databases.updateDocument(this.databaseId, this.collectionId, participantId, {
            attendanceStatus: 'joined',
            firstJoinedAt: participant.firstJoinedAt || nowIso(),
            lastSeenAt: nowIso(),
            agoraUid: participant.agoraUid || Math.floor(Math.random() * 2_000_000_000) + 1,
        }) as Promise<AppwriteDoc>;
    }

    async heartbeat(tenantId: string, participantId: string, metadata?: unknown): Promise<AppwriteDoc> {
        await this.getById(tenantId, participantId);
        return databases.updateDocument(this.databaseId, this.collectionId, participantId, {
            lastSeenAt: nowIso(),
            metadataJson: metadata ? compactJson(metadata) : undefined,
        }) as Promise<AppwriteDoc>;
    }

    async update(tenantId: string, participantId: string, data: AppwriteDoc): Promise<AppwriteDoc> {
        const participant = await this.getById(tenantId, participantId);
        const allowed = ['displayName', 'role', 'roomPermission', 'isRequired', 'isEvaluator', 'feedbackRequired', 'canViewPrivatePanelChat', 'canViewOtherCandidates', 'attendanceStatus'];
        const updateData: AppwriteDoc = {};
        for (const key of allowed) {
            if (data[key] !== undefined) updateData[key] = data[key];
        }
        if (updateData.role && !updateData.roomPermission) updateData.roomPermission = permissionFor(updateData.role);
        return databases.updateDocument(this.databaseId, this.collectionId, participant.$id, updateData) as Promise<AppwriteDoc>;
    }

    async remove(tenantId: string, participantId: string): Promise<AppwriteDoc> {
        await this.getById(tenantId, participantId);
        return databases.updateDocument(this.databaseId, this.collectionId, participantId, {
            attendanceStatus: 'removed',
            lastLeftAt: nowIso(),
        }) as Promise<AppwriteDoc>;
    }
}

export const interviewParticipantService = new InterviewParticipantService();
