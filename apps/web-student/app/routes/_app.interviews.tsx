import { Calendar, Video, Phone, MapPin, Clock, ExternalLink, CheckCircle2, XCircle, AlertCircle } from 'lucide-react';
import { EmptyState } from '@careernest/ui';
import type { MetaFunction, LoaderFunctionArgs } from '@remix-run/node';
import { json } from '@remix-run/node';
import { useLoaderData, Link } from '@remix-run/react';
import { requireUserSession } from '~/auth.server';
import { api } from '@careernest/lib';
import type { Interview } from '@careernest/shared';

export const meta: MetaFunction = () => [{ title: 'Interviews – Student – CareerNest' }];

const IST_TIME_ZONE = 'Asia/Kolkata';

const FORMAT_CONFIG = {
    video_call: { Icon: Video,  label: 'Video Call',  color: 'text-blue-600 bg-blue-50' },
    in_person:  { Icon: MapPin, label: 'In Person',   color: 'text-green-600 bg-green-50' },
    phone:      { Icon: Phone,  label: 'Phone',       color: 'text-purple-600 bg-purple-50' },
} as const;

const STATUS_CONFIG = {
    scheduled:  { label: 'Scheduled',  color: 'text-blue-700 bg-blue-50',   icon: AlertCircle },
    ongoing:    { label: 'In Progress',color: 'text-green-700 bg-green-50', icon: AlertCircle },
    completed:  { label: 'Completed',  color: 'text-surface-600 bg-surface-100',  icon: CheckCircle2 },
    cancelled:  { label: 'Cancelled',  color: 'text-red-600 bg-red-50',     icon: XCircle },
} as const;

export async function loader({ request }: LoaderFunctionArgs) {
    const { token } = await requireUserSession(request);

    const interviewsRes = await api.interviews.list(token, 'limit=50').catch(() => ({ data: [], total: 0 })) as any;
    const interviews: Interview[] = (interviewsRes.data || []);

    const driveIds = [...new Set(interviews.map(i => i.driveId).filter(Boolean))];
    const driveMap = new Map<string, any>();
    await Promise.all(driveIds.map(async id => {
        try {
            const res = await api.drives.getById(token, id) as any;
            const drive = res.data || res;
            driveMap.set(id, drive);
        } catch { /* ignore */ }
    }));

    // Compute effective status: auto-expire interviews 3 hours after their scheduled end
    const AUTO_EXPIRE_MS = 3 * 60 * 60 * 1000;
    const nowMs = Date.now();

    const enriched = interviews.map(iv => {
        const drive = driveMap.get(iv.driveId) || {};
        const companyRef = drive.companies;
        const companyName = Array.isArray(companyRef)
            ? (companyRef[0]?.name || 'Unknown Company')
            : (companyRef?.name || 'Unknown Company');

        let effectiveStatus = iv.status;
        if (iv.status === 'scheduled' || iv.status === 'ongoing') {
            const scheduledAt = new Date(iv.scheduledAt).getTime();
            const durationMs = (Number(iv.durationMinutes) || 60) * 60 * 1000;
            const expiryTime = scheduledAt + durationMs + AUTO_EXPIRE_MS;
            if (nowMs > expiryTime) {
                effectiveStatus = 'completed';
            }
        }

        return {
            ...iv,
            status: effectiveStatus,
            driveTitle: drive.title || 'Unnamed Drive',
            companyName,
        };
    });

    const now = new Date();
    const upcoming = enriched.filter(i => i.status === 'scheduled' && new Date(i.scheduledAt) > now);
    const past = enriched.filter(i => i.status !== 'scheduled' || (i.status === 'scheduled' && new Date(i.scheduledAt) <= now));

    const basePath = (process.env.APP_BASE_PATH || '').replace(/\/+$/, '');
    return json({ upcoming, past, total: enriched.length, basePath });
}

type EnrichedInterview = Interview & { driveTitle: string; companyName: string };

function InterviewCard({ interview, basePath }: { interview: EnrichedInterview; basePath: string }) {
    const formatCfg = FORMAT_CONFIG[interview.format as keyof typeof FORMAT_CONFIG] || FORMAT_CONFIG.video_call;
    const statusCfg = STATUS_CONFIG[interview.status as keyof typeof STATUS_CONFIG] || STATUS_CONFIG.scheduled;
    const { Icon: FormatIcon } = formatCfg;
    const { icon: StatusIcon } = statusCfg;

    const scheduledDate = new Date(interview.scheduledAt);
    const isToday = scheduledDate.toDateString() === new Date().toDateString();
    const isTomorrow = scheduledDate.toDateString() === new Date(Date.now() + 86400000).toDateString();

    const dateLabel = isToday ? 'Today' : isTomorrow ? 'Tomorrow' : scheduledDate.toLocaleDateString('en-IN', {
        weekday: 'short', day: '2-digit', month: 'short', timeZone: IST_TIME_ZONE,
    });
    const timeLabel = scheduledDate.toLocaleTimeString('en-IN', {
        hour: '2-digit', minute: '2-digit', timeZone: IST_TIME_ZONE,
    });

    return (
        <div className={`rounded-lg border bg-white p-4 ${
            interview.status === 'scheduled' && isToday ? 'border-blue-200' : 'border-surface-200'
        }`}>
            <div className="flex items-start justify-between gap-3 mb-3">
                <div>
                    <h3 className="text-sm font-semibold text-surface-900">{interview.driveTitle}</h3>
                    <p className="text-xs text-surface-500">{interview.companyName}</p>
                </div>
                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium ${statusCfg.color}`}>
                    <StatusIcon className="w-3 h-3" />
                    {statusCfg.label}
                </span>
            </div>

            <div className="space-y-1.5 text-sm">
                <div className="flex items-center gap-2 text-surface-600">
                    <Calendar className="w-3.5 h-3.5 text-surface-400" />
                    <span>{dateLabel} at {timeLabel}</span>
                </div>
                <div className="flex items-center gap-2 text-surface-600">
                    <Clock className="w-3.5 h-3.5 text-surface-400" />
                    <span>{interview.durationMinutes || 60} min</span>
                </div>
                <div className="flex items-center gap-2 text-surface-600">
                    <FormatIcon className="w-3.5 h-3.5 text-surface-400" />
                    <span>{formatCfg.label}</span>
                </div>
                {interview.interviewerName && (
                    <p className="text-xs text-surface-500">Interviewer: {interview.interviewerName}</p>
                )}
            </div>

            {interview.notes && (
                <div className="mt-3 p-2.5 bg-amber-50 border border-amber-200 rounded-md">
                    <p className="text-xs text-amber-700">
                        <strong>Note:</strong> {interview.notes}
                    </p>
                </div>
            )}

            {interview.status === 'scheduled' && (
                <div className="mt-3 flex items-center gap-2">
                    {interview.format === 'video_call' && interview.roomId && (
                        <button
                            type="button"
                            onClick={() => window.open(`${basePath}/interview/${interview.roomId}`, '_blank', 'noopener,noreferrer')}
                            className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-primary-600 text-white text-sm font-medium rounded-lg hover:bg-primary-700 transition-colors"
                        >
                            <Video className="w-4 h-4" /> Join
                        </button>
                    )}
                    {interview.meetingLink && interview.format !== 'video_call' && (
                        <a
                            href={interview.meetingLink}
                            target="_blank"
                            rel="noreferrer"
                            className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-primary-600 text-white text-sm font-medium rounded-lg hover:bg-primary-700 transition-colors"
                        >
                            <ExternalLink className="w-4 h-4" /> Join
                        </a>
                    )}
                    {interview.format === 'video_call' && interview.meetingLink && !interview.roomId && (
                        <a
                            href={interview.meetingLink}
                            target="_blank"
                            rel="noreferrer"
                            className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-primary-600 text-white text-sm font-medium rounded-lg hover:bg-primary-700 transition-colors"
                        >
                            <Video className="w-4 h-4" /> Join Meeting
                        </a>
                    )}
                </div>
            )}

            {interview.status === 'completed' && interview.result && interview.result !== 'pending' && (
                <div className={`mt-3 px-3 py-2 rounded-md text-xs font-medium ${interview.result === 'pass' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
                    Result: {interview.result === 'pass' ? 'Passed' : 'Did not pass'}
                </div>
            )}
        </div>
    );
}

export default function StudentInterviewsPage() {
    const { upcoming, past, total, basePath } = useLoaderData<typeof loader>() as {
        upcoming: EnrichedInterview[];
        past: EnrichedInterview[];
        total: number;
        basePath: string;
    };

    return (
        <div className="space-y-6 animate-fade-in">
            {/* Upcoming */}
            {upcoming.length > 0 && (
                <div>
                    <h2 className="text-xs font-medium text-surface-400 uppercase tracking-wider mb-3">Upcoming</h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {upcoming.map(iv => (
                            <InterviewCard key={iv.$id} interview={iv} basePath={basePath} />
                        ))}
                    </div>
                </div>
            )}

            {/* Past */}
            {past.length > 0 && (
                <div>
                    <h2 className="text-xs font-medium text-surface-400 uppercase tracking-wider mb-3">Past</h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {past.map(iv => (
                            <InterviewCard key={iv.$id} interview={iv} basePath={basePath} />
                        ))}
                    </div>
                </div>
            )}

            {total === 0 && (
                <div className="rounded-lg border border-surface-200 bg-white">
                    <EmptyState
                        icon={<Video size={20} />}
                        title="No interviews"
                        description="Interviews will appear here when scheduled."
                        action={<Link to="/applications" className="text-sm text-primary-600 hover:text-primary-700 font-medium">View Applications →</Link>}
                    />
                </div>
            )}
        </div>
    );
}
