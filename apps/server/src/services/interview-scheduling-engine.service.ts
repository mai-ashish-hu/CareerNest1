import { rawDatabases as databases } from '../config/appwrite';
import { env } from '../config/env';
import { ID, Query } from 'node-appwrite';
import { compactJson, nowIso, type AppwriteDoc } from './interview-utils';

export class InterviewSchedulingEngineService {
    private readonly databaseId = env.APPWRITE_DATABASE_ID;
    private readonly batchesCollectionId = env.COLLECTION_INTERVIEW_SCHEDULING_BATCHES;
    private readonly availabilityCollectionId = env.COLLECTION_INTERVIEW_AVAILABILITY;

    async generateSlots(tenantId: string, data: AppwriteDoc): Promise<AppwriteDoc> {
        const from = new Date(data.dateRange.from);
        const to = new Date(data.dateRange.to);
        const slots = [];
        const availability = await databases.listDocuments(this.databaseId, this.availabilityCollectionId, [
            Query.equal('tenantId', tenantId),
            Query.equal('status', 'active'),
            Query.limit(200),
        ]).catch(() => ({ documents: [] }));
        const requiredUserIds = (data.interviewerRequirements || []).flatMap((r: AppwriteDoc) => r.requiredUserIds || []);
        const cursor = new Date(from);
        while (cursor < to && slots.length < 100) {
            const slotStart = new Date(cursor);
            const slotEnd = new Date(slotStart.getTime() + Number(data.durationMinutes) * 60_000);
            const day = slotStart.getUTCDay();
            const minute = slotStart.getUTCHours() * 60 + slotStart.getUTCMinutes();
            const matching = (availability.documents as AppwriteDoc[]).filter((rule) => {
                if (rule.availabilityType === 'blackout') return false;
                if (rule.weekday !== undefined && Number(rule.weekday) !== day) return false;
                return minute >= Number(rule.startMinute || 0) && minute + Number(data.durationMinutes) <= Number(rule.endMinute || 1440);
            });
            if (matching.length > 0 || requiredUserIds.length === 0) {
                slots.push({
                    scheduledAt: slotStart.toISOString(),
                    scheduledEndAt: slotEnd.toISOString(),
                    timezone: data.timezone,
                    score: 100 - slots.length,
                    assignedInterviewers: requiredUserIds,
                    explanations: matching.length > 0 ? ['Matched active availability rules'] : ['No fixed interviewer availability required'],
                    conflicts: [],
                });
            }
            cursor.setMinutes(cursor.getMinutes() + Number(data.durationMinutes) + Number(data.bufferMinutes || 10));
        }
        return { slots, slotCount: slots.length, generatedAt: nowIso() };
    }

    async createAssignmentBatch(tenantId: string, actorUserId: string, data: AppwriteDoc): Promise<AppwriteDoc> {
        const preview = await this.generateSlots(tenantId, data);
        const idempotencyKey = data.idempotencyKey || `auto:${tenantId}:${actorUserId}:${Date.now()}`;
        return databases.createDocument(this.databaseId, this.batchesCollectionId, ID.unique(), {
            tenantId,
            driveId: data.driveId,
            companyId: data.companyId || '',
            createdBy: actorUserId,
            status: 'draft',
            mode: data.mode || 'auto_assign',
            totalCandidates: Array.isArray(data.applicationIds) ? data.applicationIds.length : 0,
            scheduledCandidates: 0,
            failedCandidates: 0,
            slotSummaryJson: compactJson(preview),
            startedAt: nowIso(),
            idempotencyKey,
        }) as Promise<AppwriteDoc>;
    }
}

export const interviewSchedulingEngineService = new InterviewSchedulingEngineService();
