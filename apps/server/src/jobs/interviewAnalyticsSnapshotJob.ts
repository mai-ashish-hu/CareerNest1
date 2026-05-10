import logger from '../config/logger';
import { jobQueue } from './queue';
import { interviewAnalyticsService } from '../services/interview-analytics.service';

export function registerInterviewAnalyticsSnapshotJobs(): void {
    jobQueue.register('interview.analytics.snapshot', async (data: any) => {
        if (data?.tenantId) {
            await interviewAnalyticsService.buildDriveSnapshot(data.tenantId, data.driveId);
        }
        logger.info({ data }, 'Interview analytics snapshot processed');
    });
}
