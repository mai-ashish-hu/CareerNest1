import { rawDatabases as databases } from '../config/appwrite';
import { env } from '../config/env';
import { ID, Query } from 'node-appwrite';
import { compactJson, nowIso, type AppwriteDoc } from './interview-utils';

export class InterviewAnalyticsService {
    private readonly databaseId = env.APPWRITE_DATABASE_ID;
    private readonly collectionId = env.COLLECTION_INTERVIEW_ANALYTICS_SNAPSHOTS;
    private readonly pipelineCollectionId = env.COLLECTION_INTERVIEW_PIPELINES;
    private readonly roundCollectionId = env.COLLECTION_INTERVIEW_ROUNDS;

    async listSnapshots(tenantId: string, filters: { companyId?: string; driveId?: string; snapshotType?: string; metricDate?: string }): Promise<AppwriteDoc[]> {
        const queries = [Query.equal('tenantId', tenantId), Query.limit(100), Query.orderDesc('metricDate')];
        if (filters.companyId) queries.push(Query.equal('companyId', filters.companyId));
        if (filters.driveId) queries.push(Query.equal('driveId', filters.driveId));
        if (filters.snapshotType) queries.push(Query.equal('snapshotType', filters.snapshotType));
        if (filters.metricDate) queries.push(Query.equal('metricDate', filters.metricDate));
        const result = await databases.listDocuments(this.databaseId, this.collectionId, queries);
        return result.documents as AppwriteDoc[];
    }

    async buildDriveSnapshot(tenantId: string, driveId?: string): Promise<AppwriteDoc> {
        const metricDate = nowIso().slice(0, 10);
        const pipelineQueries = [Query.equal('tenantId', tenantId), Query.limit(500)];
        const roundQueries = [Query.equal('tenantId', tenantId), Query.limit(500)];
        if (driveId) {
            pipelineQueries.push(Query.equal('driveId', driveId));
            roundQueries.push(Query.equal('driveId', driveId));
        }
        const [pipelines, rounds] = await Promise.all([
            databases.listDocuments(this.databaseId, this.pipelineCollectionId, pipelineQueries).catch(() => ({ documents: [] })),
            databases.listDocuments(this.databaseId, this.roundCollectionId, roundQueries).catch(() => ({ documents: [] })),
        ]);
        const metrics = {
            pipelineCount: pipelines.documents.length,
            activePipelineCount: (pipelines.documents as AppwriteDoc[]).filter((p) => p.status === 'active').length,
            completedPipelineCount: (pipelines.documents as AppwriteDoc[]).filter((p) => p.status === 'completed').length,
            roundScheduledCount: (rounds.documents as AppwriteDoc[]).filter((r) => r.status === 'scheduled').length,
            roundCompletedCount: (rounds.documents as AppwriteDoc[]).filter((r) => r.status === 'completed').length,
            feedbackPendingCount: (rounds.documents as AppwriteDoc[]).filter((r) => r.status === 'feedback_pending').length,
        };
        return databases.createDocument(this.databaseId, this.collectionId, ID.unique(), {
            tenantId,
            driveId,
            snapshotType: driveId ? 'drive_summary' : 'daily',
            metricDate,
            periodStart: `${metricDate}T00:00:00.000Z`,
            periodEnd: nowIso(),
            dimensionsJson: compactJson({ driveId }),
            metricsJson: compactJson(metrics),
            generatedAt: nowIso(),
            version: 1,
        }) as Promise<AppwriteDoc>;
    }

    async funnel(tenantId: string, filters: { companyId?: string; driveId?: string }): Promise<AppwriteDoc> {
        const snapshots = await this.listSnapshots(tenantId, { ...filters, snapshotType: filters.driveId ? 'drive_summary' : 'daily' });
        return snapshots[0] || this.buildDriveSnapshot(tenantId, filters.driveId);
    }
}

export const interviewAnalyticsService = new InterviewAnalyticsService();
