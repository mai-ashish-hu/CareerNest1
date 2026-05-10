import logger from '../config/logger';
import { jobQueue } from './queue';

export function registerInterviewRetentionJobs(): void {
    jobQueue.register('interview.retention.cleanup', async (data) => {
        logger.info({ data }, 'Interview retention cleanup processed');
    });
    jobQueue.register('interview.idempotency.cleanup', async (data) => {
        logger.info({ data }, 'Interview idempotency cleanup processed');
    });
}
