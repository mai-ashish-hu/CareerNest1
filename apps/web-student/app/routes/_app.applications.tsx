import { useState } from 'react';
import { FileText, CheckCircle2, Clock, XCircle, Calendar, Briefcase, Video, MapPin, Phone } from 'lucide-react';
import { Badge, EmptyState, Tabs, ProgressSteps } from '@careernest/ui';
import type { MetaFunction, LoaderFunctionArgs } from '@remix-run/node';
import { json } from '@remix-run/node';
import { useLoaderData, Link } from '@remix-run/react';
import { requireUserSession } from '~/auth.server';
import { api } from '@careernest/lib';
import { MetricCard, MetricGrid } from '~/components/StudentPageHero';

export const meta: MetaFunction = () => [{ title: 'Applications – Student – CareerNest' }];

interface InterviewInfo {
    id: string;
    scheduledAt: string;
    durationMinutes: number;
    format: string;
    roomId?: string;
    interviewerName?: string;
    status: string;
}

interface AppItem {
    id: string;
    driveTitle: string;
    company: string;
    stage: string;
    appliedAt: string;
    updatedAt: string;
    interview?: InterviewInfo;
}

const applicationStages = [
    { id: 'applied', label: 'Applied' },
    { id: 'under_review', label: 'Review' },
    { id: 'shortlisted', label: 'Shortlisted' },
    { id: 'interview_scheduled', label: 'Interview' },
    { id: 'selected', label: 'Selected' },
];

const stageLabels: Record<string, string> = {
    applied: 'Applied', under_review: 'Under Review', shortlisted: 'Shortlisted',
    interview_scheduled: 'Interview', selected: 'Selected', rejected: 'Rejected',
};
const stageColors: Record<string, string> = {
    applied: 'bg-blue-50 text-blue-700', under_review: 'bg-amber-50 text-amber-700',
    shortlisted: 'bg-cyan-50 text-cyan-700', interview_scheduled: 'bg-purple-50 text-purple-700',
    selected: 'bg-green-50 text-green-700', rejected: 'bg-red-50 text-red-700',
};

const formatIcon: Record<string, React.ReactNode> = {
    video_call: <Video size={13} />,
    in_person: <MapPin size={13} />,
    phone: <Phone size={13} />,
};

function getInterviewDisplayState(interview?: InterviewInfo) {
    if (!interview) return 'none' as const;
    if (interview.status === 'cancelled') return 'cancelled' as const;
    if (interview.status === 'completed') return 'completed' as const;

    const scheduledAtMs = interview.scheduledAt ? new Date(interview.scheduledAt).getTime() : 0;
    const durationMs = Math.max(interview.durationMinutes || 0, 0) * 60 * 1000;
    const endedAtMs = scheduledAtMs + durationMs;

    if (scheduledAtMs && endedAtMs <= Date.now()) {
        return 'completed' as const;
    }

    return 'upcoming' as const;
}

export async function loader({ request }: LoaderFunctionArgs) {
    const { token, user } = await requireUserSession(request);
    const tenantId = user.tenantId;

    const [appsRes, drivesRes, interviewsRes] = await Promise.all([
        api.applications.list(token, 'limit=100').catch(() => ({ data: [], total: 0 })) as Promise<{ data: any[]; total: number }>,
        api.drives.list(token, `${tenantId ? `tenantId=${tenantId}&` : ''}limit=500`).catch(() => ({ data: [] })) as Promise<{ data: any[] }>,
        api.interviews.list(token, 'limit=100').catch(() => ({ data: [] })) as Promise<{ data: any[] }>,
    ]);

    const driveMap = new Map<string, { title: string; company: string }>();
    for (const d of (drivesRes.data || [])) {
        const companyRef = d.companies;
        const companyName = Array.isArray(companyRef)
            ? (companyRef[0]?.name || 'Unknown Company')
            : (companyRef?.name || 'Unknown Company');
        driveMap.set(d.$id, { title: d.title || '', company: companyName });
    }

    const interviewMap = new Map<string, InterviewInfo>();
    for (const iv of (interviewsRes.data || [])) {
        if (!iv.applicationId) continue;
        interviewMap.set(iv.applicationId, {
            id: iv.$id || '',
            scheduledAt: iv.scheduledAt || '',
            durationMinutes: iv.durationMinutes || 60,
            format: iv.format || 'in_person',
            roomId: iv.roomId || undefined,
            interviewerName: iv.interviewerName || undefined,
            status: iv.status || 'scheduled',
        });
    }

    const applications: AppItem[] = (appsRes.data || []).map((a: any) => {
        const drive = driveMap.get(a.driveId) || { title: 'Unknown Drive', company: '' };
        return {
            id: a.$id || '',
            driveTitle: drive.title,
            company: drive.company,
            stage: a.stage || 'applied',
            appliedAt: a.appliedAt || a.$createdAt || '',
            updatedAt: a.$updatedAt || '',
            interview: interviewMap.get(a.$id || ''),
        };
    });

    return json({ applications });
}

export default function Applications() {
    const { applications } = useLoaderData<typeof loader>() as { applications: AppItem[] };
    const [activeTab, setActiveTab] = useState('all');
    const activeCount = applications.filter(a => !['selected', 'rejected'].includes(a.stage)).length;
    const selectedCount = applications.filter(a => a.stage === 'selected').length;
    const rejectedCount = applications.filter(a => a.stage === 'rejected').length;

    const tabs = [
        { id: 'all', label: 'All', count: applications.length },
        { id: 'active', label: 'In Progress', count: activeCount },
        { id: 'selected', label: 'Selected', count: selectedCount },
        { id: 'rejected', label: 'Rejected', count: rejectedCount },
    ];

    const filtered = applications.filter((a) => {
        if (activeTab === 'all') return true;
        if (activeTab === 'active') return !['selected', 'rejected'].includes(a.stage);
        return a.stage === activeTab;
    });

    return (
        <div className="space-y-6 animate-fade-in">
            {/* Metrics */}
            <MetricGrid>
                <MetricCard label="Total" value={applications.length} icon={<FileText size={18} />} />
                <MetricCard label="In Progress" value={activeCount} icon={<Clock size={18} />} />
                <MetricCard label="Selected" value={selectedCount} icon={<CheckCircle2 size={18} />} />
                <MetricCard label="Rejected" value={rejectedCount} icon={<XCircle size={18} />} />
            </MetricGrid>

            {/* Tabs */}
            <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

            {/* Application List */}
            {filtered.length > 0 ? (
                <div className="space-y-3">
                    {filtered.map((app) => (
                        <div key={app.id} className="rounded-lg border border-surface-200 bg-white overflow-hidden">
                            <div className="p-4">
                                <div className="flex items-center justify-between">
                                    <div className="min-w-0">
                                        <h3 className="text-sm font-semibold text-surface-900">{app.driveTitle}</h3>
                                        {app.company && <p className="text-xs text-surface-500 mt-0.5">{app.company}</p>}
                                    </div>
                                    <Badge variant={stageColors[app.stage] || 'bg-surface-100 text-surface-600'}>
                                        {stageLabels[app.stage] || app.stage}
                                    </Badge>
                                </div>
                                <div className="flex items-center gap-4 mt-2 text-xs text-surface-400">
                                    <span className="flex items-center gap-1">
                                        <Calendar size={11} /> Applied {app.appliedAt ? new Date(app.appliedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '–'}
                                    </span>
                                    <span className="flex items-center gap-1">
                                        <Clock size={11} /> Updated {app.updatedAt ? new Date(app.updatedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '–'}
                                    </span>
                                </div>

                                {/* Interview Info */}
                                {app.interview && getInterviewDisplayState(app.interview) !== 'cancelled' && (
                                    <div className="mt-3 flex items-center justify-between rounded-md bg-purple-50 px-3 py-2">
                                        <div className="flex items-center gap-2">
                                            <span className="text-purple-600">
                                                {formatIcon[app.interview.format] || <Calendar size={13} />}
                                            </span>
                                            <div>
                                                <p className="text-xs font-medium text-purple-900">
                                                    Interview {app.interview.format === 'video_call' ? '(Video)' : app.interview.format === 'phone' ? '(Phone)' : '(In Person)'}
                                                </p>
                                                <p className="text-xs text-purple-600">
                                                    {app.interview.scheduledAt
                                                        ? new Date(app.interview.scheduledAt).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
                                                        + ' at ' + new Date(app.interview.scheduledAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
                                                        : 'Date TBD'}
                                                    {' · '}{app.interview.durationMinutes} min
                                                </p>
                                            </div>
                                        </div>
                                        {app.interview.format === 'video_call' && app.interview.roomId ? (
                                            getInterviewDisplayState(app.interview) === 'completed' ? (
                                                <span className="rounded-md bg-surface-200 px-3 py-1.5 text-xs font-medium text-surface-700">
                                                    Interview Completed
                                                </span>
                                            ) : (
                                                <Link
                                                    to={`/interview/${app.interview.roomId}`}
                                                    className="rounded-md bg-purple-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-purple-700"
                                                >
                                                    Join Interview
                                                </Link>
                                            )
                                        ) : null}
                                    </div>
                                )}

                                {/* Progress Steps */}
                                {app.stage !== 'rejected' && (
                                    <div className="mt-4 pt-3 border-t border-surface-100">
                                        <ProgressSteps steps={applicationStages} currentStep={app.stage} />
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            ) : (
                <div className="rounded-lg border border-surface-200 bg-white">
                    <EmptyState
                        icon={<Briefcase size={20} />}
                        title="No applications"
                        description={activeTab === 'all' ? 'Browse drives to get started.' : 'No applications in this category.'}
                    />
                </div>
            )}
        </div>
    );
}
