import { rawDatabases as databases } from '../config/appwrite';
import { env } from '../config/env';
import { ID, Query } from 'node-appwrite';
import { ConflictError, NotFoundError } from '../utils/errors';
import { jobQueue } from '../jobs/queue';
import { activeScheduleKey, addMinutesIso, compactJson, DEFAULT_TIMEZONE, nowIso, parseJsonArray, uniqueId, type AppwriteDoc } from './interview-utils';
import { interviewRoundService } from './interview-round.service';
import { interviewParticipantService } from './interview-participant.service';
import { interviewPipelineService } from './interview-pipeline.service';
import { interviewSessionLogService } from './interview-session-log.service';

export class InterviewSchedulingService {
    private readonly databaseId = env.APPWRITE_DATABASE_ID;
    private readonly interviewCollectionId = env.COLLECTION_INTERVIEWS;

    async scheduleRound(tenantId: string, roundId: string, actorUserId: string, data: AppwriteDoc): Promise<AppwriteDoc> {
        const round = await interviewRoundService.getById(tenantId, roundId);
        if (!['ready_to_schedule', 'scheduled'].includes(round.status) && !data.force) {
            throw new ConflictError(`Cannot schedule round in status: ${round.status}`);
        }
        const active = await databases.listDocuments(this.databaseId, this.interviewCollectionId, [
            Query.equal('tenantId', tenantId),
            Query.equal('roundId', roundId),
            Query.equal('status', ['scheduled', 'ongoing']),
            Query.limit(1),
        ]);
        if (active.total > 0 && round.status !== 'scheduled') {
            throw new ConflictError('An active interview is already scheduled for this round');
        }

        const durationMinutes = Number(data.durationMinutes || 60);
        const interviewId = ID.unique();
        const needsRoom = (data.format || 'video_call') === 'video_call';
        const roomId = data.groupRoomId || (needsRoom ? `room_${uniqueId()}` : undefined);
        const interviewType = data.interviewType || (needsRoom ? 'careernest' : 'external');
        const participantInputs = Array.isArray(data.participants) ? data.participants : [];
        const feedbackRequiredCount = participantInputs.filter((p: AppwriteDoc) => p.feedbackRequired !== false && p.isEvaluator !== false).length;
        const scheduledEndAt = addMinutesIso(data.scheduledAt, durationMinutes);
        const interviewData: AppwriteDoc = {
            tenantId,
            applicationId: round.applicationId,
            driveId: round.driveId,
            studentId: round.studentId,
            companyId: round.companyId,
            pipelineId: round.pipelineId,
            roundId,
            roundSequence: round.sequence,
            roundName: round.name,
            groupId: data.groupId,
            groupMemberId: data.groupMemberId,
            sessionMode: data.sessionMode || 'single_candidate',
            interviewType,
            scheduledAt: data.scheduledAt,
            scheduledEndAt,
            durationMinutes,
            timezone: data.timezone || DEFAULT_TIMEZONE,
            format: data.format || 'video_call',
            roomId,
            meetingLink: needsRoom ? `/interview/${roomId}` : (data.meetingLink || ''),
            interviewerName: participantInputs.find((p: AppwriteDoc) => p.role === 'interviewer')?.displayName || '',
            interviewerEmail: participantInputs.find((p: AppwriteDoc) => p.externalEmail)?.externalEmail,
            notes: data.notes || '',
            status: 'scheduled',
            result: 'pending',
            feedbackStatus: feedbackRequiredCount > 0 ? 'pending' : 'not_required',
            recordingConsentStatus: 'not_requested',
            rescheduleCount: 0,
            isLegacy: false,
            activeScheduleKey: activeScheduleKey(tenantId, roundId, 'scheduled', interviewId),
            hostUserId: actorUserId,
            version: 1,
        };
        const interview = await databases.createDocument(this.databaseId, this.interviewCollectionId, interviewId, interviewData) as AppwriteDoc;
        const candidate = await interviewParticipantService.ensureCandidate(interview, 'Candidate');
        const panel = [];
        for (const participant of participantInputs) {
            panel.push(await interviewParticipantService.create({
                tenantId,
                pipelineId: round.pipelineId,
                roundId,
                interviewId,
                groupId: data.groupId,
                groupMemberId: data.groupMemberId,
                applicationId: round.applicationId,
                driveId: round.driveId,
                studentId: participant.role === 'candidate' ? round.studentId : undefined,
                companyId: round.companyId,
                ...participant,
            }));
        }
        await databases.updateDocument(this.databaseId, this.interviewCollectionId, interviewId, {
            participantSummaryJson: compactJson([candidate, ...panel].map((p) => ({
                participantId: p.$id,
                displayName: p.displayName,
                role: p.role,
                attendanceStatus: p.attendanceStatus,
                isEvaluator: p.isEvaluator,
            }))),
        }).catch(() => undefined);
        await interviewRoundService.markScheduled(tenantId, roundId, {
            interviewId,
            scheduledAt: data.scheduledAt,
            durationMinutes,
            timezone: data.timezone || DEFAULT_TIMEZONE,
            format: data.format || 'video_call',
            scorecardTemplateId: data.scorecardTemplateId,
            scorecardSnapshotJson: data.scorecardTemplateId ? compactJson([{ id: 'overall', label: 'Overall', weight: 1, scale: '0-100', required: false }]) : undefined,
            requiredFeedbackCount: feedbackRequiredCount,
        });
        await interviewPipelineService.activate(tenantId, round.pipelineId, actorUserId).catch(() => undefined);
        await interviewSessionLogService.append({
            tenantId,
            pipelineId: round.pipelineId,
            roundId,
            interviewId,
            roomId: roomId || interviewId,
            eventType: 'interview_scheduled',
            payload: { scheduledAt: data.scheduledAt, durationMinutes },
        }).catch(() => undefined);
        await this.queueScheduleNotifications(interview);
        return { ...interview, participants: [candidate, ...panel] };
    }

    async reschedule(tenantId: string, roundId: string, actorUserId: string, data: AppwriteDoc): Promise<AppwriteDoc> {
        const round = await interviewRoundService.getById(tenantId, roundId);
        if (!round.scheduledInterviewId) throw new NotFoundError('Scheduled interview');
        const interview = await databases.getDocument(this.databaseId, this.interviewCollectionId, round.scheduledInterviewId) as AppwriteDoc;
        if (interview.tenantId !== tenantId) throw new NotFoundError('Interview');
        if (interview.status !== 'scheduled') throw new ConflictError('Only scheduled interviews can be rescheduled');
        if (interview.actualStartedAt) throw new ConflictError('Cannot reschedule after the session has started');
        const history = parseJsonArray(interview.rescheduleHistoryJson);
        history.push({
            previousScheduledAt: interview.scheduledAt,
            previousDurationMinutes: interview.durationMinutes,
            previousTimezone: interview.timezone || DEFAULT_TIMEZONE,
            changedBy: actorUserId,
            changedAt: nowIso(),
            reason: data.reason,
        });
        const durationMinutes = Number(data.durationMinutes || interview.durationMinutes || 60);
        const updated = await databases.updateDocument(this.databaseId, this.interviewCollectionId, interview.$id, {
            scheduledAt: data.scheduledAt,
            scheduledEndAt: addMinutesIso(data.scheduledAt, durationMinutes),
            durationMinutes,
            timezone: data.timezone || interview.timezone || DEFAULT_TIMEZONE,
            rescheduleCount: Number(interview.rescheduleCount || 0) + 1,
            rescheduleHistoryJson: compactJson(history),
            version: Number(interview.version || 1) + 1,
        }) as AppwriteDoc;
        await interviewRoundService.markScheduled(tenantId, roundId, {
            interviewId: interview.$id,
            scheduledAt: data.scheduledAt,
            durationMinutes,
            timezone: data.timezone || DEFAULT_TIMEZONE,
            format: interview.format,
            requiredFeedbackCount: Number(round.requiredFeedbackCount || 0),
        });
        await interviewSessionLogService.append({
            tenantId,
            pipelineId: round.pipelineId,
            roundId,
            interviewId: interview.$id,
            roomId: interview.roomId || interview.$id,
            eventType: 'interview_rescheduled',
            payload: { reason: data.reason, scheduledAt: data.scheduledAt },
        }).catch(() => undefined);
        await jobQueue.add('interview.rescheduled.email', { interviewId: interview.$id, tenantId }, { jobId: `interview:${interview.$id}:rescheduled` });
        return updated;
    }

    async cancelRoundSession(tenantId: string, roundId: string, actorUserId: string, data: AppwriteDoc): Promise<AppwriteDoc> {
        const round = await interviewRoundService.getById(tenantId, roundId);
        if (!round.scheduledInterviewId) throw new NotFoundError('Scheduled interview');
        const interview = await databases.getDocument(this.databaseId, this.interviewCollectionId, round.scheduledInterviewId) as AppwriteDoc;
        const updated = await databases.updateDocument(this.databaseId, this.interviewCollectionId, interview.$id, {
            status: 'cancelled',
            cancelReason: data.reason,
            cancelledBy: actorUserId,
            cancelledAt: nowIso(),
            activeScheduleKey: activeScheduleKey(tenantId, roundId, 'cancelled', interview.$id),
            version: Number(interview.version || 1) + 1,
        }) as AppwriteDoc;
        await interviewRoundService.update(tenantId, roundId, { status: data.cancelRound ? 'cancelled' : 'ready_to_schedule' });
        await interviewSessionLogService.append({
            tenantId,
            pipelineId: round.pipelineId,
            roundId,
            interviewId: interview.$id,
            roomId: interview.roomId || interview.$id,
            eventType: 'interview_cancelled',
            payload: { reason: data.reason, cancelRound: Boolean(data.cancelRound) },
        }).catch(() => undefined);
        await jobQueue.add('interview.cancelled.email', { interviewId: interview.$id, tenantId }, { jobId: `interview:${interview.$id}:cancelled` });
        return updated;
    }

    private async queueScheduleNotifications(interview: AppwriteDoc): Promise<void> {
        await jobQueue.add('interview.scheduled.email', { interviewId: interview.$id, tenantId: interview.tenantId }, { jobId: `interview:${interview.$id}:scheduled` });
        const scheduledMs = new Date(interview.scheduledAt).getTime();
        const reminders = [
            ['candidate:24h', 24 * 60 * 60_000],
            ['candidate:1h', 60 * 60_000],
            ['candidate:10m', 10 * 60_000],
            ['panel:1h', 60 * 60_000],
            ['panel:10m', 10 * 60_000],
        ] as const;
        for (const [name, beforeMs] of reminders) {
            const delay = Math.max(0, scheduledMs - Date.now() - beforeMs);
            await jobQueue.add('interview.reminder.email', { interviewId: interview.$id, tenantId: interview.tenantId, reminder: name }, {
                delay,
                jobId: `interview:${interview.$id}:${name}`,
            });
        }
    }
}

export const interviewSchedulingService = new InterviewSchedulingService();
