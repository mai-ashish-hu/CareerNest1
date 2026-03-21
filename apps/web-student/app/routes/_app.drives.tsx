import { useState, useEffect } from 'react';
import { Search, Briefcase, Calendar, MapPin, IndianRupee, Users, Clock, Building2, GraduationCap, ExternalLink, CheckCircle2, Eye, Send, AlertCircle, X, Plus, Trash2 } from 'lucide-react';
import { Card, Badge, Button, EmptyState, Avatar, Modal } from '@careernest/ui';
import type { MetaFunction, LoaderFunctionArgs, ActionFunctionArgs } from '@remix-run/node';
import { json } from '@remix-run/node';
import { useLoaderData, useFetcher, Link } from '@remix-run/react';
import { requireUserSession } from '~/auth.server';
import { api } from '@careernest/lib';

export const meta: MetaFunction = () => [{ title: 'Drives – Student – CareerNest' }];

interface Drive {
    id: string;
    title: string;
    company: string;
    salary: number;
    location: string;
    department: string[];
    CGPA: number;
    Backlogs: number;
    deadline: string;
    vacancies: number;
    jobType: string;
    jobLevel: string;
    experience: string;
    ctcPeriod: string;
    studyingYear: string;
    description: string;
    externalLink: string;
}

interface ApplyProfile {
    phoneNumber?: string;
    city?: string;
    department?: string;
    currentYear?: string;
    cgpa?: string;
    skills?: string[];
}

type ProjectEntry = { title: string; description: string; technologies: string; projectLink: string };
type AchievementEntry = { title: string; description: string; date: string };
type ExperienceEntry = { companyName: string; role: string; description: string; startDate: string; endDate: string };

const DEGREE_OPTIONS = ['BE', 'BTech', 'ME', 'MTech', 'BCA', 'MCA', 'BSc', 'MSc', 'MBA', 'BBA', 'Other'] as const;
const ACADEMIC_YEAR_OPTIONS = [
    { value: 1, label: '1st Year' },
    { value: 2, label: '2nd Year' },
    { value: 3, label: '3rd Year' },
    { value: 4, label: '4th Year' },
    { value: 5, label: 'Graduate' },
] as const;

export async function loader({ request }: LoaderFunctionArgs) {
    const { token, user } = await requireUserSession(request);
    const tenantId = user.tenantId;

    const [drivesRes, applicationsRes, profileRes] = await Promise.all([
        api.drives.list(token, `${tenantId ? `tenantId=${tenantId}&` : ''}limit=500`).catch(() => ({ data: [], total: 0 })),
        api.applications.list(token, 'limit=500').catch(() => ({ data: [], total: 0 })),
        api.students.getMyProfile(token).catch(() => null),
    ]) as [any, any, any];

    const drives: Drive[] = (drivesRes.data || []).map((d: any) => {
        const companyRef = d.companies;
        const companyName = Array.isArray(companyRef)
            ? (companyRef[0]?.name || 'Unknown Company')
            : (companyRef?.name || 'Unknown Company');
        return {
            id: d.$id || d.id || '',
            title: d.title || '',
            company: companyName,
            salary: d.salary ?? 0,
            location: d.location || '',
            department: Array.isArray(d.department) ? d.department : (d.department ? [d.department] : []),
            CGPA: d.CGPA ?? 0,
            Backlogs: d.Backlogs ?? 0,
            deadline: d.deadline || '',
            vacancies: d.vacancies ?? 0,
            jobType: d.jobType || '',
            jobLevel: d.jobLevel || '',
            experience: d.experience || 'fresher',
            ctcPeriod: d.ctcPeriod || 'annual',
            studyingYear: d.studyingYear || '',
            description: d.description || '',
            externalLink: d.externalLink || '',
        };
    });

    const appliedDriveIds: string[] = (applicationsRes.data || []).map((a: any) => a.driveId as string);

    const profile: ApplyProfile = (profileRes as any)?.data
        ? {
            phoneNumber: (profileRes as any).data.identity?.phoneNumber || '',
            city: (profileRes as any).data.summary?.city || '',
            department: (profileRes as any).data.identity?.departmentName || '',
            currentYear: (profileRes as any).data.summary?.currentYear || '',
            cgpa: (profileRes as any).data.summary?.cgpa || '',
            skills: (profileRes as any).data.summary?.skills || [],
        }
        : {};

    return json({ drives, appliedDriveIds, profile });
}

export async function action({ request }: ActionFunctionArgs) {
    const { token } = await requireUserSession(request);
    const formData = await request.formData();
    const driveId = formData.get('driveId') as string;

    if (!driveId) {
        return json({ error: 'Drive ID is required' }, { status: 400 });
    }

    const agreedToTerms = formData.get('agreedToTerms') === 'on';
    if (!agreedToTerms) {
        return json({ error: 'You must agree to the terms and conditions to apply.' }, { status: 400 });
    }

    let projects: unknown[] = [];
    let achievements: unknown[] = [];
    let experiences: unknown[] = [];
    try { projects = JSON.parse(formData.get('projects_json') as string || '[]'); } catch { /* ignore */ }
    try { achievements = JSON.parse(formData.get('achievements_json') as string || '[]'); } catch { /* ignore */ }
    try { experiences = JSON.parse(formData.get('experiences_json') as string || '[]'); } catch { /* ignore */ }

    const hasBacklogs = formData.get('hasBacklogs') === 'true';
    const payload = {
        driveId,
        phoneNumber: (formData.get('phoneNumber') as string || '').trim(),
        currentCity: (formData.get('currentCity') as string || '').trim(),
        degree: formData.get('degree') as string,
        branch: (formData.get('branch') as string || '').trim(),
        academicYear: parseInt(formData.get('academicYear') as string, 10),
        graduationYear: parseInt(formData.get('graduationYear') as string, 10),
        cgpa: (formData.get('cgpa') as string || '').trim() || undefined,
        hasBacklogs,
        backlogCount: hasBacklogs ? parseInt(formData.get('backlogCount') as string || '0', 10) : 0,
        skills: (formData.get('skills') as string || '').trim()
            ? (formData.get('skills') as string).split(',').map(s => s.trim()).filter(Boolean)
            : undefined,
        coverLetter: (formData.get('coverLetter') as string || '').trim() || undefined,
        resumeFileId: (formData.get('resumeFileId') as string || '').trim() || undefined,
        agreedToTerms: true as const,
        projects: projects.length > 0 ? projects : undefined,
        achievements: achievements.length > 0 ? achievements : undefined,
        experiences: experiences.length > 0 ? experiences : undefined,
    };

    try {
        await api.applications.create(token, payload);
        return json({ success: true, driveId });
    } catch (error: any) {
        return json({ error: error?.message || 'Failed to submit application. Please try again.' }, { status: 400 });
    }
}

function formatSalary(salary: number): string {
    if (salary >= 100000) return `₹${(salary / 100000).toFixed(1)} LPA`;
    if (salary > 0) return `₹${salary.toLocaleString('en-IN')}`;
    return 'Not disclosed';
}

function getDaysLeft(deadline: string): number {
    if (!deadline) return -1;
    const diff = new Date(deadline).getTime() - Date.now();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

export default function Drives() {
    const { drives, appliedDriveIds, profile } = useLoaderData<typeof loader>() as {
        drives: Drive[];
        appliedDriveIds: string[];
        profile: ApplyProfile;
    };

    const fetcher = useFetcher<{ success?: boolean; error?: string; driveId?: string }>();

    const [searchQuery, setSearchQuery] = useState('');
    const [deptFilter, setDeptFilter] = useState('');
    const [viewDrive, setViewDrive] = useState<Drive | null>(null);
    const [applyDrive, setApplyDrive] = useState<Drive | null>(null);

    // Dynamic form state for the apply modal
    const [showBacklogCount, setShowBacklogCount] = useState(false);
    const [projects, setProjects] = useState<ProjectEntry[]>([]);
    const [achievements, setAchievements] = useState<AchievementEntry[]>([]);
    const [experiences, setExperiences] = useState<ExperienceEntry[]>([]);

    // Track locally applied drives (for instant UI feedback before revalidation)
    const [localApplied, setLocalApplied] = useState<Set<string>>(new Set());

    const appliedSet = new Set([...appliedDriveIds, ...localApplied]);
    const departments = [...new Set(drives.flatMap(d => d.department))].sort();

    // Reset dynamic form state when opening a new apply modal
    useEffect(() => {
        if (applyDrive) {
            setShowBacklogCount(false);
            setProjects([]);
            setAchievements([]);
            setExperiences([]);
        }
    }, [applyDrive]);

    // Close apply modal on success
    useEffect(() => {
        if (fetcher.data?.success && fetcher.data?.driveId) {
            setLocalApplied(prev => new Set([...prev, fetcher.data!.driveId!]));
            setApplyDrive(null);
        }
    }, [fetcher.data]);

    const filtered = drives.filter((d) => {
        const q = searchQuery.toLowerCase();
        const matchSearch = d.title.toLowerCase().includes(q) ||
            d.company.toLowerCase().includes(q) ||
            d.location.toLowerCase().includes(q);
        const matchDept = !deptFilter || d.department.includes(deptFilter);
        return matchSearch && matchDept;
    });

    const activeDrives = drives.filter(d => getDaysLeft(d.deadline) >= 0);
    const closingSoon = drives.filter(d => {
        const dl = getDaysLeft(d.deadline);
        return dl >= 0 && dl <= 7;
    });

    const defaultGraduationYear = new Date().getFullYear() + 1;

    return (
        <div className="space-y-6 animate-fade-in">
            {/* Page Header */}
            <div>
                <h1 className="text-2xl font-bold text-surface-900">Placement Drives</h1>
                <p className="mt-1 text-sm text-surface-500">Browse open positions and apply to the ones that match your profile.</p>
            </div>

            {/* Stats Row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-lg bg-white border border-surface-100 px-4 py-3 shadow-sm">
                    <p className="text-xs font-medium text-surface-400 uppercase tracking-wider">Total</p>
                    <p className="text-2xl font-bold text-surface-900 mt-1">{drives.length}</p>
                </div>
                <div className="rounded-lg bg-white border border-surface-100 px-4 py-3 shadow-sm">
                    <p className="text-xs font-medium text-surface-400 uppercase tracking-wider">Active</p>
                    <p className="text-2xl font-bold text-blue-600 mt-1">{activeDrives.length}</p>
                </div>
                <div className="rounded-lg bg-white border border-surface-100 px-4 py-3 shadow-sm">
                    <p className="text-xs font-medium text-surface-400 uppercase tracking-wider">Applied</p>
                    <p className="text-2xl font-bold text-indigo-600 mt-1">{appliedSet.size}</p>
                </div>
                <div className="rounded-lg bg-white border border-surface-100 px-4 py-3 shadow-sm">
                    <p className="text-xs font-medium text-surface-400 uppercase tracking-wider">Closing Soon</p>
                    <p className="text-2xl font-bold text-amber-600 mt-1">{closingSoon.length}</p>
                </div>
            </div>

            {/* Search & Filters */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <div className="relative flex-1">
                    <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-surface-400" />
                    <input
                        type="text"
                        placeholder="Search by title, company or location..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-surface-200 bg-white text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none shadow-sm"
                    />
                </div>
                {departments.length > 0 && (
                    <select
                        value={deptFilter}
                        onChange={(e) => setDeptFilter(e.target.value)}
                        className="form-input sm:w-48 !py-2.5 shadow-sm"
                    >
                        <option value="">All Departments</option>
                        {departments.map(d => <option key={d} value={d}>{d}</option>)}
                    </select>
                )}
            </div>

            {/* Drive Cards */}
            {filtered.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {filtered.map((drive) => {
                        const daysLeft = getDaysLeft(drive.deadline);
                        const isExpired = daysLeft < 0;
                        const isApplied = appliedSet.has(drive.id);
                        return (
                            <div
                                key={drive.id}
                                className="group flex flex-col rounded-lg bg-white border border-surface-100 shadow-sm hover:shadow-sm hover:border-surface-200 transition-all duration-200 overflow-hidden"
                            >
                                {/* Card Body */}
                                <div className="flex-1 p-5">
                                    {/* Top badges */}
                                    <div className="flex items-center gap-2 flex-wrap mb-3">
                                        <Badge variant={isExpired ? 'bg-surface-100 text-surface-500' : 'bg-blue-50 text-blue-700'}>
                                            {isExpired ? 'Closed' : 'Active'}
                                        </Badge>
                                        {drive.jobType && (
                                            <Badge variant="bg-indigo-50 text-indigo-700">{drive.jobType}</Badge>
                                        )}
                                        {isApplied && (
                                            <Badge variant="bg-violet-100 text-violet-700">
                                                <CheckCircle2 size={10} className="inline mr-1" />Applied
                                            </Badge>
                                        )}
                                        {!isExpired && daysLeft >= 0 && daysLeft <= 7 && (
                                            <Badge variant="bg-rose-50 text-rose-600">
                                                <Clock size={10} className="inline mr-1" />{daysLeft}d left
                                            </Badge>
                                        )}
                                    </div>

                                    {/* Title & Company */}
                                    <h3 className="text-base font-semibold text-surface-900 leading-snug line-clamp-2">
                                        {drive.title}
                                    </h3>
                                    <p className="text-sm text-surface-500 flex items-center gap-1.5 mt-1.5">
                                        <Building2 size={14} className="text-surface-400 shrink-0" /> {drive.company}
                                    </p>

                                    {/* Key Info */}
                                    <div className="mt-4 space-y-2 text-sm text-surface-600">
                                        <div className="flex items-center gap-2">
                                            <IndianRupee size={14} className="text-surface-400 shrink-0" />
                                            <span className="font-medium">{formatSalary(drive.salary)}</span>
                                            {drive.ctcPeriod && <span className="text-xs text-surface-400">/{drive.ctcPeriod}</span>}
                                        </div>
                                        {drive.location && (
                                            <div className="flex items-center gap-2">
                                                <MapPin size={14} className="text-surface-400 shrink-0" />
                                                <span>{drive.location}</span>
                                            </div>
                                        )}
                                        {drive.deadline && (
                                            <div className="flex items-center gap-2">
                                                <Calendar size={14} className="text-surface-400 shrink-0" />
                                                <span>
                                                    {new Date(drive.deadline).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                                                </span>
                                            </div>
                                        )}
                                    </div>

                                    {/* Requirements */}
                                    {(drive.CGPA > 0 || drive.department.length > 0) && (
                                        <div className="mt-3 pt-3 border-t border-surface-50 flex flex-wrap gap-2 text-xs text-surface-500">
                                            {drive.CGPA > 0 && (
                                                <span className="inline-flex items-center gap-1 bg-surface-50 px-2 py-0.5 rounded-md">
                                                    <GraduationCap size={11} /> CGPA ≥ {drive.CGPA}
                                                </span>
                                            )}
                                            {drive.department.length > 0 && (
                                                <span className="inline-flex items-center gap-1 bg-surface-50 px-2 py-0.5 rounded-md">
                                                    {drive.department.length <= 2 ? drive.department.join(', ') : `${drive.department.length} depts`}
                                                </span>
                                            )}
                                        </div>
                                    )}
                                </div>

                                {/* Card Footer - Separate View & Apply buttons */}
                                <div className="flex items-center gap-2 px-5 py-3 bg-surface-50/50 border-t border-surface-100">
                                    <Button
                                        size="sm"
                                        variant="ghost"
                                        className="flex-1 !justify-center"
                                        onClick={() => setViewDrive(drive)}
                                    >
                                        <Eye size={14} /> View
                                    </Button>
                                    {isApplied ? (
                                        <Button size="sm" variant="secondary" disabled className="flex-1 !justify-center">
                                            <CheckCircle2 size={14} className="text-violet-600" /> Applied
                                        </Button>
                                    ) : isExpired ? (
                                        <Button size="sm" variant="secondary" disabled className="flex-1 !justify-center">
                                            Closed
                                        </Button>
                                    ) : (
                                        <Button
                                            size="sm"
                                            className="flex-1 !justify-center"
                                            onClick={() => setApplyDrive(drive)}
                                        >
                                            <Send size={14} /> Apply
                                        </Button>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            ) : (
                <Card className="rounded-lg border border-surface-200 bg-white">
                    <EmptyState
                        icon={<Briefcase size={28} />}
                        title="No drives found"
                        description={searchQuery || deptFilter ? 'Try adjusting your search or filters.' : 'No placement drives available right now. Check back later.'}
                    />
                </Card>
            )}

            {/* ─── VIEW DRIVE MODAL ─── */}
            <Modal isOpen={!!viewDrive} onClose={() => setViewDrive(null)} title="Drive Details" size="lg">
                {viewDrive && (() => {
                    const daysLeft = getDaysLeft(viewDrive.deadline);
                    const isExpired = daysLeft < 0;
                    const isApplied = appliedSet.has(viewDrive.id);
                    return (
                        <div className="space-y-5">
                            {/* Header */}
                            <div className="flex items-start gap-4 pb-4 border-b border-surface-100">
                                <Avatar name={viewDrive.company || viewDrive.title} size="lg" />
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 flex-wrap mb-1">
                                        <Badge variant={isExpired ? 'bg-surface-100 text-surface-500' : 'bg-blue-50 text-blue-700'}>
                                            {isExpired ? 'Closed' : 'Active'}
                                        </Badge>
                                        {viewDrive.jobType && <Badge variant="bg-indigo-50 text-indigo-700">{viewDrive.jobType}</Badge>}
                                        {viewDrive.jobLevel && <Badge variant="bg-purple-50 text-purple-700">{viewDrive.jobLevel}</Badge>}
                                        {isApplied && (
                                            <Badge variant="bg-violet-100 text-violet-700">
                                                <CheckCircle2 size={10} className="inline mr-1" />Applied
                                            </Badge>
                                        )}
                                    </div>
                                    <h2 className="text-xl font-bold text-surface-900">{viewDrive.title}</h2>
                                    <p className="text-surface-500 flex items-center gap-1.5 mt-1">
                                        <Building2 size={15} /> {viewDrive.company}
                                    </p>
                                </div>
                            </div>

                            {/* Quick Info Grid */}
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                <div className="rounded-xl bg-surface-50 px-3 py-3 text-center">
                                    <p className="text-[10px] text-surface-400 uppercase tracking-wider font-medium">Salary</p>
                                    <p className="text-sm font-bold text-surface-900 mt-1">{formatSalary(viewDrive.salary)}</p>
                                    {viewDrive.ctcPeriod && <p className="text-[10px] text-surface-400">/{viewDrive.ctcPeriod}</p>}
                                </div>
                                <div className="rounded-xl bg-surface-50 px-3 py-3 text-center">
                                    <p className="text-[10px] text-surface-400 uppercase tracking-wider font-medium">Location</p>
                                    <p className="text-sm font-bold text-surface-900 mt-1">{viewDrive.location || 'Remote'}</p>
                                </div>
                                <div className="rounded-xl bg-surface-50 px-3 py-3 text-center">
                                    <p className="text-[10px] text-surface-400 uppercase tracking-wider font-medium">Openings</p>
                                    <p className="text-sm font-bold text-surface-900 mt-1">{viewDrive.vacancies > 0 ? viewDrive.vacancies : 'N/A'}</p>
                                </div>
                                <div className="rounded-xl bg-surface-50 px-3 py-3 text-center">
                                    <p className="text-[10px] text-surface-400 uppercase tracking-wider font-medium">Deadline</p>
                                    <p className={`text-sm font-bold mt-1 ${isExpired ? 'text-surface-400' : daysLeft <= 7 ? 'text-rose-600' : 'text-surface-900'}`}>
                                        {viewDrive.deadline
                                            ? new Date(viewDrive.deadline).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
                                            : 'N/A'}
                                    </p>
                                    {!isExpired && daysLeft >= 0 && (
                                        <p className={`text-[10px] font-medium ${daysLeft <= 7 ? 'text-rose-500' : 'text-amber-600'}`}>{daysLeft}d left</p>
                                    )}
                                </div>
                            </div>

                            {/* Description */}
                            {viewDrive.description && (
                                <div>
                                    <h3 className="text-sm font-semibold text-surface-900 mb-2">About This Role</h3>
                                    <p className="text-sm leading-6 text-surface-600 whitespace-pre-line">{viewDrive.description}</p>
                                </div>
                            )}

                            {/* Eligibility */}
                            <div>
                                <h3 className="text-sm font-semibold text-surface-900 mb-2">Eligibility</h3>
                                <div className="grid grid-cols-2 gap-2">
                                    {viewDrive.CGPA > 0 && (
                                        <div className="flex items-center gap-2 p-2.5 rounded-lg bg-surface-50 text-sm">
                                            <GraduationCap size={15} className="text-blue-600 shrink-0" />
                                            <span className="text-surface-600">CGPA ≥ <strong>{viewDrive.CGPA}</strong></span>
                                        </div>
                                    )}
                                    <div className="flex items-center gap-2 p-2.5 rounded-lg bg-surface-50 text-sm">
                                        <Briefcase size={15} className="text-blue-600 shrink-0" />
                                        <span className="text-surface-600">Backlogs: <strong>{viewDrive.Backlogs > 0 ? `≤ ${viewDrive.Backlogs}` : 'None'}</strong></span>
                                    </div>
                                    {viewDrive.department.length > 0 && (
                                        <div className="flex items-start gap-2 p-2.5 rounded-lg bg-surface-50 text-sm col-span-2">
                                            <Users size={15} className="text-blue-600 shrink-0 mt-0.5" />
                                            <span className="text-surface-600">Depts: <strong>{viewDrive.department.join(', ')}</strong></span>
                                        </div>
                                    )}
                                    {viewDrive.studyingYear && (
                                        <div className="flex items-center gap-2 p-2.5 rounded-lg bg-surface-50 text-sm">
                                            <Calendar size={15} className="text-blue-600 shrink-0" />
                                            <span className="text-surface-600">Year: <strong>{viewDrive.studyingYear}</strong></span>
                                        </div>
                                    )}
                                    {viewDrive.experience && (
                                        <div className="flex items-center gap-2 p-2.5 rounded-lg bg-surface-50 text-sm">
                                            <Clock size={15} className="text-blue-600 shrink-0" />
                                            <span className="text-surface-600 capitalize">Exp: <strong>{viewDrive.experience}</strong></span>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* External JD */}
                            {viewDrive.externalLink && (
                                <a href={viewDrive.externalLink} target="_blank" rel="noopener noreferrer">
                                    <Button variant="ghost" size="sm">
                                        <ExternalLink size={14} /> View Full Job Description
                                    </Button>
                                </a>
                            )}

                            {/* Footer Actions */}
                            <div className="flex items-center justify-end gap-3 pt-4 border-t border-surface-100">
                                <Button variant="ghost" onClick={() => setViewDrive(null)}>Close</Button>
                                {isApplied ? (
                                    <Link to="/applications">
                                        <Button variant="outline">
                                            <CheckCircle2 size={15} /> View Application
                                        </Button>
                                    </Link>
                                ) : !isExpired ? (
                                    <Button onClick={() => { setViewDrive(null); setApplyDrive(viewDrive); }}>
                                        <Send size={15} /> Apply Now
                                    </Button>
                                ) : null}
                            </div>
                        </div>
                    );
                })()}
            </Modal>

            {/* ─── APPLY MODAL ─── */}
            <Modal isOpen={!!applyDrive} onClose={() => setApplyDrive(null)} title="Apply to Drive" size="xl">
                {applyDrive && (
                    <>
                        {/* Drive Info Header */}
                        <div className="flex items-center gap-3 pb-4 mb-4 border-b border-surface-100">
                            <Avatar name={applyDrive.company || applyDrive.title} size="md" />
                            <div>
                                <p className="font-semibold text-surface-900">{applyDrive.title}</p>
                                <p className="text-sm text-surface-500">{applyDrive.company}</p>
                            </div>
                        </div>

                        {fetcher.data?.error && (
                            <div className="mb-4 flex items-center gap-2 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
                                <AlertCircle size={15} className="shrink-0" /> {fetcher.data.error}
                            </div>
                        )}

                        <fetcher.Form method="post" className="space-y-5">
                            <input type="hidden" name="driveId" value={applyDrive.id} />

                            {/* Section 1: Contact */}
                            <div>
                                <p className="text-xs font-semibold text-surface-400 uppercase tracking-widest mb-3">Contact Details</p>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-sm font-medium text-surface-700 mb-1">Phone Number <span className="text-rose-500">*</span></label>
                                        <input name="phoneNumber" type="tel" required defaultValue={profile.phoneNumber || ''} placeholder="9876543210" className="form-input w-full" />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-surface-700 mb-1">Current City <span className="text-rose-500">*</span></label>
                                        <input name="currentCity" type="text" required defaultValue={profile.city || ''} placeholder="e.g. Pune" className="form-input w-full" />
                                    </div>
                                </div>
                            </div>

                            {/* Section 2: Academic */}
                            <div>
                                <p className="text-xs font-semibold text-surface-400 uppercase tracking-widest mb-3">Academic Details</p>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-sm font-medium text-surface-700 mb-1">Degree <span className="text-rose-500">*</span></label>
                                        <select name="degree" required defaultValue="" className="form-input w-full">
                                            <option value="">Select degree</option>
                                            {DEGREE_OPTIONS.map((degree) => <option key={degree} value={degree}>{degree}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-surface-700 mb-1">Branch <span className="text-rose-500">*</span></label>
                                        <input name="branch" type="text" required defaultValue={profile.department || ''} placeholder="e.g. Computer Science" className="form-input w-full" />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-surface-700 mb-1">Current Year <span className="text-rose-500">*</span></label>
                                        <select name="academicYear" required defaultValue="" className="form-input w-full">
                                            <option value="">Select year</option>
                                            {ACADEMIC_YEAR_OPTIONS.map((y) => <option key={y.value} value={y.value}>{y.label}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-surface-700 mb-1">Graduation Year <span className="text-rose-500">*</span></label>
                                        <input name="graduationYear" type="number" required min={2020} max={2035} defaultValue={defaultGraduationYear} className="form-input w-full" />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-surface-700 mb-1">CGPA <span className="text-rose-500">*</span></label>
                                        <input name="cgpa" type="number" step="0.01" required min={0} max={10} defaultValue={profile.cgpa || ''} placeholder="e.g. 7.50" className="form-input w-full" />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-surface-700 mb-1">Backlogs</label>
                                        <div className="flex items-center gap-2">
                                            <select
                                                name="hasBacklogs"
                                                value={showBacklogCount ? 'true' : 'false'}
                                                onChange={(e) => setShowBacklogCount(e.target.value === 'true')}
                                                className="form-input w-full"
                                            >
                                                <option value="false">No</option>
                                                <option value="true">Yes</option>
                                            </select>
                                            {showBacklogCount && (
                                                <input
                                                    name="backlogCount"
                                                    type="number"
                                                    min={0}
                                                    max={50}
                                                    defaultValue={0}
                                                    placeholder="Count"
                                                    className="form-input w-full"
                                                />
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Section 3: Materials */}
                            <div>
                                <p className="text-xs font-semibold text-surface-400 uppercase tracking-widest mb-3">Application Materials</p>
                                <div className="space-y-3">
                                    <div>
                                        <label className="block text-sm font-medium text-surface-700 mb-1">Key Skills <span className="text-xs text-surface-400 font-normal">(optional)</span></label>
                                        <textarea name="skills" rows={2} defaultValue={(profile.skills || []).join(', ')} placeholder="e.g. Python, React, SQL" className="form-input w-full resize-none" maxLength={2000} />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-surface-700 mb-1">Cover Letter <span className="text-xs text-surface-400 font-normal">(optional)</span></label>
                                        <textarea name="coverLetter" rows={3} placeholder="Tell the company why you are a great fit" className="form-input w-full resize-none" maxLength={5000} />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-surface-700 mb-1">Resume URL <span className="text-xs text-surface-400 font-normal">(optional)</span></label>
                                        <input name="resumeFileId" type="url" placeholder="https://drive.google.com/your-resume" className="form-input w-full" />
                                    </div>
                                </div>
                            </div>

                            {/* Section 4: Projects */}
                            <div>
                                <div className="flex items-center justify-between mb-3">
                                    <p className="text-xs font-semibold text-surface-400 uppercase tracking-widest">
                                        Projects <span className="normal-case font-normal text-surface-300">(optional)</span>
                                    </p>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => setProjects(prev => [...prev, { title: '', description: '', technologies: '', projectLink: '' }])}
                                    >
                                        <Plus size={13} /> Add Project
                                    </Button>
                                </div>
                                {projects.map((proj, i) => (
                                    <div key={i} className="relative p-4 mb-3 rounded-lg border border-surface-200 bg-surface-50/40 space-y-3">
                                        <button
                                            type="button"
                                            onClick={() => setProjects(prev => prev.filter((_, idx) => idx !== i))}
                                            className="absolute top-3 right-3 text-surface-400 hover:text-rose-500 transition-colors"
                                        >
                                            <Trash2 size={14} />
                                        </button>
                                        <div>
                                            <label className="block text-sm font-medium text-surface-700 mb-1">Title <span className="text-rose-500">*</span></label>
                                            <input
                                                type="text"
                                                value={proj.title}
                                                onChange={e => setProjects(prev => prev.map((p, idx) => idx === i ? { ...p, title: e.target.value } : p))}
                                                className="form-input w-full"
                                                placeholder="e.g. E-commerce Platform"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-surface-700 mb-1">Description</label>
                                            <textarea
                                                rows={2}
                                                value={proj.description}
                                                onChange={e => setProjects(prev => prev.map((p, idx) => idx === i ? { ...p, description: e.target.value } : p))}
                                                className="form-input w-full resize-none"
                                                placeholder="Brief description of what you built and your role"
                                            />
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                            <div>
                                                <label className="block text-sm font-medium text-surface-700 mb-1">Technologies Used</label>
                                                <input
                                                    type="text"
                                                    value={proj.technologies}
                                                    onChange={e => setProjects(prev => prev.map((p, idx) => idx === i ? { ...p, technologies: e.target.value } : p))}
                                                    className="form-input w-full"
                                                    placeholder="React, Node.js, MongoDB"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-surface-700 mb-1">Project Link <span className="text-xs text-surface-400">(optional)</span></label>
                                                <input
                                                    type="text"
                                                    value={proj.projectLink}
                                                    onChange={e => setProjects(prev => prev.map((p, idx) => idx === i ? { ...p, projectLink: e.target.value } : p))}
                                                    className="form-input w-full"
                                                    placeholder="https://github.com/..."
                                                />
                                            </div>
                                        </div>
                                    </div>
                                ))}
                                <input type="hidden" name="projects_json" value={JSON.stringify(projects)} />
                            </div>

                            {/* Section 5: Achievements */}
                            <div>
                                <div className="flex items-center justify-between mb-3">
                                    <p className="text-xs font-semibold text-surface-400 uppercase tracking-widest">
                                        Achievements <span className="normal-case font-normal text-surface-300">(optional)</span>
                                    </p>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => setAchievements(prev => [...prev, { title: '', description: '', date: '' }])}
                                    >
                                        <Plus size={13} /> Add Achievement
                                    </Button>
                                </div>
                                {achievements.map((ach, i) => (
                                    <div key={i} className="relative p-4 mb-3 rounded-lg border border-surface-200 bg-surface-50/40 space-y-3">
                                        <button
                                            type="button"
                                            onClick={() => setAchievements(prev => prev.filter((_, idx) => idx !== i))}
                                            className="absolute top-3 right-3 text-surface-400 hover:text-rose-500 transition-colors"
                                        >
                                            <Trash2 size={14} />
                                        </button>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                            <div>
                                                <label className="block text-sm font-medium text-surface-700 mb-1">Title <span className="text-rose-500">*</span></label>
                                                <input
                                                    type="text"
                                                    value={ach.title}
                                                    onChange={e => setAchievements(prev => prev.map((a, idx) => idx === i ? { ...a, title: e.target.value } : a))}
                                                    className="form-input w-full"
                                                    placeholder="e.g. Hackathon Winner"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-surface-700 mb-1">Date <span className="text-xs text-surface-400">(optional)</span></label>
                                                <input
                                                    type="text"
                                                    value={ach.date}
                                                    onChange={e => setAchievements(prev => prev.map((a, idx) => idx === i ? { ...a, date: e.target.value } : a))}
                                                    className="form-input w-full"
                                                    placeholder="e.g. March 2024"
                                                />
                                            </div>
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-surface-700 mb-1">Description</label>
                                            <textarea
                                                rows={2}
                                                value={ach.description}
                                                onChange={e => setAchievements(prev => prev.map((a, idx) => idx === i ? { ...a, description: e.target.value } : a))}
                                                className="form-input w-full resize-none"
                                                placeholder="Brief description of the achievement"
                                            />
                                        </div>
                                    </div>
                                ))}
                                <input type="hidden" name="achievements_json" value={JSON.stringify(achievements)} />
                            </div>

                            {/* Section 6: Experiences */}
                            <div>
                                <div className="flex items-center justify-between mb-3">
                                    <p className="text-xs font-semibold text-surface-400 uppercase tracking-widest">
                                        Experiences <span className="normal-case font-normal text-surface-300">(optional)</span>
                                    </p>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => setExperiences(prev => [...prev, { companyName: '', role: '', description: '', startDate: '', endDate: '' }])}
                                    >
                                        <Plus size={13} /> Add Experience
                                    </Button>
                                </div>
                                {experiences.map((exp, i) => (
                                    <div key={i} className="relative p-4 mb-3 rounded-lg border border-surface-200 bg-surface-50/40 space-y-3">
                                        <button
                                            type="button"
                                            onClick={() => setExperiences(prev => prev.filter((_, idx) => idx !== i))}
                                            className="absolute top-3 right-3 text-surface-400 hover:text-rose-500 transition-colors"
                                        >
                                            <Trash2 size={14} />
                                        </button>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                            <div>
                                                <label className="block text-sm font-medium text-surface-700 mb-1">Company Name <span className="text-rose-500">*</span></label>
                                                <input
                                                    type="text"
                                                    value={exp.companyName}
                                                    onChange={e => setExperiences(prev => prev.map((x, idx) => idx === i ? { ...x, companyName: e.target.value } : x))}
                                                    className="form-input w-full"
                                                    placeholder="e.g. Google"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-surface-700 mb-1">Role <span className="text-rose-500">*</span></label>
                                                <input
                                                    type="text"
                                                    value={exp.role}
                                                    onChange={e => setExperiences(prev => prev.map((x, idx) => idx === i ? { ...x, role: e.target.value } : x))}
                                                    className="form-input w-full"
                                                    placeholder="e.g. Software Intern"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-surface-700 mb-1">Start Date</label>
                                                <input
                                                    type="text"
                                                    value={exp.startDate}
                                                    onChange={e => setExperiences(prev => prev.map((x, idx) => idx === i ? { ...x, startDate: e.target.value } : x))}
                                                    className="form-input w-full"
                                                    placeholder="e.g. June 2023"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-surface-700 mb-1">End Date</label>
                                                <input
                                                    type="text"
                                                    value={exp.endDate}
                                                    onChange={e => setExperiences(prev => prev.map((x, idx) => idx === i ? { ...x, endDate: e.target.value } : x))}
                                                    className="form-input w-full"
                                                    placeholder="e.g. August 2023 or Present"
                                                />
                                            </div>
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-surface-700 mb-1">Description</label>
                                            <textarea
                                                rows={2}
                                                value={exp.description}
                                                onChange={e => setExperiences(prev => prev.map((x, idx) => idx === i ? { ...x, description: e.target.value } : x))}
                                                className="form-input w-full resize-none"
                                                placeholder="What you worked on and what you learned"
                                            />
                                        </div>
                                    </div>
                                ))}
                                <input type="hidden" name="experiences_json" value={JSON.stringify(experiences)} />
                            </div>

                            {/* Terms */}
                            <label className="flex items-start gap-3 cursor-pointer pt-2 border-t border-surface-100">
                                <input type="checkbox" name="agreedToTerms" required className="mt-0.5 accent-blue-600" />
                                <span className="text-sm text-surface-600">
                                    I confirm all information is accurate and can be shared with the recruiting company for this application.
                                </span>
                            </label>

                            {/* Actions */}
                            <div className="flex items-center justify-end gap-3 pt-2">
                                <Button type="button" variant="ghost" onClick={() => setApplyDrive(null)}>
                                    Cancel
                                </Button>
                                <Button type="submit" isLoading={fetcher.state !== 'idle'} disabled={fetcher.state !== 'idle'}>
                                    <Send size={15} /> Submit Application
                                </Button>
                            </div>
                        </fetcher.Form>
                    </>
                )}
            </Modal>
        </div>
    );
}
