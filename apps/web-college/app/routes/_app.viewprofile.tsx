import {
    ArrowLeft, ArrowUpRight, Award, BookOpenText, BriefcaseBusiness,
    Building2, Calendar, FolderKanban, GraduationCap, Hash,
    Mail, MapPin, Phone, Star, Trophy, Eye, EyeOff,
} from 'lucide-react';
import { Badge, Card } from '@careernest/ui';
import type { MetaFunction, LoaderFunctionArgs } from '@remix-run/node';
import { json, redirect } from '@remix-run/node';
import { useLoaderData, Link } from '@remix-run/react';
import { requireUserSession } from '~/auth.server';
import { api, withBasePath } from '@careernest/lib';
import { useEffect, useState } from 'react';
import { InlineCertificateViewer } from '~/components/InlineCertificateViewer';

export const meta: MetaFunction<typeof loader> = ({ data }) => {
    const name = (data as any)?.student?.name || 'Profile';
    return [{ title: `${name} – CareerNest` }];
};

export async function loader({ request }: LoaderFunctionArgs) {
    const { token } = await requireUserSession(request);
    const url = new URL(request.url);
    const sid = url.searchParams.get('sid');
    if (!sid) return redirect(withBasePath('/students'));

    let student: any = null;
    let profile: any = null;

    try {
        const res = await api.students.getDirectoryProfile(token, sid) as any;
        profile = res.data || res;
        student = profile?.summary || profile;
    } catch {
        throw redirect(withBasePath('/students'));
    }

    return json({ student, profile, sid });
}

function getInitials(name: string) {
    return (name || '?').split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2);
}

function ProfileAvatar({ src, name }: { src: string; name: string }) {
    const [hasError, setHasError] = useState(false);
    useEffect(() => { setHasError(false); }, [src]);

    if (src && !hasError) {
        return (
            <img src={src} alt={name} crossOrigin="anonymous"
                onError={() => setHasError(true)}
                className="h-24 w-24 rounded-full border-4 border-white object-cover shadow" />
        );
    }
    return (
        <div className="h-24 w-24 flex items-center justify-center rounded-full border-4 border-white bg-primary-600 text-2xl font-bold text-white shadow">
            {getInitials(name)}
        </div>
    );
}

function formatDate(d: string | null | undefined) {
    if (!d) return '—';
    return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function CertificatePreviewToggle({ url, title }: { url?: string; title: string }) {
    if (!url) return null;
    return <InlineCertificateViewer url={url} title={title} className="mt-2" />;
}

export default function CollegeViewProfile() {
    const { profile, sid } = useLoaderData<typeof loader>() as { profile: any; student: any; sid: string };

    const summary = profile?.summary || {};
    const name: string = summary?.name || profile?.name || '—';
    const headline: string = summary?.headline || '';
    const about: string = summary?.about || '';
    const city: string = summary?.city || '';
    const profilePic: string = summary?.profilePicture || '';
    const cgpa = summary?.cgpa ?? null;
    const skills: string[] = summary?.skills || [];
    const achievements: any[] = profile?.achievements || [];
    const education: any[] = profile?.education || [];
    const experience: any[] = profile?.experience || [];
    const projects: any[] = profile?.projects || [];
    const dept: string = summary?.department || '';

    return (
        <div className="mx-auto max-w-3xl space-y-4 animate-fade-in pb-12">
            <Link to="/students" className="inline-flex items-center gap-2 text-sm font-medium text-surface-500 hover:text-surface-700 transition-colors">
                <ArrowLeft size={16} /> Back to Students
            </Link>

            <Card className="overflow-hidden !p-0 border border-surface-200">
                <div className="h-32 bg-gradient-to-br from-primary-100 to-indigo-100" />
                <div className="relative px-6 pb-5">
                    <div className="-mt-12 flex flex-col sm:flex-row sm:items-end gap-4">
                        <ProfileAvatar src={profilePic} name={name} />
                        <div className="flex-1 pt-2 sm:pb-1">
                            <h1 className="text-xl font-bold text-surface-900">{name}</h1>
                            {headline && <p className="text-surface-600 mt-0.5 text-sm">{headline}</p>}
                            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-surface-500">
                                {dept && <span className="inline-flex items-center gap-1.5"><Building2 size={13} />{dept}</span>}
                                {city && <span className="inline-flex items-center gap-1.5"><MapPin size={13} />{city}</span>}
                            </div>
                        </div>
                        {sid && (
                            <Link
                                to={`/students/${sid}`}
                                className="shrink-0 inline-flex items-center gap-1.5 rounded-lg border border-surface-200 bg-white px-3 py-1.5 text-sm font-medium text-surface-700 hover:bg-surface-50"
                            >
                                Full Profile <ArrowUpRight size={13} />
                            </Link>
                        )}
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                        {cgpa != null && <Badge variant="bg-amber-50 text-amber-700">CGPA {cgpa}</Badge>}
                    </div>
                </div>
            </Card>

            {about && (
                <Card className="border border-surface-200 !p-5">
                    <h2 className="text-base font-semibold text-surface-900 mb-3">About</h2>
                    <p className="text-sm leading-7 text-surface-600 whitespace-pre-wrap">{about}</p>
                </Card>
            )}

            {skills.length > 0 && (
                <Card className="border border-surface-200 !p-5">
                    <div className="flex items-center gap-2 mb-3">
                        <Star size={16} className="text-surface-500" />
                        <h2 className="text-base font-semibold text-surface-900">Skills</h2>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {skills.map((skill) => (
                            <span key={skill} className="rounded-md border border-surface-200 bg-surface-50 px-3 py-1.5 text-sm font-medium text-surface-700">{skill}</span>
                        ))}
                    </div>
                </Card>
            )}

            {experience.length > 0 && (
                <Card className="border border-surface-200 !p-5">
                    <div className="flex items-center gap-2 mb-3">
                        <BriefcaseBusiness size={16} className="text-surface-500" />
                        <h2 className="text-base font-semibold text-surface-900">Experience</h2>
                    </div>
                    <div className="divide-y divide-surface-100">
                        {experience.map((exp: any, i: number) => (
                            <div key={i} className={`flex gap-3 ${i > 0 ? 'pt-4' : ''} ${i < experience.length - 1 ? 'pb-4' : ''}`}>
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-surface-100 text-surface-500">
                                    <BriefcaseBusiness size={18} />
                                </div>
                                <div className="flex-1">
                                    <h3 className="font-semibold text-surface-900 text-sm">{exp.role || exp.title || '—'}</h3>
                                    <p className="text-sm text-surface-600">{exp.company || ''}</p>
                                    <p className="text-xs text-surface-400 mt-0.5">
                                        {exp.start || exp.startDate || '—'}{(exp.end || exp.endDate) ? ` – ${exp.end || exp.endDate}` : ' – Present'}
                                    </p>
                                    <CertificatePreviewToggle
                                        url={exp.certificateUrl}
                                        title={`${exp.role || exp.title || 'Experience'} certificate`}
                                    />
                                </div>
                            </div>
                        ))}
                    </div>
                </Card>
            )}

            {education.length > 0 && (
                <Card className="border border-surface-200 !p-5">
                    <div className="flex items-center gap-2 mb-3">
                        <BookOpenText size={16} className="text-surface-500" />
                        <h2 className="text-base font-semibold text-surface-900">Education</h2>
                    </div>
                    <div className="divide-y divide-surface-100">
                        {education.map((edu: any, i: number) => (
                            <div key={i} className={`flex gap-3 ${i > 0 ? 'pt-4' : ''} ${i < education.length - 1 ? 'pb-4' : ''}`}>
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-surface-100 text-surface-500">
                                    <GraduationCap size={18} />
                                </div>
                                <div className="flex-1">
                                    <h3 className="font-semibold text-surface-900 text-sm">{edu.level || 'Education'}</h3>
                                    <p className="text-sm text-surface-600">{edu.institution || edu.board || ''}</p>
                                    {edu.year && <p className="text-xs text-surface-400 mt-0.5">{edu.year}</p>}
                                </div>
                            </div>
                        ))}
                    </div>
                </Card>
            )}

            {projects.length > 0 && (
                <Card className="border border-surface-200 !p-5">
                    <div className="flex items-center gap-2 mb-3">
                        <FolderKanban size={16} className="text-surface-500" />
                        <h2 className="text-base font-semibold text-surface-900">Projects</h2>
                    </div>
                    <div className="divide-y divide-surface-100">
                        {projects.map((proj: any, i: number) => (
                            <div key={i} className={`${i > 0 ? 'pt-4' : ''} ${i < projects.length - 1 ? 'pb-4' : ''}`}>
                                <div className="flex items-start justify-between gap-3">
                                    <h3 className="font-semibold text-surface-900 text-sm">{proj.title || '—'}</h3>
                                    {proj.projectUrl && (
                                        <a href={proj.projectUrl} target="_blank" rel="noreferrer"
                                            className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 shrink-0">
                                            Live <ArrowUpRight size={11} />
                                        </a>
                                    )}
                                </div>
                                {proj.shortDescription && <p className="mt-1 text-sm text-surface-500">{proj.shortDescription}</p>}
                            </div>
                        ))}
                    </div>
                </Card>
            )}

            {achievements.length > 0 && (
                <Card className="border border-surface-200 !p-5">
                    <div className="flex items-center gap-2 mb-3">
                        <Trophy size={16} className="text-surface-500" />
                        <h2 className="text-base font-semibold text-surface-900">Achievements</h2>
                    </div>
                    <div className="divide-y divide-surface-100">
                        {achievements.map((ach: any, i: number) => (
                            <div key={i} className={`flex gap-3 ${i > 0 ? 'pt-4' : ''} ${i < achievements.length - 1 ? 'pb-4' : ''}`}>
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                                    <Trophy size={16} />
                                </div>
                                <div className="flex-1">
                                    <h3 className="font-semibold text-surface-900 text-sm">{ach.title || '—'}</h3>
                                    {ach.description && <p className="mt-1 text-sm text-surface-500">{ach.description}</p>}
                                    {ach.date && <p className="text-xs text-surface-400 mt-0.5">{formatDate(ach.date)}</p>}
                                    <CertificatePreviewToggle
                                        url={ach.certificateUrl}
                                        title={`${ach.title || 'Achievement'} certificate`}
                                    />
                                </div>
                            </div>
                        ))}
                    </div>
                </Card>
            )}

            {!about && skills.length === 0 && experience.length === 0 && projects.length === 0 && achievements.length === 0 && (
                <Card className="!p-8 text-center border border-surface-200">
                    <Award size={28} className="mx-auto text-surface-300 mb-3" />
                    <p className="text-surface-500 text-sm">This student hasn't completed their profile yet.</p>
                </Card>
            )}
        </div>
    );
}
