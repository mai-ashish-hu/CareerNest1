import { z } from 'zod';

export const roundTypeSchema = z.enum(['screening', 'technical', 'coding', 'managerial', 'hr', 'group_discussion', 'assignment', 'general', 'custom']);
export const roundStatusSchema = z.enum(['planned', 'ready_to_schedule', 'scheduled', 'active', 'feedback_pending', 'completed', 'skipped', 'cancelled', 'no_show']);
export const roundOutcomeSchema = z.enum(['pending', 'pass', 'fail', 'hold', 'no_show', 'skipped']);
export const formatSchema = z.enum(['video_call', 'in_person', 'phone', 'assignment']);
export const sessionModeSchema = z.enum(['single_candidate', 'group_discussion', 'assessment_center', 'panel_only']);
export const participantRoleSchema = z.enum(['candidate', 'interviewer', 'observer', 'coordinator']);

export const participantInputSchema = z.object({
    userId: z.string().min(1).optional(),
    externalEmail: z.string().email().optional(),
    displayName: z.string().min(1).max(255),
    role: participantRoleSchema.default('interviewer'),
    isRequired: z.boolean().default(true),
    isEvaluator: z.boolean().default(true),
    feedbackRequired: z.boolean().default(true),
});

export const createPipelineSchema = z.object({
    applicationId: z.string().min(1),
    ownerUserId: z.string().optional(),
    metadata: z.record(z.string(), z.unknown()).optional(),
});

export const pipelineDecisionSchema = z.object({
    decision: z.enum(['selected', 'rejected', 'hold', 'withdrawn']),
    reason: z.string().max(2000).optional().default(''),
    visibility: z.enum(['internal', 'company', 'tpo_shared', 'student_shared_summary']).optional().default('internal'),
    force: z.boolean().optional().default(false),
});

export const cancelPipelineSchema = z.object({
    reason: z.string().min(1).max(2000),
    applicationStage: z.enum(['shortlisted', 'rejected']).optional(),
});

export const createRoundSchema = z.object({
    name: z.string().min(1).max(255).default('Interview'),
    type: roundTypeSchema.default('general'),
    sequence: z.number().int().min(1).optional(),
    format: formatSchema.optional(),
    preparationNotes: z.string().max(5000).optional().default(''),
    candidateInstructions: z.string().max(3000).optional().default(''),
    plannedScorecardTemplateId: z.string().optional(),
    autoAdvance: z.boolean().default(false),
});

export const updateRoundSchema = createRoundSchema.partial().extend({
    status: roundStatusSchema.optional(),
    outcome: roundOutcomeSchema.optional(),
});

export const scheduleRoundSchema = z.object({
    scheduledAt: z.string().datetime({ offset: true }),
    timezone: z.string().min(1).max(64).default('Asia/Kolkata'),
    durationMinutes: z.number().int().min(15).max(480).default(60),
    interviewType: z.enum(['careernest', 'external']).default('careernest'),
    format: formatSchema.default('video_call'),
    meetingLink: z.union([z.string().url(), z.literal('')]).optional().default(''),
    candidateInstructions: z.string().max(3000).optional().default(''),
    preparationNotes: z.string().max(5000).optional().default(''),
    notes: z.string().max(2000).optional().default(''),
    groupId: z.string().optional(),
    groupMemberId: z.string().optional(),
    sessionMode: sessionModeSchema.default('single_candidate'),
    participants: z.array(participantInputSchema).default([]),
    scorecardTemplateId: z.string().optional(),
    force: z.boolean().default(false),
    conflictReason: z.string().max(2000).optional().default(''),
    idempotencyKey: z.string().max(255).optional(),
});

export const rescheduleRoundSchema = z.object({
    scheduledAt: z.string().datetime({ offset: true }),
    timezone: z.string().min(1).max(64).default('Asia/Kolkata'),
    durationMinutes: z.number().int().min(15).max(480).optional(),
    reason: z.string().min(1).max(2000),
    idempotencyKey: z.string().max(255).optional(),
});

export const cancelRoundSchema = z.object({
    reason: z.string().min(1).max(2000),
    cancelRound: z.boolean().default(false),
    idempotencyKey: z.string().max(255).optional(),
});

export const completeRoundSchema = z.object({
    outcome: z.enum(['pass', 'fail', 'hold', 'no_show', 'skipped']),
    notes: z.string().max(2000).optional().default(''),
    force: z.boolean().default(false),
    idempotencyKey: z.string().max(255).optional(),
});

export const feedbackDraftSchema = z.object({
    participantId: z.string().min(1),
    recommendation: z.enum(['strong_yes', 'yes', 'mixed', 'no', 'strong_no', 'hold']).default('hold'),
    roundOutcomeVote: z.enum(['pass', 'fail', 'hold', 'no_show']).default('hold'),
    overallScore: z.number().min(0).max(100).optional(),
    ratings: z.array(z.object({
        criterionId: z.string(),
        score: z.number().min(0).max(100).optional(),
        comment: z.string().max(2000).optional(),
    })).default([]),
    privateNotes: z.string().max(10000).optional().default(''),
    summary: z.string().max(3000).optional().default(''),
    strengths: z.string().max(3000).optional().default(''),
    concerns: z.string().max(3000).optional().default(''),
    visibility: z.enum(['internal', 'company', 'tpo_shared', 'student_shared_summary']).default('internal'),
});

export const liveScoreDraftSchema = z.object({
    feedbackId: z.string().optional(),
    participantId: z.string(),
    groupMemberId: z.string().optional(),
    ratings: z.array(z.object({
        criterionId: z.string(),
        score: z.number().min(0).max(100).optional(),
        comment: z.string().max(2000).optional(),
    })).default([]),
    privateNotes: z.string().max(10000).optional().default(''),
    panelSignal: z.enum(['none', 'concern', 'strong_signal', 'follow_up_needed']).optional().default('none'),
    clientVersion: z.number().int().optional(),
});

export const sessionEventsSchema = z.object({
    events: z.array(z.object({
        eventType: z.string().min(1).max(128),
        eventAt: z.string().datetime({ offset: true }).optional(),
        payload: z.record(z.string(), z.unknown()).optional(),
    })).min(1).max(50),
});

export const heartbeatSchema = z.object({
    participantId: z.string().optional(),
    mediaState: z.record(z.string(), z.unknown()).optional(),
});

export const availabilitySchema = z.object({
    companyId: z.string().optional(),
    userId: z.string().optional(),
    externalEmail: z.string().email().optional(),
    roleScope: z.enum(['interviewer', 'coordinator', 'hiring_manager', 'room']),
    availabilityType: z.enum(['weekly_rule', 'date_override', 'blackout', 'capacity_override']),
    weekday: z.number().int().min(0).max(6).optional(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    startMinute: z.number().int().min(0).max(1440),
    endMinute: z.number().int().min(0).max(1440),
    timezone: z.string().min(1).max(64).default('Asia/Kolkata'),
    capacity: z.number().int().min(1).max(100).default(1),
});

export const generateSlotsSchema = z.object({
    driveId: z.string(),
    applicationIds: z.array(z.string()).min(1).max(500),
    roundType: roundTypeSchema,
    durationMinutes: z.number().int().min(15).max(480),
    timezone: z.string().min(1).default('Asia/Kolkata'),
    dateRange: z.object({
        from: z.string().datetime({ offset: true }),
        to: z.string().datetime({ offset: true }),
    }),
    interviewerRequirements: z.array(z.object({
        role: z.enum(['interviewer', 'observer', 'coordinator', 'hiring_manager']),
        skills: z.array(z.string()).optional().default([]),
        count: z.number().int().min(1).max(10).default(1),
        requiredUserIds: z.array(z.string()).optional().default([]),
    })).min(1),
    groupSize: z.number().int().min(1).max(20).default(1),
    bufferMinutes: z.number().int().min(0).max(60).default(10),
    loadBalanceStrategy: z.enum(['least_loaded', 'round_robin', 'skill_match', 'manual_priority']).default('least_loaded'),
});

export const createGroupSchema = scheduleRoundSchema.extend({
    driveId: z.string(),
    name: z.string().min(1).max(255),
    groupType: z.enum(['group_discussion', 'assessment_center', 'bulk_screening', 'panel_briefing']),
    applicationIds: z.array(z.string()).min(1).max(100),
    instructions: z.string().max(3000).optional().default(''),
    internalNotes: z.string().max(5000).optional().default(''),
});

