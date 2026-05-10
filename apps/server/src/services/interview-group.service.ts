import { rawDatabases as databases } from '../config/appwrite';
import { env } from '../config/env';
import { ID, Query } from 'node-appwrite';
import { applicationService } from './application.service';
import { driveService } from './drive.service';
import { interviewPipelineService } from './interview-pipeline.service';
import { interviewRoundService } from './interview-round.service';
import { interviewSchedulingService } from './interview-scheduling.service';
import { compactJson, extractCompanyIdFromDrive, nowIso, uniqueId, type AppwriteDoc } from './interview-utils';

export class InterviewGroupService {
    private readonly databaseId = env.APPWRITE_DATABASE_ID;
    private readonly collectionId = env.COLLECTION_INTERVIEW_GROUPS;
    private readonly membersCollectionId = env.COLLECTION_INTERVIEW_GROUP_MEMBERS;

    async list(tenantId: string, filters: { driveId?: string; companyId?: string; status?: string }): Promise<AppwriteDoc[]> {
        const queries = [Query.equal('tenantId', tenantId), Query.limit(100), Query.orderDesc('scheduledAt')];
        if (filters.driveId) queries.push(Query.equal('driveId', filters.driveId));
        if (filters.companyId) queries.push(Query.equal('companyId', filters.companyId));
        if (filters.status) queries.push(Query.equal('status', filters.status));
        const result = await databases.listDocuments(this.databaseId, this.collectionId, queries);
        return result.documents as AppwriteDoc[];
    }

    async detail(tenantId: string, groupId: string): Promise<AppwriteDoc> {
        const group = await databases.getDocument(this.databaseId, this.collectionId, groupId) as AppwriteDoc;
        const members = await databases.listDocuments(this.databaseId, this.membersCollectionId, [
            Query.equal('tenantId', tenantId),
            Query.equal('groupId', groupId),
            Query.limit(200),
        ]);
        return { ...group, members: members.documents };
    }

    async create(tenantId: string, actorUserId: string, data: AppwriteDoc): Promise<AppwriteDoc> {
        const drive = await driveService.getById(data.driveId, tenantId) as AppwriteDoc;
        const companyId = extractCompanyIdFromDrive(drive) || data.companyId || '';
        const groupId = ID.unique();
        const roomId = `room_${uniqueId()}`;
        const scheduledEndAt = new Date(new Date(data.scheduledAt).getTime() + Number(data.durationMinutes || 60) * 60_000).toISOString();
        const group = await databases.createDocument(this.databaseId, this.collectionId, groupId, {
            tenantId,
            driveId: data.driveId,
            companyId,
            name: data.name,
            groupType: data.groupType,
            status: 'scheduled',
            roomId,
            scheduledAt: data.scheduledAt,
            scheduledEndAt,
            durationMinutes: data.durationMinutes,
            timezone: data.timezone || 'Asia/Kolkata',
            format: data.format === 'video_call' ? 'video_call' : 'external',
            hostUserId: actorUserId,
            candidateCount: data.applicationIds.length,
            panelCount: Array.isArray(data.participants) ? data.participants.length : 0,
            instructions: data.instructions || '',
            internalNotes: data.internalNotes || '',
            recordingConsentMode: 'disabled',
            createdBy: actorUserId,
            version: 1,
        }) as AppwriteDoc;
        const memberSummaries = [];
        for (const applicationId of data.applicationIds as string[]) {
            const application = await applicationService.getById(applicationId, tenantId) as AppwriteDoc;
            const pipeline = await interviewPipelineService.createForApplication({ tenantId, applicationId, actorUserId, source: 'manual' });
            const round = await interviewRoundService.getOrCreateFirstReadyRound(tenantId, pipeline.$id, {
                name: data.name,
                type: 'group_discussion',
                format: data.format,
            });
            const scheduled = await interviewSchedulingService.scheduleRound(tenantId, round.$id, actorUserId, {
                ...data,
                groupId,
                groupRoomId: roomId,
                sessionMode: 'group_discussion',
            });
            const member = await databases.createDocument(this.databaseId, this.membersCollectionId, ID.unique(), {
                tenantId,
                groupId,
                pipelineId: pipeline.$id,
                roundId: round.$id,
                interviewId: scheduled.$id,
                applicationId,
                driveId: data.driveId,
                studentId: application.studentId,
                companyId,
                displayName: 'Candidate',
                status: 'invited',
                individualOutcome: 'pending',
                feedbackStatus: 'pending',
                candidateInstructions: data.candidateInstructions || '',
            }) as AppwriteDoc;
            memberSummaries.push({ groupMemberId: member.$id, studentId: application.studentId, displayName: member.displayName, status: member.status, feedbackStatus: member.feedbackStatus });
        }
        return databases.updateDocument(this.databaseId, this.collectionId, groupId, {
            candidateSummaryJson: compactJson(memberSummaries),
            version: Number(group.version || 1) + 1,
        }) as Promise<AppwriteDoc>;
    }

    async complete(tenantId: string, groupId: string): Promise<AppwriteDoc> {
        const group = await databases.getDocument(this.databaseId, this.collectionId, groupId) as AppwriteDoc;
        return databases.updateDocument(this.databaseId, this.collectionId, groupId, {
            status: 'completed',
            version: Number(group.version || 1) + 1,
            completedAt: nowIso(),
        }) as Promise<AppwriteDoc>;
    }
}

export const interviewGroupService = new InterviewGroupService();
