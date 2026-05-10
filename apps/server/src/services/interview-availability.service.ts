import { rawDatabases as databases } from '../config/appwrite';
import { env } from '../config/env';
import { ID, Query } from 'node-appwrite';
import { NotFoundError } from '../utils/errors';
import { nowIso, type AppwriteDoc } from './interview-utils';

export class InterviewAvailabilityService {
    private readonly databaseId = env.APPWRITE_DATABASE_ID;
    private readonly collectionId = env.COLLECTION_INTERVIEW_AVAILABILITY;

    async list(tenantId: string, filters: { companyId?: string; userId?: string; date?: string; status?: string }): Promise<AppwriteDoc[]> {
        const queries = [Query.equal('tenantId', tenantId), Query.limit(200)];
        if (filters.companyId) queries.push(Query.equal('companyId', filters.companyId));
        if (filters.userId) queries.push(Query.equal('userId', filters.userId));
        if (filters.date) queries.push(Query.equal('date', filters.date));
        queries.push(Query.equal('status', filters.status || 'active'));
        const result = await databases.listDocuments(this.databaseId, this.collectionId, queries);
        return result.documents as AppwriteDoc[];
    }

    async create(tenantId: string, actorUserId: string, data: AppwriteDoc): Promise<AppwriteDoc> {
        if (Number(data.endMinute) <= Number(data.startMinute)) {
            throw new NotFoundError('Valid availability window');
        }
        return databases.createDocument(this.databaseId, this.collectionId, ID.unique(), {
            tenantId,
            companyId: data.companyId,
            userId: data.userId || actorUserId,
            externalEmail: data.externalEmail,
            roleScope: data.roleScope,
            availabilityType: data.availabilityType,
            weekday: data.weekday,
            date: data.date,
            startMinute: data.startMinute,
            endMinute: data.endMinute,
            timezone: data.timezone || 'Asia/Kolkata',
            capacity: data.capacity || 1,
            status: 'active',
            source: 'manual',
            updatedBy: actorUserId,
            effectiveFrom: data.effectiveFrom || nowIso(),
        }) as Promise<AppwriteDoc>;
    }

    async disable(tenantId: string, id: string, actorUserId: string): Promise<AppwriteDoc> {
        const doc = await databases.getDocument(this.databaseId, this.collectionId, id) as AppwriteDoc;
        if (doc.tenantId !== tenantId) throw new NotFoundError('Availability rule');
        return databases.updateDocument(this.databaseId, this.collectionId, id, {
            status: 'disabled',
            updatedBy: actorUserId,
        }) as Promise<AppwriteDoc>;
    }
}

export const interviewAvailabilityService = new InterviewAvailabilityService();
