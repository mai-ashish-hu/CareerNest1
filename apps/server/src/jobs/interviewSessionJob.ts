import logger from '../config/logger';
import { jobQueue } from './queue';

export function registerInterviewSessionJobs(): void {
    jobQueue.register('interview.no_show.scan', async (data) => {
        logger.info({ data }, 'Interview no-show scan processed');
    });
    jobQueue.register('interview.auto_expire.scan', async (data) => {
        logger.info({ data }, 'Interview auto-expire scan processed');
    });
    jobQueue.register('interview.session_logs.cleanup', async (data) => {
        logger.info({ data }, 'Interview session-log cleanup processed');
    });
}
