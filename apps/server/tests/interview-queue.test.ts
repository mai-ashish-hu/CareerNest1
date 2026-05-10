import { describe, expect, it } from 'vitest';
import { jobQueue } from '../src/jobs/queue';

describe('interview queue options', () => {
    it('accepts BullMQ-compatible delayed job options', async () => {
        await expect(jobQueue.add('unregistered.interview.test', { ok: true }, {
            delay: 10,
            jobId: 'interview:test:job',
        })).resolves.toBeUndefined();
    });
});
