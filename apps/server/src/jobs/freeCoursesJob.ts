import { jobQueue } from './queue';
import { postFreeCoursesToAllTenants } from '../services/freeCourses.service';

export function registerFreeCoursesJobs(): void {
    jobQueue.register('post-free-courses', async () => {
        await postFreeCoursesToAllTenants();
    });
}
