import { Link, useLoaderData } from '@remix-run/react';
import { Briefcase, Bell, ArrowRight, Building2, IndianRupee, MapPin, FileText, Calendar } from 'lucide-react';
import { Badge, EmptyState } from '@careernest/ui';
import type { MetaFunction, LoaderFunctionArgs } from '@remix-run/node';
import { json } from '@remix-run/node';
import { requireUserSession } from '~/auth.server';
import { api } from '@careernest/lib';
import { MetricCard, MetricGrid } from '~/components/StudentPageHero';

export const meta: MetaFunction = () => [{ title: 'Dashboard – Student – CareerNest' }];

interface DashDrive {
    id: string;
    title: string;
    company: string;
    salary: number;
    location: string;
    deadline: string;
    department: string[];
    vacancies: number;
    jobType: string;
}

interface DashAnnouncement {
    id: string;
    title: string;
    createdAt: string;
}

export async function loader({ request }: LoaderFunctionArgs) {
    const { token, user } = await requireUserSession(request);
    const tenantId = user.tenantId;

    const [drivesRes, announcementsRes, profileRes, applicationsRes] = await Promise.all([
        api.drives.list(token, `${tenantId ? `tenantId=${tenantId}&` : ''}limit=5`).catch(() => ({ data: [] })) as Promise<{ data: any[] }>,
        api.announcements.list(token, 'limit=5').catch(() => ({ data: [] })) as Promise<{ data: any[] }>,
        api.students.getMyProfile(token).catch(() => ({ data: null })) as Promise<{ data: any }>,
        api.applications.list(token, 'limit=100').catch(() => ({ data: [], total: 0 })) as Promise<{ data: any[]; total: number }>,
    ]);

    const drives: DashDrive[] = (drivesRes.data || []).map((d: any) => {
        const companyRef = d.companies;
        const companyName = Array.isArray(companyRef)
            ? (companyRef[0]?.name || 'Unknown Company')
            : (companyRef?.name || 'Unknown Company');
        return {
            id: d.$id || '',
            title: d.title || '',
            company: companyName,
            salary: d.salary ?? 0,
            location: d.location || '',
            deadline: d.deadline || '',
            department: Array.isArray(d.department) ? d.department : [],
            vacancies: d.vacancies ?? 0,
            jobType: d.jobType || '',
        };
    });

    const announcements: DashAnnouncement[] = (announcementsRes.data || []).map((a: any) => ({
        id: a.$id || '',
        title: a.title || '',
        createdAt: a.$createdAt || '',
    }));

    const profile = profileRes.data ? {
        name: profileRes.data.identity?.name || '',
        department: profileRes.data.identity?.departmentName || '',
        currentYear: profileRes.data.summary?.currentYear || '',
        completionScore: profileRes.data.summary?.completionScore ?? 0,
    } : null;

    const applicationCount = (applicationsRes.data || []).length;

    return json({ user, drives, announcements, profile, applicationCount });
}

function formatSalary(salary: number): string {
    if (salary >= 100000) return `₹${(salary / 100000).toFixed(1)} LPA`;
    if (salary > 0) return `₹${salary.toLocaleString('en-IN')}`;
    return 'Not disclosed';
}

function getDaysLeft(deadline: string): number {
    if (!deadline) return 0;
    const diff = new Date(deadline).getTime() - Date.now();
    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

export default function StudentDashIndex() {
    const { user, drives, announcements, profile, applicationCount } = useLoaderData<typeof loader>() as {
        user: { name: string; role: string };
        drives: DashDrive[];
        announcements: DashAnnouncement[];
        profile: { name: string; department: string; currentYear: string; completionScore: number } | null;
        applicationCount: number;
    };

    const upcomingDeadlines = drives.filter(d => getDaysLeft(d.deadline) > 0 && getDaysLeft(d.deadline) <= 7).length;

    return (
        <div className="space-y-6 animate-fade-in">
            {/* Metrics */}
            <MetricGrid>
                <MetricCard
                    label="Active Drives"
                    value={drives.length}
                    icon={<Briefcase size={18} />}
                />
                <MetricCard
                    label="Applications"
                    value={applicationCount}
                    icon={<FileText size={18} />}
                />
                <MetricCard
                    label="Announcements"
                    value={announcements.length}
                    icon={<Bell size={18} />}
                />
                <MetricCard
                    label="Due This Week"
                    value={upcomingDeadlines}
                    icon={<Calendar size={18} />}
                />
            </MetricGrid>

            {/* Profile completion banner - only if incomplete */}
            {profile && profile.completionScore < 80 && (
                <div className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50 px-4 py-3">
                    <div className="flex items-center gap-3">
                        <div className="text-sm text-amber-800">
                            Profile is <strong>{profile.completionScore}%</strong> complete. Add skills and projects to improve visibility.
                        </div>
                    </div>
                    <Link
                        to="/profile"
                        className="shrink-0 text-sm font-medium text-amber-700 hover:text-amber-900"
                    >
                        Complete profile →
                    </Link>
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Recent Drives */}
                <div className="lg:col-span-2 rounded-lg border border-surface-200 bg-white">
                    <div className="flex items-center justify-between border-b border-surface-200 px-5 py-3">
                        <h2 className="text-sm font-semibold text-surface-900">Recent Drives</h2>
                        <Link to="/drives" className="text-sm font-medium text-primary-600 hover:text-primary-700 flex items-center gap-1">
                            View all <ArrowRight size={14} />
                        </Link>
                    </div>
                    {drives.length > 0 ? (
                        <div className="divide-y divide-surface-100">
                            {drives.map((drive) => {
                                const daysLeft = getDaysLeft(drive.deadline);
                                return (
                                    <Link key={drive.id} to="/drives" className="block">
                                        <div className="flex items-center gap-4 px-5 py-3.5 hover:bg-surface-50 transition-colors">
                                            <div className="flex-1 min-w-0">
                                                <p className="text-sm font-medium text-surface-900 truncate">{drive.title}</p>
                                                <div className="flex items-center gap-3 text-xs text-surface-500 mt-1">
                                                    <span className="flex items-center gap-1"><Building2 size={12} /> {drive.company}</span>
                                                    <span className="flex items-center gap-1"><IndianRupee size={12} /> {formatSalary(drive.salary)}</span>
                                                    {drive.location && (
                                                        <span className="hidden sm:flex items-center gap-1"><MapPin size={12} /> {drive.location}</span>
                                                    )}
                                                </div>
                                            </div>
                                            <div className="shrink-0 flex items-center gap-2">
                                                <Badge variant="bg-surface-100 text-surface-600">{drive.jobType || 'Full-time'}</Badge>
                                                {daysLeft > 0 && daysLeft <= 7 && (
                                                    <span className={`text-xs font-medium ${daysLeft <= 3 ? 'text-red-500' : 'text-amber-600'}`}>
                                                        {daysLeft}d left
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </Link>
                                );
                            })}
                        </div>
                    ) : (
                        <EmptyState
                            icon={<Briefcase size={20} />}
                            title="No drives yet"
                            description="Check back later for new opportunities."
                        />
                    )}
                </div>

                {/* Right Column */}
                <div className="space-y-6">
                    {/* Profile Strength */}
                    {profile && (
                        <div className="rounded-lg border border-surface-200 bg-white p-4">
                            <div className="flex items-center justify-between mb-2">
                                <span className="text-sm font-medium text-surface-700">Profile</span>
                                <span className="text-sm font-semibold text-surface-900">{profile.completionScore}%</span>
                            </div>
                            <div className="h-1.5 rounded-full bg-surface-100">
                                <div
                                    className={`h-full rounded-full transition-all ${
                                        profile.completionScore >= 80 ? 'bg-green-500' :
                                        profile.completionScore >= 50 ? 'bg-amber-500' : 'bg-red-500'
                                    }`}
                                    style={{ width: `${profile.completionScore}%` }}
                                />
                            </div>
                        </div>
                    )}

                    {/* Announcements */}
                    <div className="rounded-lg border border-surface-200 bg-white">
                        <div className="flex items-center justify-between border-b border-surface-200 px-4 py-3">
                            <h2 className="text-sm font-semibold text-surface-900">Announcements</h2>
                            <Link to="/announcements" className="text-xs font-medium text-primary-600 hover:text-primary-700">
                                See all →
                            </Link>
                        </div>
                        {announcements.length > 0 ? (
                            <div className="divide-y divide-surface-100">
                                {announcements.map((ann) => (
                                    <Link key={ann.id} to="/announcements" className="block">
                                        <div className="px-4 py-3 hover:bg-surface-50 transition-colors">
                                            <p className="text-sm text-surface-700 truncate">{ann.title}</p>
                                            <p className="text-xs text-surface-400 mt-0.5">
                                                {ann.createdAt ? new Date(ann.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : ''}
                                            </p>
                                        </div>
                                    </Link>
                                ))}
                            </div>
                        ) : (
                            <p className="text-sm text-surface-400 text-center py-8">No announcements yet.</p>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
