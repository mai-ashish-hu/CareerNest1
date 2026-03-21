import { z } from 'zod';

export const createStreamSchema = z.object({
    courseId: z.string().trim().min(1, 'Course ID is required'),
    title: z.string().trim().min(1, 'Title is required').max(255),
    scheduledAt: z.string().datetime({ offset: true }),
    enableChat: z.boolean().optional().default(true),
});

export const updateStreamSchema = z.object({
    title: z.string().trim().min(1).max(255).optional(),
    scheduledAt: z.string().datetime({ offset: true }).optional(),
    enableChat: z.boolean().optional(),
    recordingFileId: z.string().trim().max(255).nullable().optional(),
});

export type CreateStreamInput = z.infer<typeof createStreamSchema>;
export type UpdateStreamInput = z.infer<typeof updateStreamSchema>;
