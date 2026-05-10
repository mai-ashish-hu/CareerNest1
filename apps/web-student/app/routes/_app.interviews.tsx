import { Calendar, CheckCircle2, Clock, Laptop, Video } from 'lucide-react';
import { Card, EmptyState } from '@careernest/ui';
import type { LoaderFunctionArgs, MetaFunction } from '@remix-run/node';
import { json } from '@remix-run/node';
import { Link, useLoaderData } from '@remix-run/react';
import { requireUserSession } from '~/auth.server';
import { api } from '@careernest/lib';

export const meta: MetaFunction = () => [{ title: 'Interview Journey – Student – CareerNest' }];

const IST_TIME_ZONE = 'Asia/Kolkata';

export async function loader({ request }: LoaderFunctionArgs) {
    const { token } = await requireUserSession(request);
    const [pipelinesRes, legacyRes] = await Promise.all([
        api.interviewPipelines.list(token, 'limit=50').catch(() => ({ data: [] })),
        api.interviews.list(token, 'limit=50').catch(() => ({ data: [] })),
    ]) as any[];
    return json({
        pipelines: pipelinesRes.data || [],
        legacyInterviews: legacyRes.data || [],
        basePath: (process.env.APP_BASE_PATH || '').replace(/\/+$/, ''),
    });
}

function formatDate(iso?: string) {
    if (!iso) return 'Pending';
    return new Date(iso).toLocaleString('en-IN', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: IST_TIME_ZONE,
    });
}

function studentStatus(value?: string) {
    if (value === 'scheduled') return 'Round scheduled';
    if (value === 'active') return 'Join available';
    if (value === 'feedback_pending') return 'Awaiting feedback';
    if (value === 'completed') return 'Interview completed';
    if (value === 'cancelled') return 'Cancelled';
    if (value === 'no_show') return 'Attendance needs review';
    return 'Next round pending';
}

export default function StudentInterviewsPage() {
    const { pipelines, legacyInterviews, basePath } = useLoaderData<typeof loader>() as any;
    const hasPipelines = pipelines.length > 0;
    const upcomingLegacy = legacyInterviews.filter((iv: any) => iv.status === 'scheduled');

    return (
        <div className="space-y-6 animate-fade-in">
            <div>
                <h1 className="text-xl font-bold text-surface-900">Interview Journey</h1>
                <p className="text-sm text-surface-500">Rounds, preparation, join windows, and results.</p>
            </div>

            {hasPipelines && (
                <div className="space-y-4">
                    {pipelines.map((pipeline: any) => {
                        const rounds = pipeline.rounds || [];
                        return (
                            <Card key={pipeline.$id} className="p-4">
                                <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                                    <div>
                                        <h2 className="text-sm font-semibold text-surface-900">Application {pipeline.applicationId}</h2>
                                        <p className="text-xs text-surface-500">Current: {pipeline.currentRoundName || 'Round pending'} · {studentStatus(pipeline.currentRoundStatus)}</p>
                                    </div>
                                    <span className="rounded-md bg-surface-100 px-2 py-1 text-xs font-medium capitalize text-surface-700">{pipeline.decision || 'pending'}</span>
                                </div>
                                <div className="space-y-3">
                                    {(rounds.length ? rounds : [pipeline]).map((round: any) => (
                                        <div key={round.$id || pipeline.$id} className="rounded-lg border border-surface-200 p-3">
                                            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                                                <div>
                                                    <p className="text-sm font-medium text-surface-900">{round.name || pipeline.currentRoundName || 'Interview round'}</p>
                                                    <p className="text-xs text-surface-500">{studentStatus(round.status || pipeline.currentRoundStatus)} · {formatDate(round.scheduledAt || pipeline.nextInterviewAt)}</p>
                                                </div>
                                                {round.scheduledInterviewId && (
                                                    <Link to={`/interview/${round.roomId || round.scheduledInterviewId}`} className="inline-flex items-center justify-center rounded-md bg-primary-600 px-3 py-2 text-xs font-medium text-white">
                                                        <Video className="mr-1 h-3.5 w-3.5" /> Join
                                                    </Link>
                                                )}
                                            </div>
                                            <div className="mt-3 grid grid-cols-1 gap-2 text-xs text-surface-600 sm:grid-cols-3">
                                                <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {round.durationMinutes || 60} min</span>
                                                <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" /> {round.timezone || 'Asia/Kolkata'}</span>
                                                <span className="flex items-center gap-1"><Laptop className="h-3.5 w-3.5" /> Device check before joining</span>
                                            </div>
                                            {round.candidateInstructions && <p className="mt-3 rounded-md bg-blue-50 p-2 text-xs text-blue-800">{round.candidateInstructions}</p>}
                                        </div>
                                    ))}
                                </div>
                            </Card>
                        );
                    })}
                </div>
            )}

            {!hasPipelines && upcomingLegacy.length > 0 && (
                <div className="space-y-3">
                    {upcomingLegacy.map((iv: any) => (
                        <Card key={iv.$id} className="p-4">
                            <p className="text-sm font-semibold">Interview</p>
                            <p className="text-xs text-surface-500">{formatDate(iv.scheduledAt)} · {iv.durationMinutes || 60} min</p>
                            {iv.roomId && <button type="button" onClick={() => window.open(`${basePath}/interview/${iv.roomId}`, '_blank')} className="mt-3 rounded-md bg-primary-600 px-3 py-2 text-xs font-medium text-white"><Video className="mr-1 inline h-3.5 w-3.5" />Join</button>}
                        </Card>
                    ))}
                </div>
            )}

            {!hasPipelines && upcomingLegacy.length === 0 && (
                <div className="rounded-lg border border-surface-200 bg-white">
                    <EmptyState
                        icon={<CheckCircle2 size={20} />}
                        title="No interviews"
                        description="Interview rounds will appear here when scheduled."
                        action={<Link to="/applications" className="text-sm font-medium text-primary-600 hover:text-primary-700">View Applications</Link>}
                    />
                </div>
            )}
        </div>
    );
}
