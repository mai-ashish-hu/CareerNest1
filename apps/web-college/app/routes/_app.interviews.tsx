import { Calendar, CheckCircle2, Clock, MessageSquare, Rows3, Users, Video } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Card, EmptyState, Tabs } from '@careernest/ui';
import type { LoaderFunctionArgs, MetaFunction } from '@remix-run/node';
import { json } from '@remix-run/node';
import { Link, useLoaderData } from '@remix-run/react';
import { requireUserSession } from '~/auth.server';
import { api } from '@careernest/lib';

export const meta: MetaFunction = () => [{ title: 'Interview Operations - College - CareerNest' }];

const IST_TIME_ZONE = 'Asia/Kolkata';

type ApiListResponse = { data?: any[]; total?: number };

export async function loader({ request }: LoaderFunctionArgs) {
    const { token, user } = await requireUserSession(request);
    const tenantId = user.tenantId || '';
    const [pipelineRes, interviewRes, feedbackRes, groupRes, analyticsRes] = await Promise.all([
        api.interviewPipelines.list(token, `tenantId=${tenantId}&limit=100`).catch(() => ({ data: [], total: 0 })) as Promise<ApiListResponse>,
        api.interviews.list(token, `tenantId=${tenantId}&limit=100&upcoming=true`).catch(() => ({ data: [], total: 0 })) as Promise<ApiListResponse>,
        api.interviewFeedback.due(token).catch(() => ({ data: [] })) as Promise<ApiListResponse>,
        api.interviewGroups.list(token, `tenantId=${tenantId}&limit=50`).catch(() => ({ data: [] })) as Promise<ApiListResponse>,
        api.interviewAnalytics.funnel(token).catch(() => ({ data: null })) as Promise<{ data?: any }>,
    ]);

    return json({
        pipelines: pipelineRes.data || [],
        interviews: interviewRes.data || [],
        feedbackDue: feedbackRes.data || [],
        groups: groupRes.data || [],
        analytics: analyticsRes.data,
        basePath: (process.env.APP_BASE_PATH || '').replace(/\/+$/, ''),
    });
}

function formatDate(iso?: string) {
    if (!iso) return 'Not scheduled';
    return new Date(iso).toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: IST_TIME_ZONE,
    });
}

function statusLabel(value?: string) {
    return (value || 'pending').replace(/_/g, ' ');
}

function StatusPill({ value }: { value?: string }) {
    return (
        <span className="inline-flex rounded-md border border-surface-200 bg-surface-50 px-2 py-0.5 text-xs font-medium capitalize text-surface-700">
            {statusLabel(value)}
        </span>
    );
}

function parseMetrics(analytics: any) {
    if (!analytics?.metricsJson) return {};
    try {
        return JSON.parse(analytics.metricsJson);
    } catch {
        return {};
    }
}

export default function CollegeInterviewsPage() {
    const { pipelines, interviews, feedbackDue, groups, analytics, basePath } = useLoaderData<typeof loader>() as any;
    const [activeTab, setActiveTab] = useState('pipeline');
    const metrics = useMemo(() => parseMetrics(analytics), [analytics]);
    const blockedPipelines = pipelines.filter((pipeline: any) => ['feedback_pending', 'no_show'].includes(pipeline.currentRoundStatus)).length;
    const tabs = [
        { id: 'pipeline', label: 'Pipeline', count: pipelines.length },
        { id: 'calendar', label: 'Calendar', count: interviews.length },
        { id: 'feedback', label: 'Feedback Due', count: feedbackDue.length },
        { id: 'groups', label: 'Groups', count: groups.length },
        { id: 'analytics', label: 'Analytics' },
    ];

    return (
        <div className="space-y-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-surface-900">Interview Operations</h1>
                    <p className="text-sm text-surface-500">Track candidate pipelines, session readiness, feedback, and group rounds.</p>
                </div>
                <Link to="/drives" className="inline-flex items-center justify-center rounded-md bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700">
                    Schedule from Drive
                </Link>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
                <Card className="p-4">
                    <Rows3 className="mb-2 h-4 w-4 text-primary-600" />
                    <p className="text-2xl font-bold text-surface-900">{pipelines.length}</p>
                    <p className="text-xs text-surface-500">Candidate pipelines</p>
                </Card>
                <Card className="p-4">
                    <Calendar className="mb-2 h-4 w-4 text-blue-600" />
                    <p className="text-2xl font-bold text-surface-900">{interviews.length}</p>
                    <p className="text-xs text-surface-500">Upcoming sessions</p>
                </Card>
                <Card className="p-4">
                    <MessageSquare className="mb-2 h-4 w-4 text-amber-600" />
                    <p className="text-2xl font-bold text-surface-900">{feedbackDue.length}</p>
                    <p className="text-xs text-surface-500">Feedback items due</p>
                </Card>
                <Card className="p-4">
                    <Clock className="mb-2 h-4 w-4 text-rose-600" />
                    <p className="text-2xl font-bold text-surface-900">{blockedPipelines}</p>
                    <p className="text-xs text-surface-500">Need follow-up</p>
                </Card>
            </div>

            <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} className="overflow-x-auto" />

            {activeTab === 'pipeline' && (
                <div className="space-y-3">
                    {pipelines.map((pipeline: any) => (
                        <Card key={pipeline.$id} className="p-4">
                            <div className="grid gap-3 md:grid-cols-[1fr_auto] md:items-center">
                                <div>
                                    <div className="mb-2 flex flex-wrap items-center gap-2">
                                        <h2 className="text-sm font-semibold text-surface-900">Application {pipeline.applicationId}</h2>
                                        <StatusPill value={pipeline.currentRoundStatus || pipeline.status} />
                                        <StatusPill value={pipeline.decision} />
                                    </div>
                                    <p className="text-sm text-surface-600">{pipeline.currentRoundName || 'Round pending'} - {formatDate(pipeline.nextInterviewAt)}</p>
                                </div>
                                <Link to={`/applicants?applicationId=${pipeline.applicationId}`} className="text-sm font-medium text-primary-600 hover:text-primary-700">
                                    Open candidate
                                </Link>
                            </div>
                        </Card>
                    ))}
                    {pipelines.length === 0 && (
                        <EmptyState
                            icon={<Rows3 size={24} />}
                            title="No interview pipelines yet"
                            description="Shortlisted candidates appear here once an interview round is created or backfilled."
                            action={<Link to="/drives" className="text-sm font-medium text-primary-600 hover:text-primary-700">Review drives</Link>}
                        />
                    )}
                </div>
            )}

            {activeTab === 'calendar' && (
                <div className="space-y-3">
                    {interviews.map((interview: any) => (
                        <Card key={interview.$id} className="p-4">
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                <div>
                                    <p className="text-sm font-semibold text-surface-900">{interview.roundName || 'Interview'}</p>
                                    <p className="text-xs text-surface-500">{formatDate(interview.scheduledAt)} - {interview.durationMinutes || 60} min - {statusLabel(interview.status)}</p>
                                </div>
                                {interview.roomId && (
                                    <button type="button" onClick={() => window.open(`${basePath}/interview/${interview.roomId}`, '_blank')} className="inline-flex items-center justify-center rounded-md bg-primary-600 px-3 py-2 text-xs font-medium text-white hover:bg-primary-700">
                                        <Video className="mr-1 h-3.5 w-3.5" /> Join
                                    </button>
                                )}
                            </div>
                        </Card>
                    ))}
                    {interviews.length === 0 && <EmptyState icon={<Calendar size={24} />} title="No upcoming sessions" description="Scheduled round sessions will be listed here." />}
                </div>
            )}

            {activeTab === 'feedback' && (
                <div className="space-y-3">
                    {feedbackDue.map((feedback: any) => (
                        <Card key={feedback.$id} className="p-4">
                            <p className="text-sm font-semibold text-surface-900">{feedback.evaluatorName || 'Evaluator feedback'}</p>
                            <p className="text-xs text-surface-500">Round {feedback.roundId} - {statusLabel(feedback.status)}</p>
                        </Card>
                    ))}
                    {feedbackDue.length === 0 && <EmptyState icon={<CheckCircle2 size={24} />} title="Feedback queue clear" description="Submitted scorecards and pending items will appear here." />}
                </div>
            )}

            {activeTab === 'groups' && (
                <div className="space-y-3">
                    {groups.map((group: any) => (
                        <Card key={group.$id} className="p-4">
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                                <div>
                                    <p className="text-sm font-semibold text-surface-900">{group.name || 'Group session'}</p>
                                    <p className="text-xs text-surface-500">{formatDate(group.scheduledAt)} - {group.candidateCount || 0} candidates - {statusLabel(group.status)}</p>
                                </div>
                                <Users className="h-4 w-4 text-surface-400" />
                            </div>
                        </Card>
                    ))}
                    {groups.length === 0 && <EmptyState icon={<Users size={24} />} title="No group sessions" description="Group discussions and assessment centers will appear here." />}
                </div>
            )}

            {activeTab === 'analytics' && (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                    <Card className="p-4">
                        <Clock className="mb-2 h-4 w-4 text-blue-600" />
                        <p className="text-xl font-bold text-surface-900">{metrics.roundScheduledCount || 0}</p>
                        <p className="text-xs text-surface-500">Rounds scheduled</p>
                    </Card>
                    <Card className="p-4">
                        <CheckCircle2 className="mb-2 h-4 w-4 text-emerald-600" />
                        <p className="text-xl font-bold text-surface-900">{metrics.roundCompletedCount || 0}</p>
                        <p className="text-xs text-surface-500">Rounds completed</p>
                    </Card>
                    <Card className="p-4">
                        <MessageSquare className="mb-2 h-4 w-4 text-amber-600" />
                        <p className="text-xl font-bold text-surface-900">{metrics.feedbackPendingCount || 0}</p>
                        <p className="text-xs text-surface-500">Feedback pending</p>
                    </Card>
                </div>
            )}
        </div>
    );
}
