import { jobQueue } from './queue';
import { analyticsService } from '../services/analytics.service';
import { cache, analyticsCacheKey } from '../utils/cache';

interface AnalyticsRecalcData {
    tenantId: string;
}

export function registerAnalyticsJobs(): void {
    jobQueue.register('recalculate-placement-stats', async (data: unknown) => {
        const { tenantId } = data as AnalyticsRecalcData;
        console.log(`[Analytics Job] Recalculating stats for tenant: ${tenantId}`);

        // Invalidate cache first so getPlacementAnalytics recomputes fresh data
        await cache.del(analyticsCacheKey(tenantId));
        await analyticsService.getPlacementAnalytics(tenantId); // warms cache internally

        console.log(`[Analytics Job] Completed for tenant: ${tenantId}`);
    });

    console.log('[Jobs] Analytics jobs registered');
}
