import { jobQueue } from './queue';

export function registerCleanupJobs(): void {
    jobQueue.register('cleanup-orphaned-files', async () => {
        // No-op placeholder. The file cleanup implementation is missing from
        // this checkout, but the job contract needs to exist for startup.
    });
}
