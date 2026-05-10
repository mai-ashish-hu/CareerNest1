import { describe, expect, it } from 'vitest';
import { generateSlotsSchema, scheduleRoundSchema, sessionEventsSchema } from '../src/validators/interview-pipeline.schema';

describe('interview pipeline schemas', () => {
    it('validates scheduling payloads with production defaults', () => {
        const parsed = scheduleRoundSchema.parse({
            scheduledAt: '2026-05-07T10:00:00.000Z',
            participants: [
                { displayName: 'Interviewer One', role: 'interviewer' },
            ],
        });

        expect(parsed.timezone).toBe('Asia/Kolkata');
        expect(parsed.durationMinutes).toBe(60);
        expect(parsed.sessionMode).toBe('single_candidate');
        expect(parsed.participants[0].feedbackRequired).toBe(true);
    });

    it('rejects oversized session event batches', () => {
        expect(() => sessionEventsSchema.parse({
            events: Array.from({ length: 51 }, () => ({ eventType: 'participant_heartbeat' })),
        })).toThrow();
    });

    it('validates deterministic slot generation inputs', () => {
        const parsed = generateSlotsSchema.parse({
            driveId: 'drive_1',
            applicationIds: ['app_1'],
            roundType: 'technical',
            durationMinutes: 45,
            dateRange: {
                from: '2026-05-07T10:00:00.000Z',
                to: '2026-05-08T10:00:00.000Z',
            },
            interviewerRequirements: [{ role: 'interviewer', count: 1 }],
        });

        expect(parsed.bufferMinutes).toBe(10);
        expect(parsed.loadBalanceStrategy).toBe('least_loaded');
    });
});
