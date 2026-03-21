import {
    ArrowLeft, ArrowUpRight, Award, BookOpenText, BriefcaseBusiness,
    Building2, Calendar, FolderKanban, GraduationCap, Hash, Mail,
    MapPin, Phone, Star, Trophy, Users,
} from 'lucide-react';
import { Badge, Card } from '@careernest/ui';
import type { MetaFunction, LoaderFunctionArgs } from '@remix-run/node';
import { json, redirect } from '@remix-run/node';
import { useLoaderData, Link } from '@remix-run/react';
import { requireUserSession } from '~/auth.server';
import { api } from '@careernest/lib';
import { useEffect, useState } from 'react';

export const meta: MetaFunction<typeof loader> = ({ data }) => {
    const name = (data as any)?.student?.name || 'Student';
    return [{ title: `${name} – Student Profile – CareerNest` }];
};

export async function loader({ request, params }: LoaderFunctionArgs) {
    const { token, user } = await requireUserSession(request);
    if ((user.role !== 'tpo' && user.role !== 'tpo_assistant') || !user.tenantId) throw redirect('/login');

    const studentId = params.id!;
    let student: any = null;
    let profile: any = null;
    let applications: any[] = [];

    try {
        const res = await api.students.getById(token, studentId) as any;
        student = res.data || res;
    } catch {
        throw new Response('Student not found', { status: 404 });
    }

    try {
        const profileRes = await api.students.getDirectoryProfile(token, studentId) as any;
        profile = profileRes.data || profileRes;
    } catch { /* profile is optional */ }

    try {
        const appsRes = await api.applications.list(token, `studentId=${studentId}&limit=50`) as any;
        applications = appsRes.data || [];
    } catch { /* applications are optional */ }

    return json({ student, profile, applications });
}

function formatDate(d: string | null | undefined) {
    if (!d) return '—';
    return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function stageBadge(stage: string) {
    const map: Record<string, string> = {
        applied: 'bg-blue-50 text-blue-700',
        under_review: 'bg-yellow-50 text-yellow-700',
        shortlisted: 'bg-purple-50 text-purple-700',
        interview_scheduled: 'bg-indigo-50 text-indigo-700',
        selected: 'bg-emerald-50 text-emerald-700',
        rejected: 'bg-rose-50 text-rose-700',
    };
    return map[stage] || 'bg-surface-50 text-surface-600';
}

function stageLabel(stage: string) {
    return stage.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

function getInitials(name: string) {
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
}

function ProfileAvatar({ src, name }: { src: string; name: string }) {
    const [hasError, setHasError] = useState(false);

    useEffect(() => { setHasError(false); }, [src]);

    if (src && !hasError) {
        return (
            <img
                src={src}
                alt={name}
                crossOrigin="anonymous"
                onError={() => setHasError(true)}
                className="h-28 w-28 rounded-full border-4 border-white object-cover shadow"
            />
        );
    }

    return (
        <div className="h-28 w-28 flex items-center justify-center rounded-full border-4 border-white bg-primary-600 text-3xl font-bold text-white shadow">
            {getInitials(name)}
        </div>
    );
}

export default function StudentProfile() {
    const { student, profile, applications } = useLoaderData<typeof loader>() as {
        student: any; profile: any; applications: any[];
    };

    const name = student?.name || '—';
    const email = student?.email || '—';
    const phone = student?.phoneNumber || student?.phone || '';
    const address = student?.address || '';
    const studentId = student?.studentId || '';
    const enrollmentYear = student?.enrollmentYear || student?.enrollmentyear || '';
    const deptName = student?.departmentName || (Array.isArray(student?.department)
        ? (student.department[0]?.name || student.department[0] || '—')
        : (student?.department?.name || student?.department || '—'));

    const headline = profile?.summary?.headline || '';
    const summary = profile?.summary?.about || '';
    const cgpa = profile?.summary?.cgpa ?? student?.cgpa ?? null;
    const currentYear = profile?.summary?.currentYear ?? null;
    const skills: string[] = profile?.summary?.skills || [];
    const achievements: any[] = profile?.achievements || [];
    const education: any[] = profile?.education || [];
    const experience: any[] = profile?.experience || [];
    const projects: any[] = profile?.projects || [];
    const profilePic = profile?.summary?.profilePicture || '';

    const showcaseCount = projects.length + experience.length + achievements.length;

    return (
        <div className="mx-auto max-w-4xl space-y-4 animate-fade-in pb-12">
            {/* Back nav */}
            <Link
                to="/students"
                className="inline-flex items-center gap-2 text-sm font-medium text-surface-500 hover:text-surface-700 transition-colors"
            >
                <ArrowLeft size={16} />
                Back to Students
            </Link>

            {/* LinkedIn-style Banner + Avatar */}
            <Card className="overflow-hidden !p-0 border border-surface-200">
                <div className="h-36 sm:h-44 bg-gradient-to-br from-primary-100 to-indigo-100" />

                <div className="relative px-6 pb-5">
                    <div className="-mt-14 sm:-mt-16 flex flex-col sm:flex-row sm:items-end gap-4">
                        <ProfileAvatar src={profilePic} name={name} />

                        <div className="flex-1 pt-2 sm:pb-1">
                            <div className="flex flex-wrap items-center gap-2">
                                <h1 className="text-2xl font-bold text-surface-900">{name}</h1>
                                {student?.isPlaced && (
                                    <Badge variant="bg-emerald-50 text-emerald-700">Placed ✓</Badge>
                                )}
                            </div>
                            {headline && <p className="text-surface-600 mt-0.5">{headline}</p>}
                            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-surface-500">
                                <span className="inline-flex items-center gap-1.5">
                                    <Building2 size={14} /> {deptName}
                                </span>
                                {address && (
                                    <span className="inline-flex items-center gap-1.5">
                                        <MapPin size={14} /> {address}
                                    </span>
                                )}
                                {currentYear && (
                                    <span className="inline-flex items-center gap-1.5">
                                        <GraduationCap size={14} /> {currentYear} Year
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Quick badges */}
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                        {studentId && (
                            <Badge variant="bg-surface-100 text-surface-600">
                                <Hash size={11} className="mr-1" />{studentId}
                            </Badge>
                        )}
                        {enrollmentYear && (
                            <Badge variant="bg-surface-100 text-surface-600">
                                <Calendar size={11} className="mr-1" />Enrolled {enrollmentYear}
                            </Badge>
                        )}
                        {cgpa != null && (
                            <Badge variant="bg-amber-50 text-amber-700">CGPA {cgpa}</Badge>
                        )}
                        {showcaseCount > 0 && (
                            <Badge variant="bg-surface-100 text-surface-600">
                                <Users size={11} className="mr-1" />{showcaseCount} showcase items
                            </Badge>
                        )}
                    </div>

                    {/* Admin contact row */}
                    <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm text-surface-500 border-t border-surface-100 pt-4">
                        <span className="inline-flex items-center gap-1.5">
                            <Mail size={13} className="text-surface-400" /> {email}
                        </span>
                        {phone && (
                            <span className="inline-flex items-center gap-1.5">
                                <Phone size={13} className="text-surface-400" /> {phone}
                            </span>
                        )}
                    </div>
                </div>
            </Card>

            {/* About */}
            {summary && (
                <Card className="border border-surface-200 !p-5">
                    <h2 className="text-lg font-semibold text-surface-900">About</h2>
                    <p className="mt-3 text-sm leading-7 text-surface-600 whitespace-pre-wrap">{summary}</p>
                </Card>
            )}

            {/* Skills */}
            {skills.length > 0 && (
                <Card className="border border-surface-200 !p-5">
                    <div className="flex items-center gap-2 mb-4">
                        <Star size={18} className="text-surface-500" />
                        <h2 className="text-lg font-semibold text-surface-900">Skills</h2>
                        <Badge variant="bg-surface-100 text-surface-600">{skills.length}</Badge>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {skills.map((skill) => (
                            <span
                                key={skill}
                                className="rounded-md border border-surface-200 bg-surface-50 px-3 py-1.5 text-sm font-medium text-surface-700"
                            >
                                {skill}
                            </span>
                        ))}
                    </div>
                </Card>
            )}

            {/* Applications */}
            {applications.length > 0 && (
                <Card className="border border-surface-200 !p-5">
                    <div className="flex items-center gap-2 mb-4">
                        <BriefcaseBusiness size={18} className="text-surface-500" />
                        <h2 className="text-lg font-semibold text-surface-900">Applications</h2>
                        <Badge variant="bg-surface-100 text-surface-600">{applications.length}</Badge>
                    </div>
                    <div className="divide-y divide-surface-100">
                        {applications.slice(0, 8).map((app: any) => (
                            <div key={app.$id || app.id} className="flex items-center justify-between py-2.5">
                                <span className="text-sm text-surface-700 truncate">{app.driveTitle || app.driveId || '—'}</span>
                                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${stageBadge(app.stage)}`}>
                                    {stageLabel(app.stage)}
                                </span>
                            </div>
                        ))}
                    </div>
                </Card>
            )}

            {/* Experience */}
            {experience.length > 0 && (
                <Card className="border border-surface-200 !p-5">
                    <div className="flex items-center gap-2 mb-4">
                        <BriefcaseBusiness size={18} className="text-surface-500" />
                        <h2 className="text-lg font-semibold text-surface-900">Experience</h2>
                    </div>
                    <div className="divide-y divide-surface-100">
                        {experience.map((exp: any, i: number) => (
                            <div key={i} className={`flex gap-4 ${i > 0 ? 'pt-4' : ''} ${i < experience.length - 1 ? 'pb-4' : ''}`}>
                                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-surface-100 text-surface-500">
                                    <BriefcaseBusiness size={20} />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <h3 className="font-semibold text-surface-900">{exp.role || exp.title || '—'}</h3>
                                    <p className="text-sm text-surface-600">{exp.company || ''}</p>
                                    <p className="text-xs text-surface-400 mt-0.5">
                                        {exp.start || exp.startDate || '—'}{exp.end || exp.endDate ? ` – ${exp.end || exp.endDate}` : ' – Present'}
                                    </p>
                                    {exp.description && <p className="mt-2 text-sm leading-6 text-surface-500">{exp.description}</p>}
                                    {exp.certificateUrl ? (
                                        <a
                                            href={exp.certificateUrl}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-surface-500 hover:text-primary-700"
                                        >
                                            View certificate <ArrowUpRight size={14} />
                                        </a>
                                    ) : null}
                                </div>
                            </div>
                        ))}
                    </div>
                </Card>
            )}

            {/* Education */}
            {education.length > 0 && (
                <Card className="border border-surface-200 !p-5">
                    <div className="flex items-center gap-2 mb-4">
                        <BookOpenText size={18} className="text-surface-500" />
                        <h2 className="text-lg font-semibold text-surface-900">Education</h2>
                    </div>
                    <div className="divide-y divide-surface-100">
                        {education.map((edu: any, i: number) => (
                            <div key={i} className={`flex gap-4 ${i > 0 ? 'pt-4' : ''} ${i < education.length - 1 ? 'pb-4' : ''}`}>
                                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-surface-100 text-surface-500">
                                    <GraduationCap size={20} />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <h3 className="font-semibold text-surface-900">{edu.level || 'Education'}</h3>
                                    <p className="text-sm text-surface-600">
                                        {edu.institution || edu.board || edu.department || 'Academic record'}
                                    </p>
                                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-surface-400">
                                        {edu.year ? <span>{edu.year}</span> : null}
                                        {edu.department ? <span>· {edu.department}</span> : null}
                                        {edu.marks ? <span>· Marks/CGPA: {edu.marks}</span> : null}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </Card>
            )}

            {/* Projects */}
            {projects.length > 0 && (
                <Card className="border border-surface-200 !p-5">
                    <div className="flex items-center gap-2 mb-4">
                        <FolderKanban size={18} className="text-surface-500" />
                        <h2 className="text-lg font-semibold text-surface-900">Projects</h2>
                        <Badge variant="bg-surface-100 text-surface-600">{projects.length}</Badge>
                    </div>
                    <div className="divide-y divide-surface-100">
                        {projects.map((proj: any, i: number) => (
                            <div key={i} className={`${i > 0 ? 'pt-4' : ''} ${i < projects.length - 1 ? 'pb-4' : ''}`}>
                                <div className="flex items-start justify-between gap-3">
                                    <div className="flex gap-3">
                                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-surface-100 text-surface-500">
                                            <FolderKanban size={18} />
                                        </div>
                                        <div>
                                            <h3 className="font-semibold text-surface-900">{proj.title || '—'}</h3>
                                            <p className="mt-0.5 text-sm leading-6 text-surface-500">
                                                {proj.shortDescription || proj.description || ''}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex shrink-0 gap-2">
                                        {proj.projectUrl && (
                                            <a href={proj.projectUrl} target="_blank" rel="noreferrer"
                                                className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100">
                                                Live <ArrowUpRight size={12} />
                                            </a>
                                        )}
                                        {proj.repositoryUrl && (
                                            <a href={proj.repositoryUrl} target="_blank" rel="noreferrer"
                                                className="inline-flex items-center gap-1 rounded-full bg-surface-100 px-3 py-1.5 text-xs font-semibold text-surface-700 hover:bg-surface-200">
                                                Repo <ArrowUpRight size={12} />
                                            </a>
                                        )}
                                    </div>
                                </div>
                                {(proj.technologiesUsed || proj.techStack) && (
                                    <div className="mt-3 ml-13 flex flex-wrap gap-2">
                                        {(Array.isArray(proj.technologiesUsed)
                                            ? proj.technologiesUsed
                                            : Array.isArray(proj.techStack)
                                                ? proj.techStack
                                                : String(proj.technologiesUsed || proj.techStack || '').split(','))
                                            .filter(Boolean)
                                            .map((tech: string, j: number) => (
                                                <span key={j} className="rounded-full border border-surface-200 bg-white px-2.5 py-0.5 text-xs font-medium text-surface-600">
                                                    {tech.trim()}
                                                </span>
                                            ))}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </Card>
            )}

            {/* Achievements */}
            {achievements.length > 0 && (
                <Card className="border border-surface-200 !p-5">
                    <div className="flex items-center gap-2 mb-4">
                        <Trophy size={18} className="text-surface-500" />
                        <h2 className="text-lg font-semibold text-surface-900">Achievements</h2>
                        <Badge variant="bg-surface-100 text-surface-600">{achievements.length}</Badge>
                    </div>
                    <div className="divide-y divide-surface-100">
                        {achievements.map((ach: any, i: number) => (
                            <div key={i} className={`flex gap-4 ${i > 0 ? 'pt-4' : ''} ${i < achievements.length - 1 ? 'pb-4' : ''}`}>
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                                    <Trophy size={18} />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <h3 className="font-semibold text-surface-900">{ach.title || '—'}</h3>
                                    {ach.description && (
                                        <p className="mt-1 text-sm leading-6 text-surface-500">{ach.description}</p>
                                    )}
                                    {ach.date && (
                                        <p className="text-xs text-surface-400 mt-0.5">{formatDate(ach.date)}</p>
                                    )}
                                    {ach.certificateUrl ? (
                                        <a
                                            href={ach.certificateUrl}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-surface-500 hover:text-primary-700"
                                        >
                                            View certificate <ArrowUpRight size={14} />
                                        </a>
                                    ) : null}
                                </div>
                            </div>
                        ))}
                    </div>
                </Card>
            )}

            {/* Empty state */}
            {!headline && !summary && skills.length === 0 && education.length === 0 && experience.length === 0 && projects.length === 0 && achievements.length === 0 && (
                <Card className="!p-8 text-center border border-surface-200">
                    <Award size={32} className="mx-auto text-surface-300 mb-3" />
                    <p className="text-surface-500 text-sm">This student hasn't completed their profile yet.</p>
                </Card>
            )}
        </div>
    );
}
