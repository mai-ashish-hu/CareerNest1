export type InterviewFormat = 'video_call' | 'in_person' | 'phone' | 'assignment';
export type InterviewStatus = 'scheduled' | 'ongoing' | 'completed' | 'cancelled' | 'no_show';
export type InterviewResult = 'pending' | 'pass' | 'fail';
export type InterviewRoundStatus = 'planned' | 'ready_to_schedule' | 'scheduled' | 'active' | 'feedback_pending' | 'completed' | 'skipped' | 'cancelled' | 'no_show';
export type InterviewRoundOutcome = 'pending' | 'pass' | 'fail' | 'hold' | 'no_show' | 'skipped';
export type InterviewRoundType = 'screening' | 'technical' | 'coding' | 'managerial' | 'hr' | 'group_discussion' | 'assignment' | 'general' | 'custom';
export type InterviewPipelineStatus = 'draft' | 'active' | 'completed' | 'cancelled' | 'archived';
export type InterviewPipelineDecision = 'pending' | 'selected' | 'rejected' | 'hold' | 'withdrawn';
export type InterviewFeedbackStatus = 'draft' | 'submitted' | 'reopened' | 'overridden' | 'void';
export type InterviewParticipantRole = 'candidate' | 'interviewer' | 'observer' | 'coordinator';
export type InterviewRoomPermission = 'publisher' | 'subscriber' | 'moderator';
export type InterviewAttendanceStatus = 'invited' | 'accepted' | 'declined' | 'joined' | 'left' | 'no_show' | 'removed';

export interface Interview {
    $id: string;
    tenantId: string;
    applicationId: string;
    driveId: string;
    studentId: string;
    companyId: string;
    scheduledAt: string;
    durationMinutes: number;
    format: InterviewFormat;
    roomId?: string;
    meetingLink?: string;
    interviewerName?: string;
    interviewerEmail?: string;
    notes?: string;
    status: InterviewStatus;
    feedback?: string;
    result: InterviewResult;
    pipelineId?: string;
    roundId?: string;
    roundSequence?: number;
    roundName?: string;
    sessionMode?: 'single_candidate' | 'group_discussion' | 'assessment_center' | 'panel_only';
    interviewType?: 'careernest' | 'external';
    timezone?: string;
    scheduledEndAt?: string;
    actualStartedAt?: string;
    actualEndedAt?: string;
    feedbackStatus?: 'not_required' | 'pending' | 'partial' | 'submitted' | 'overdue';
    rescheduleCount?: number;
    isLegacy?: boolean;
    activeScheduleKey?: string;
    version?: number;
    $createdAt: string;
    $updatedAt: string;
}

export interface InterviewPipeline {
    $id: string;
    tenantId: string;
    applicationId: string;
    driveId: string;
    studentId: string;
    companyId: string;
    status: InterviewPipelineStatus;
    decision: InterviewPipelineDecision;
    currentRoundId?: string;
    currentRoundSequence?: number;
    currentRoundName?: string;
    currentRoundStatus?: InterviewRoundStatus;
    nextInterviewAt?: string;
    lastActivityAt: string;
    source: 'legacy_interview' | 'manual' | 'bulk_schedule' | 'drive_template';
    roundSummaryJson?: string;
    slaStatus?: 'on_track' | 'at_risk' | 'breached';
    ownerUserId?: string;
    version: number;
}

export interface InterviewRound {
    $id: string;
    tenantId: string;
    pipelineId: string;
    applicationId: string;
    driveId: string;
    studentId: string;
    companyId: string;
    sequence: number;
    name: string;
    type: InterviewRoundType;
    status: InterviewRoundStatus;
    outcome: InterviewRoundOutcome;
    format?: InterviewFormat;
    scheduledInterviewId?: string;
    scheduledAt?: string;
    durationMinutes?: number;
    timezone?: string;
    requiredFeedbackCount: number;
    submittedFeedbackCount: number;
    autoAdvance: boolean;
    version: number;
}

export interface InterviewParticipant {
    $id: string;
    tenantId: string;
    pipelineId: string;
    roundId: string;
    interviewId: string;
    applicationId: string;
    driveId: string;
    studentId?: string;
    companyId: string;
    userId?: string;
    externalEmail?: string;
    displayName: string;
    role: InterviewParticipantRole;
    roomPermission: InterviewRoomPermission;
    isRequired: boolean;
    isEvaluator: boolean;
    feedbackRequired: boolean;
    attendanceStatus: InterviewAttendanceStatus;
    agoraUid?: number;
    ablyClientId?: string;
}

export interface CreateInterviewInput {
    applicationId: string;
    scheduledAt: string;
    durationMinutes?: number;
    format: InterviewFormat;
    meetingLink?: string;
    interviewerName?: string;
    interviewerEmail?: string;
    notes?: string;
}
