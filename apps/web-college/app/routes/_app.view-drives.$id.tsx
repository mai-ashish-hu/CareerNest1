import {
    ArrowLeft,
    BadgeCheck,
    Briefcase,
    Building2,
    Calendar,
    ExternalLink,
    GraduationCap,
    IndianRupee,
    Layers3,
    MapPin,
    Users,
    ClipboardList,
    ArrowUpRight,
} from 'lucide-react';
import { Badge, Card } from '@careernest/ui';
import type { MetaFunction, LoaderFunctionArgs } from '@remix-run/node';
import { json, redirect } from '@remix-run/node';
import { useLoaderData, Link } from '@remix-run/react';
import { requireUserSession } from '~/auth.server';
import { api, withBasePath } from '@careernest/lib';

export const meta: MetaFunction<typeof loader> = ({ data }) => [
    { title: `${(data as any)?.drive?.title || 'Drive'} – CareerNest` },
];

export async function loader({ request, params }: LoaderFunctionArgs) {
    const { token, user } = await requireUserSession(request);
    if ((user.role !== 'tpo' && user.role !== 'tpo_assistant') || !user.tenantId) throw redirect(withBasePath('/login'));

    const id = params.id!;
    let drive: any = null;
    let applicantCount = 0;

    try {
        const res = await api.drives.getById(token, id) as any;
        drive = res.data || res;
    } catch {
        throw redirect(withBasePath('/drives'));
    }

    try {
        const appsRes = await api.applications.list(token, `driveId=${id}&limit=500`) as any;
        applicantCount = Array.isArray(appsRes?.data) ? appsRes.data.length : 0;
    } catch {
        applicantCount = 0;
    }

    return json({ drive, applicantCount });
}

function formatDate(d?: string) {
    if (!d) return '—';
    return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
}

function formatSalary(salary?: number, period?: string) {
    const value = Number(salary || 0);
    if (!value) return '—';
    if (period === 'monthly') return `Rs. ${value.toLocaleString('en-IN')}/month`;
    if (value >= 100000) return `Rs. ${(value / 100000).toFixed(1)} LPA`;
    return `Rs. ${value.toLocaleString('en-IN')}`;
}

function formatLabel(value?: string) {
    if (!value) return '—';
    return value.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function CollegeViewDrive() {
    const { drive, applicantCount } = useLoaderData<typeof loader>() as { drive: any; applicantCount: number };

    if (!drive) return null;

    const driveId = drive.$id || drive.id || '';

    return (
        <div className="mx-auto max-w-5xl space-y-5 animate-fade-in pb-12">
            <div className="flex items-center justify-between">
                <Link to="/drives" className="inline-flex items-center gap-2 text-sm font-medium text-surface-500 hover:text-surface-700 transition-colors">
                    <ArrowLeft size={16} /> Back to Drives
                </Link>
                {driveId && (
                    <div className="flex items-center gap-2">
                        <Link
                            to={`/drives/${driveId}`}
                            className="inline-flex items-center gap-2 rounded-lg border border-surface-200 bg-white px-3 py-1.5 text-sm font-medium text-surface-700 hover:bg-surface-50"
                        >
                            <ClipboardList size={15} /> Manage Drive
                        </Link>
                        <Link
                            to={`/applicants?driveId=${driveId}`}
                            className="inline-flex items-center gap-2 rounded-lg bg-primary-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-primary-700"
                        >
                            <Users size={15} /> View Applicants ({applicantCount}) <ArrowUpRight size={13} />
                        </Link>
                    </div>
                )}
            </div>

            <Card className="border border-surface-200 !p-6 space-y-6">
                {/* Header */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex items-start gap-4">
                        <div className="p-3 rounded-xl bg-primary-50 text-primary-600">
                            <Briefcase size={22} />
                        </div>
                        <div className="flex-1">
                            <h1 className="text-2xl font-bold text-surface-900">{drive.title || '—'}</h1>
                            <div className="mt-2 flex flex-wrap items-center gap-2">
                                <Badge variant={drive.status === 'open' ? 'bg-emerald-50 text-emerald-700' : 'bg-surface-100 text-surface-600'}>
                                    {formatLabel(drive.status)}
                                </Badge>
                                {drive.jobType && <Badge variant="bg-indigo-50 text-indigo-700">{formatLabel(drive.jobType)}</Badge>}
                                {drive.jobLevel && <Badge variant="bg-amber-50 text-amber-700">{formatLabel(drive.jobLevel)}</Badge>}
                            </div>
                        </div>
                    </div>
                    {drive.externalLink && (
                        <a
                            href={drive.externalLink}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-2 rounded-xl border border-primary-200 bg-primary-50 px-4 py-2 text-sm font-semibold text-primary-700 hover:bg-primary-100"
                        >
                            External Listing <ExternalLink size={15} />
                        </a>
                    )}
                </div>

                {/* Key metrics */}
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-xl border border-surface-200 bg-surface-50 p-4">
                        <p className="text-xs uppercase tracking-[0.14em] text-surface-400">Compensation</p>
                        <p className="mt-2 text-lg font-semibold text-surface-900 inline-flex items-center gap-1">
                            <IndianRupee size={16} /> {formatSalary(drive.salary, drive.ctcPeriod)}
                        </p>
                    </div>
                    <div className="rounded-xl border border-surface-200 bg-surface-50 p-4">
                        <p className="text-xs uppercase tracking-[0.14em] text-surface-400">Deadline</p>
                        <p className="mt-2 text-lg font-semibold text-surface-900 inline-flex items-center gap-1">
                            <Calendar size={16} /> {formatDate(drive.deadline || drive.applicationDeadline)}
                        </p>
                    </div>
                    <div className="rounded-xl border border-surface-200 bg-surface-50 p-4">
                        <p className="text-xs uppercase tracking-[0.14em] text-surface-400">Vacancies</p>
                        <p className="mt-2 text-lg font-semibold text-surface-900 inline-flex items-center gap-1">
                            <Users size={16} /> {drive.vacancies ?? drive.openings ?? 0}
                        </p>
                    </div>
                    <div className="rounded-xl border border-surface-200 bg-surface-50 p-4">
                        <p className="text-xs uppercase tracking-[0.14em] text-surface-400">Location</p>
                        <p className="mt-2 text-lg font-semibold text-surface-900 inline-flex items-center gap-1">
                            <MapPin size={16} /> {drive.location || '—'}
                        </p>
                    </div>
                </div>

                {/* Role & Eligibility */}
                <div className="grid gap-4 lg:grid-cols-2">
                    <div className="rounded-xl border border-surface-200 bg-white p-4">
                        <h2 className="mb-3 inline-flex items-center gap-2 text-sm font-semibold text-surface-800">
                            <Layers3 size={15} /> Role Details
                        </h2>
                        <div className="space-y-2 text-sm text-surface-600">
                            <p><span className="font-medium text-surface-800">Experience:</span> {formatLabel(drive.experience)}</p>
                            <p><span className="font-medium text-surface-800">Job Type:</span> {formatLabel(drive.jobType)}</p>
                            <p><span className="font-medium text-surface-800">Job Level:</span> {formatLabel(drive.jobLevel)}</p>
                            <p><span className="font-medium text-surface-800">CTC Period:</span> {formatLabel(drive.ctcPeriod)}</p>
                        </div>
                    </div>
                    <div className="rounded-xl border border-surface-200 bg-white p-4">
                        <h2 className="mb-3 inline-flex items-center gap-2 text-sm font-semibold text-surface-800">
                            <BadgeCheck size={15} /> Eligibility
                        </h2>
                        <div className="space-y-2 text-sm text-surface-600">
                            <p><span className="font-medium text-surface-800">Minimum CGPA:</span> {drive.CGPA ?? '—'}</p>
                            <p><span className="font-medium text-surface-800">Allowed Backlogs:</span> {drive.Backlogs ?? '—'}</p>
                            <p><span className="font-medium text-surface-800">Studying Year:</span> {drive.studyingYear || '—'}</p>
                            <p>
                                <span className="font-medium text-surface-800">Departments:</span>{' '}
                                {Array.isArray(drive.department) && drive.department.length > 0 ? drive.department.join(', ') : '—'}
                            </p>
                        </div>
                    </div>
                </div>

                {drive.description && (
                    <div className="rounded-xl border border-surface-200 bg-white p-4">
                        <h2 className="text-sm font-semibold text-surface-700 mb-2">Description</h2>
                        <p className="text-sm text-surface-600 leading-7 whitespace-pre-wrap">{drive.description}</p>
                    </div>
                )}

                {drive.eligibility && (
                    <div className="rounded-xl border border-surface-200 bg-white p-4">
                        <h2 className="text-sm font-semibold text-surface-700 mb-2">Eligibility</h2>
                        <p className="text-sm text-surface-600 leading-7 whitespace-pre-wrap">{drive.eligibility}</p>
                    </div>
                )}

                {drive.requirements && (
                    <div className="rounded-xl border border-surface-200 bg-white p-4">
                        <h2 className="text-sm font-semibold text-surface-700 mb-2">Requirements</h2>
                        <p className="text-sm text-surface-600 leading-7 whitespace-pre-wrap">{drive.requirements}</p>
                    </div>
                )}

                {(drive.companyName || drive.companies) && (
                    <div className="rounded-xl border border-surface-200 bg-surface-50 p-4 text-sm text-surface-600">
                        <p className="inline-flex items-center gap-2 font-medium text-surface-800">
                            <Building2 size={15} /> Company
                        </p>
                        <p className="mt-2">
                            {drive.companyName || drive.companies?.name || drive.companies?.[0]?.name || 'Associated company'}
                        </p>
                    </div>
                )}

                <div className="rounded-xl border border-surface-200 bg-surface-50 p-4 text-sm text-surface-600">
                    <p className="inline-flex items-center gap-2 font-medium text-surface-800">
                        <GraduationCap size={15} /> Hiring Summary
                    </p>
                    <div className="mt-2 flex flex-wrap gap-3">
                        <span className="rounded-md bg-white px-2.5 py-1">Vacancies: {drive.vacancies ?? drive.openings ?? 0}</span>
                        <span className="rounded-md bg-white px-2.5 py-1">Location: {drive.location || '—'}</span>
                        <span className="rounded-md bg-white px-2.5 py-1">Status: {formatLabel(drive.status)}</span>
                    </div>
                </div>
            </Card>
        </div>
    );
}
