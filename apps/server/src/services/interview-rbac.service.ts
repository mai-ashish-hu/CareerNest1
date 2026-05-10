import { rawDatabases as databases } from '../config/appwrite';
import { env } from '../config/env';
import { Query } from 'node-appwrite';
import type { AppwriteDoc } from './interview-utils';

export interface InterviewPermissions {
    canSchedule: boolean;
    canViewFeedback: boolean;
    canSubmitFeedback: boolean;
    canFinalizeDecision: boolean;
    canManagePanel: boolean;
    canViewAnalytics: boolean;
}

export class InterviewRbacService {
    private readonly databaseId = env.APPWRITE_DATABASE_ID;
    private readonly roleCollectionId = env.COLLECTION_INTERVIEW_ROLE_ASSIGNMENTS;
    private readonly participantCollectionId = env.COLLECTION_INTERVIEW_PARTICIPANTS;

    async resolve(input: {
        tenantId: string;
        userId: string;
        role: string;
        companyId?: string;
        driveId?: string;
        interviewId?: string;
    }): Promise<InterviewPermissions> {
        const globalManage = ['super_admin', 'tpo', 'company'].includes(input.role);
        let participant: AppwriteDoc | null = null;
        if (input.interviewId) {
            const participants = await databases.listDocuments(this.databaseId, this.participantCollectionId, [
                Query.equal('tenantId', input.tenantId),
                Query.equal('interviewId', input.interviewId),
                Query.equal('userId', input.userId),
                Query.limit(1),
            ]).catch(() => ({ documents: [] }));
            participant = (participants.documents[0] as AppwriteDoc | undefined) || null;
        }
        const assignments = await databases.listDocuments(this.databaseId, this.roleCollectionId, [
            Query.equal('tenantId', input.tenantId),
            Query.equal('userId', input.userId),
            Query.equal('status', 'active'),
            Query.limit(50),
        ]).catch(() => ({ documents: [] }));
        const scopedRoles = new Set((assignments.documents as AppwriteDoc[]).map((doc) => doc.role));
        const isCoordinator = scopedRoles.has('coordinator') || participant?.role === 'coordinator';
        const isHiringManager = scopedRoles.has('hiring_manager');
        const isInterviewer = scopedRoles.has('interviewer') || participant?.role === 'interviewer';
        const canManage = globalManage || isCoordinator || scopedRoles.has('recruiter');
        return {
            canSchedule: canManage,
            canViewFeedback: canManage || isHiringManager || isInterviewer,
            canSubmitFeedback: isInterviewer || Boolean(participant?.isEvaluator),
            canFinalizeDecision: canManage || isHiringManager,
            canManagePanel: canManage || isCoordinator,
            canViewAnalytics: globalManage || isHiringManager,
        };
    }
}

export const interviewRbacService = new InterviewRbacService();
