import logger from '../config/logger';
import { jobQueue } from './queue';

const jobNames = [
    'interview.scheduled.email',
    'interview.rescheduled.email',
    'interview.cancelled.email',
    'interview.reminder.email',
    'interview.feedback_due.email',
    'interview.group.scheduled.email',
    'interview.group.updated.email',
];

export function registerInterviewNotificationJobs(): void {
    for (const jobName of jobNames) {
        jobQueue.register(jobName, async (data) => {
            logger.info({ jobName, data }, 'Interview notification job processed');
        });
    }
}
