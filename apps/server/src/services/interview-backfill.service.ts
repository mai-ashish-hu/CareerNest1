import { rawDatabases as databases } from '../config/appwrite';
import { env } from '../config/env';
import { Query } from 'node-appwrite';
import { activeScheduleKey, listAllDocuments, nowIso, type AppwriteDoc } from './interview-utils';
import { interviewPipelineService } from './interview-pipeline.service';
import { interviewRoundService } from './interview-round.service';
import { interviewParticipantService } from './interview-participant.service';
import { interviewSessionLogService } from './interview-session-log.service';

export interface InterviewBackfillResult {
    dryRun: boolean;
    scannedCount: number;
    wouldCreate: { pipelines: number; rounds: number; participants: number; feedback: number; sessionLogs: number };
    wouldUpdate: { interviews: number };
    reusableExisting: { pipelines: number; rounds: number };
    conflicts: Array<{ interviewId: string; applicationId?: string; conflictType: string; message: string }>;
    validationErrors: Array<{ interviewId: string; field: string; message: string }>;
}

function mapInterviewStatus(status: string): string {
    if (status === 'scheduled') return 'scheduled';
    if (status === 'ongoing') return 'active';
    if (status === 'completed') return 'completed';
    if (status === 'cancelled') return 'cancelled';
    if (status === 'no_show') return 'no_show';
    return 'planned';
}

export class InterviewBackfillService {
    async run(tenantId: string, actorUserId: string, dryRun: boolean): Promise<InterviewBackfillResult> {
        const report: InterviewBackfillResult = {
            dryRun,
            scannedCount: 0,
            wouldCreate: { pipelines: 0, rounds: 0, participants: 0, feedback: 0, sessionLogs: 0 },
            wouldUpdate: { interviews: 0 },
            reusableExisting: { pipelines: 0, rounds: 0 },
            conflicts: [],
            validationErrors: [],
        };
        const interviews = await listAllDocuments(env.COLLECTION_INTERVIEWS, [
            Query.equal('tenantId', tenantId),
        ]);
        report.scannedCount = interviews.length;
        const sequenceByApplication = new Map<string, number>();

        for (const interview of interviews) {
            if (interview.pipelineId && interview.roundId) continue;
            const required = ['applicationId', 'driveId', 'studentId', 'companyId', 'scheduledAt'];
            for (const field of required) {
                if (!interview[field]) {
                    report.validationErrors.push({ interviewId: interview.$id, field, message: `Missing ${field}` });
                }
            }
            if (report.validationErrors.some((error) => error.interviewId === interview.$id)) continue;
            report.wouldUpdate.interviews += 1;
            const seq = (sequenceByApplication.get(interview.applicationId) || 0) + 1;
            sequenceByApplication.set(interview.applicationId, seq);
            const existingPipeline = await interviewPipelineService.getByApplication(tenantId, interview.applicationId).catch(() => null);
            if (existingPipeline) report.reusableExisting.pipelines += 1; else report.wouldCreate.pipelines += 1;
            report.wouldCreate.rounds += existingPipeline ? 0 : 1;
            report.wouldCreate.participants += 1 + (interview.interviewerName || interview.interviewerEmail ? 1 : 0);
            report.wouldCreate.feedback += interview.feedback || interview.result ? 1 : 0;
            report.wouldCreate.sessionLogs += 1;

            if (dryRun) continue;

            const pipeline = await interviewPipelineService.createForApplication({
                tenantId,
                applicationId: interview.applicationId,
                actorUserId,
                source: 'legacy_interview',
            });
            let round = (await interviewRoundService.listForPipeline(tenantId, pipeline.$id)).find((item) => Number(item.sequence) === seq);
            if (!round) {
                round = await interviewRoundService.create(tenantId, pipeline.$id, {
                    sequence: seq,
                    name: seq === 1 ? 'Interview' : `Interview ${seq}`,
                    type: 'general',
                    format: interview.format,
                });
            }
            await databases.updateDocument(env.APPWRITE_DATABASE_ID, env.COLLECTION_INTERVIEWS, interview.$id, {
                pipelineId: pipeline.$id,
                roundId: round.$id,
                roundSequence: seq,
                roundName: round.name,
                timezone: interview.timezone || 'Asia/Kolkata',
                scheduledEndAt: interview.scheduledEndAt || new Date(new Date(interview.scheduledAt).getTime() + Number(interview.durationMinutes || 60) * 60_000).toISOString(),
                rescheduleCount: interview.rescheduleCount || 0,
                isLegacy: true,
                sessionMode: interview.sessionMode || 'single_candidate',
                feedbackStatus: interview.feedback ? 'submitted' : 'not_required',
                recordingConsentStatus: interview.recordingConsentStatus || 'not_requested',
                activeScheduleKey: activeScheduleKey(tenantId, round.$id, interview.status, interview.$id),
                version: interview.version || 1,
            });
            await interviewParticipantService.ensureCandidate({ ...interview, pipelineId: pipeline.$id, roundId: round.$id }, 'Candidate');
            if (interview.interviewerName || interview.interviewerEmail) {
                await interviewParticipantService.create({
                    tenantId,
                    pipelineId: pipeline.$id,
                    roundId: round.$id,
                    interviewId: interview.$id,
                    applicationId: interview.applicationId,
                    driveId: interview.driveId,
                    companyId: interview.companyId,
                    externalEmail: interview.interviewerEmail,
                    displayName: interview.interviewerName || interview.interviewerEmail || 'Interviewer',
                    role: 'interviewer',
                    isRequired: true,
                    isEvaluator: true,
                    feedbackRequired: false,
                }).catch(() => undefined);
            }
            await interviewRoundService.update(tenantId, round.$id, {
                status: mapInterviewStatus(interview.status),
                outcome: interview.result === 'pass' || interview.result === 'fail' ? interview.result : 'pending',
            }).catch(() => undefined);
            await interviewSessionLogService.append({
                tenantId,
                pipelineId: pipeline.$id,
                roundId: round.$id,
                interviewId: interview.$id,
                roomId: interview.roomId || interview.$id,
                eventType: 'legacy_interview_backfilled',
                eventAt: nowIso(),
                source: 'system_job',
            }).catch(() => undefined);
        }
        return report;
    }
}

export const interviewBackfillService = new InterviewBackfillService();
