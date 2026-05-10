import { Calendar, CheckCircle2, Clock, MessageSquare, Rows3, Users, Video } from 'lucide-react';
import { useState } from 'react';
import { Card, EmptyState, Tabs } from '@careernest/ui';
import type { LoaderFunctionArgs, MetaFunction } from '@remix-run/node';
import { json } from '@remix-run/node';
import { Link, useLoaderData } from '@remix-run/react';
import { requireCompanyUserSession } from '~/utils/company.server';
import { api } from '@careernest/lib';

export const meta: MetaFunction = () => [{ title: 'Interview Pipeline – Company – CareerNest' }];

const IST_TIME_ZONE = 'Asia/Kolkata';

export async function loader({ request }: LoaderFunctionArgs) {
    const { token } = await requireCompanyUserSession(request);
    const [pipelineRes, interviewRes, feedbackRes, groupRes, analyticsRes] = await Promise.all([
        api.interviewPipelines.list(token, 'limit=100&status=active').catch(() => ({ data: [], total: 0 })),
        api.interviews.list(token, 'limit=100&upcoming=true').catch(() => ({ data: [], total: 0 })),
        api.interviewFeedback.due(token).catch(() => ({ data: [] })),
        api.interviewGroups.list(token, 'limit=50').catch(() => ({ data: [] })),
        api.interviewAnalytics.funnel(token).catch(() => ({ data: null })),
    ]) as any[];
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

function StatusPill({ value }: { value?: string }) {
    const text = (value || 'pending').replace(/_/g, ' ');
    return <span className="inline-flex rounded-md border border-surface-200 bg-surface-50 px-2 py-0.5 text-xs font-medium capitalize text-surface-700">{text}</span>;
}

export default function CompanyInterviewsPage() {
    const { pipelines, interviews, feedbackDue, groups, analytics, basePath } = useLoaderData<typeof loader>() as any;
    const [activeTab, setActiveTab] = useState('pipeline');
    const metrics = analytics?.metricsJson ? JSON.parse(analytics.metricsJson) : {};
    const tabs = [
        { id: 'pipeline', label: 'Pipeline' },
        { id: 'calendar', label: 'Calendar' },
        { id: 'feedback', label: 'Feedback Due' },
        { id: 'groups', label: 'Group Sessions' },
        { id: 'analytics', label: 'Analytics' },
    ];

    return (
        <div className="space-y-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-surface-900">Interview Operations</h1>
                    <p className="text-sm text-surface-500">Pipelines, calendar, feedback, and group sessions.</p>
                </div>
                <Link to="/drives" className="inline-flex items-center justify-center rounded-md bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700">
                    Schedule from Drive
                </Link>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
                <Card className="p-4"><Rows3 className="mb-2 h-4 w-4 text-primary-600" /><p className="text-2xl font-bold">{pipelines.length}</p><p className="text-xs text-surface-500">Active pipelines</p></Card>
                <Card className="p-4"><Calendar className="mb-2 h-4 w-4 text-blue-600" /><p className="text-2xl font-bold">{interviews.length}</p><p className="text-xs text-surface-500">Upcoming sessions</p></Card>
                <Card className="p-4"><MessageSquare className="mb-2 h-4 w-4 text-amber-600" /><p className="text-2xl font-bold">{feedbackDue.length}</p><p className="text-xs text-surface-500">Feedback due</p></Card>
                <Card className="p-4"><Users className="mb-2 h-4 w-4 text-emerald-600" /><p className="text-2xl font-bold">{groups.length}</p><p className="text-xs text-surface-500">Group sessions</p></Card>
            </div>

            <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />
            {activeTab === 'pipeline' && (
                <div className="space-y-3">
                    {pipelines.map((pipeline: any) => (
                        <Card key={pipeline.$id} className="p-4">
                            <div className="grid gap-3 md:grid-cols-[1fr_auto]">
                                <div>
                                    <div className="mb-2 flex flex-wrap items-center gap-2">
                                        <h2 className="text-sm font-semibold text-surface-900">Application {pipeline.applicationId}</h2>
                                        <StatusPill value={pipeline.currentRoundStatus || pipeline.status} />
                                        <StatusPill value={pipeline.decision} />
                                    </div>
                                    <p className="text-sm text-surface-600">{pipeline.currentRoundName || 'Round pending'} · {formatDate(pipeline.nextInterviewAt)}</p>
                                </div>
                                <Link to={`/interviews?pipelineId=${pipeline.$id}`} className="text-sm font-medium text-primary-600">Open timeline</Link>
                            </div>
                        </Card>
                    ))}
                    {pipelines.length === 0 && <EmptyState icon={<Rows3 size={24} />} title="No active pipelines" description="Shortlisted candidates will appear here after scheduling." />}
                </div>
            )}

            {activeTab === 'calendar' && (
                <div className="space-y-3">
                    {interviews.map((iv: any) => (
                        <Card key={iv.$id} className="flex items-center justify-between gap-3 p-4">
                            <div><p className="text-sm font-semibold">{iv.roundName || 'Interview'}</p><p className="text-xs text-surface-500">{formatDate(iv.scheduledAt)} · {iv.durationMinutes || 60} min</p></div>
                            {iv.roomId && <button type="button" onClick={() => window.open(`${basePath}/interview/${iv.roomId}`, '_blank')} className="rounded-md bg-primary-600 px-3 py-2 text-xs font-medium text-white"><Video className="mr-1 inline h-3.5 w-3.5" />Join</button>}
                        </Card>
                    ))}
                </div>
            )}

            {activeTab === 'feedback' && (
                <div className="space-y-3">
                    {feedbackDue.map((fb: any) => <Card key={fb.$id} className="p-4"><p className="text-sm font-semibold">{fb.evaluatorName}</p><p className="text-xs text-surface-500">Round {fb.roundId} · {fb.status}</p></Card>)}
                    {feedbackDue.length === 0 && <EmptyState icon={<CheckCircle2 size={24} />} title="No feedback due" description="Submitted feedback queues are clear." />}
                </div>
            )}

            {activeTab === 'groups' && (
                <div className="space-y-3">
                    {groups.map((group: any) => <Card key={group.$id} className="p-4"><p className="text-sm font-semibold">{group.name}</p><p className="text-xs text-surface-500">{formatDate(group.scheduledAt)} · {group.candidateCount || 0} candidates</p></Card>)}
                </div>
            )}

            {activeTab === 'analytics' && (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                    <Card className="p-4"><Clock className="mb-2 h-4 w-4" /><p className="text-xl font-bold">{metrics.roundScheduledCount || 0}</p><p className="text-xs text-surface-500">Rounds scheduled</p></Card>
                    <Card className="p-4"><CheckCircle2 className="mb-2 h-4 w-4" /><p className="text-xl font-bold">{metrics.roundCompletedCount || 0}</p><p className="text-xs text-surface-500">Rounds completed</p></Card>
                    <Card className="p-4"><MessageSquare className="mb-2 h-4 w-4" /><p className="text-xl font-bold">{metrics.feedbackPendingCount || 0}</p><p className="text-xs text-surface-500">Feedback pending</p></Card>
                </div>
            )}
        </div>
    );
}
