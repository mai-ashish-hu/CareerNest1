import logger from '../config/logger';
import { jobQueue } from './queue';

export function registerInterviewOutcomeOverdueJobs(): void {
    jobQueue.register('interview.outcome_overdue.scan', async (data) => {
        logger.info({ data }, 'Interview outcome overdue scan processed');
    });
}
