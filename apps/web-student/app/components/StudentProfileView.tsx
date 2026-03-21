import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { StudentProfileResponse } from '@careernest/shared';
import { Badge, Card } from '@careernest/ui';
import {
    ArrowUpRight,
    BookOpenText,
    BriefcaseBusiness,
    Building2,
    FolderKanban,
    GraduationCap,
    MapPin,
    ShieldCheck,
    Sparkles,
    Star,
    Trophy,
} from 'lucide-react';
import {
    formatJoinedDate,
    getProfileInitials,
    normalizeProfilePictureUrl,
} from '~/utils/student-profile';
import { InlineCertificateViewer } from '~/components/InlineCertificateViewer';

function SectionCard({
    icon,
    title,
    count,
    children,
}: {
    icon: ReactNode;
    title: string;
    count?: number;
    children: ReactNode;
}) {
    return (
        <Card className="rounded-lg border border-surface-200 bg-white !p-5">
            <div className="mb-5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-surface-100 text-surface-500">
                        {icon}
                    </div>
                    <h2 className="text-sm font-semibold text-surface-900">{title}</h2>
                </div>

                {typeof count === 'number' ? (
                    <Badge variant="bg-surface-100 text-surface-600">{count}</Badge>
                ) : null}
            </div>
            {children}
        </Card>
    );
}

function EmptyState({ label }: { label: string }) {
    return (
        <div className="rounded-md bg-surface-50 border-dashed px-4 py-6 text-sm leading-6 text-surface-500">
            {label}
        </div>
    );
}

function AvatarBlock({
    profilePicture,
    name,
}: {
    profilePicture: string;
    name: string;
}) {
    const [hasImageError, setHasImageError] = useState(false);
    const normalizedProfilePicture = normalizeProfilePictureUrl(profilePicture);

    useEffect(() => {
        setHasImageError(false);
    }, [normalizedProfilePicture]);

    if (normalizedProfilePicture && !hasImageError) {
        return (
            <img
                src={normalizedProfilePicture}
                alt={name}
                crossOrigin="anonymous"
                onError={() => setHasImageError(true)}
                className="h-16 w-16 rounded-lg object-cover"
            />
        );
    }

    return (
        <div className="flex h-16 w-16 items-center justify-center rounded-lg bg-surface-100 text-xl font-semibold text-surface-600">
            {getProfileInitials(name)}
        </div>
    );
}

export function StudentProfileView({
    profile,
    action,
    sidebar,
}: {
    profile: StudentProfileResponse;
    action?: ReactNode;
    sidebar?: ReactNode;
}) {
    const showcaseCount =
        profile.projects.length + profile.experience.length + profile.achievements.length;
    const joinedDate = formatJoinedDate(profile.identity.createdAt);

    return (
        <div className="space-y-6">
            {/* Profile Header */}
            <Card className="rounded-lg border border-surface-200 bg-white !p-6">
                <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex gap-4">
                        <AvatarBlock
                            profilePicture={profile.summary.profilePicture}
                            name={profile.identity.name}
                        />
                        <div className="space-y-2">
                            <div className="flex items-center gap-2">
                                <h1 className="text-xl font-semibold text-surface-900">
                                    {profile.identity.name}
                                </h1>
                                <Badge variant="bg-surface-100 text-surface-600">
                                    {profile.privacy.campusOnly ? 'Campus-only' : 'Student'}
                                </Badge>
                            </div>
                            <p className="text-sm text-surface-500">
                                {profile.summary.headline ||
                                    'No headline added yet.'}
                            </p>
                            <div className="flex flex-wrap items-center gap-2">
                                {profile.identity.departmentName ? (
                                    <Badge variant="bg-primary-50 text-primary-700">
                                        <GraduationCap size={12} className="mr-1" />
                                        {profile.identity.departmentName}
                                    </Badge>
                                ) : null}
                                {profile.summary.currentYear ? (
                                    <Badge variant="bg-surface-100 text-surface-600">
                                        {profile.summary.currentYear}
                                    </Badge>
                                ) : null}
                                {profile.summary.cgpa ? (
                                    <Badge variant="bg-surface-100 text-surface-600">
                                        CGPA {profile.summary.cgpa}
                                    </Badge>
                                ) : null}
                            </div>
                            <div className="flex flex-wrap items-center gap-3 text-sm text-surface-400">
                                {profile.identity.collegeName ? (
                                    <span className="inline-flex items-center gap-1.5">
                                        <Building2 size={14} />
                                        {profile.identity.collegeName}
                                    </span>
                                ) : null}
                                {profile.summary.city ? (
                                    <span className="inline-flex items-center gap-1.5">
                                        <MapPin size={14} />
                                        {profile.summary.city}
                                    </span>
                                ) : null}
                                {joinedDate ? <span>Joined {joinedDate}</span> : null}
                            </div>
                        </div>
                    </div>
                    {action ? <div className="flex flex-wrap gap-2">{action}</div> : null}
                </div>

                <div className="mt-5 grid grid-cols-3 gap-4 border-t border-surface-100 pt-5">
                    <div>
                        <p className="text-xs text-surface-400">Profile strength</p>
                        <p className="mt-1 text-lg font-semibold text-surface-900">{profile.summary.completionScore}%</p>
                    </div>
                    <div>
                        <p className="text-xs text-surface-400">Skills shared</p>
                        <p className="mt-1 text-lg font-semibold text-surface-900">{profile.summary.skills.length}</p>
                    </div>
                    <div>
                        <p className="text-xs text-surface-400">Showcase items</p>
                        <p className="mt-1 text-lg font-semibold text-surface-900">{showcaseCount}</p>
                    </div>
                </div>
            </Card>

            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
                <div className="space-y-6">
                    <SectionCard icon={<Sparkles size={18} />} title="About">
                        {profile.summary.about ? (
                            <p className="text-sm leading-7 text-surface-600 sm:text-[0.97rem]">
                                {profile.summary.about}
                            </p>
                        ) : (
                            <EmptyState label="Add a short story about your goals, interests, and the work you want your campus to know you for." />
                        )}
                    </SectionCard>

                    <SectionCard
                        icon={<Star size={18} />}
                        title="Skills"
                        count={profile.summary.skills.length}
                    >
                        {profile.summary.skills.length > 0 ? (
                            <div className="flex flex-wrap gap-2.5">
                                {profile.summary.skills.map((skill) => (
                                    <span
                                        key={skill}
                                        className="rounded-md border border-surface-200 bg-surface-50 px-3 py-1.5 text-sm font-medium text-surface-700"
                                    >
                                        {skill}
                                    </span>
                                ))}
                            </div>
                        ) : (
                            <EmptyState label="No skills added yet." />
                        )}
                    </SectionCard>

                    <SectionCard
                        icon={<FolderKanban size={18} />}
                        title="Projects"
                        count={profile.projects.length}
                    >
                        {profile.projects.length > 0 ? (
                            <div className="space-y-4">
                                {profile.projects.map((project) => (
                                    <div
                                        key={project.id}
                                        className="rounded-md bg-surface-50 px-4 py-4"
                                    >
                                        <div className="flex flex-wrap items-start justify-between gap-3">
                                            <div>
                                                <h3 className="font-semibold text-surface-900">
                                                    {project.title}
                                                </h3>
                                                <p className="mt-1 text-sm leading-6 text-surface-600">
                                                    {project.shortDescription}
                                                </p>
                                            </div>
                                            <div className="flex gap-2">
                                                {project.projectUrl ? (
                                                    <a
                                                        href={project.projectUrl}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="inline-flex items-center gap-1 rounded-full bg-primary-50 px-3 py-1.5 text-xs font-semibold text-primary-700"
                                                    >
                                                        Live
                                                        <ArrowUpRight size={12} />
                                                    </a>
                                                ) : null}
                                                {project.repositoryUrl ? (
                                                    <a
                                                        href={project.repositoryUrl}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="inline-flex items-center gap-1 rounded-full bg-surface-100 px-3 py-1.5 text-xs font-semibold text-surface-700"
                                                    >
                                                        Repo
                                                        <ArrowUpRight size={12} />
                                                    </a>
                                                ) : null}
                                            </div>
                                        </div>

                                        {project.technologiesUsed.length > 0 ? (
                                            <div className="mt-4 flex flex-wrap gap-2">
                                                {project.technologiesUsed.map((technology) => (
                                                    <span
                                                        key={technology}
                                                        className="rounded-full border border-surface-200 bg-white px-3 py-1 text-xs font-medium text-surface-600"
                                                    >
                                                        {technology}
                                                    </span>
                                                ))}
                                            </div>
                                        ) : null}
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <EmptyState label="No projects added yet." />
                        )}
                    </SectionCard>

                    <SectionCard
                        icon={<BriefcaseBusiness size={18} />}
                        title="Experience"
                        count={profile.experience.length}
                    >
                        {profile.experience.length > 0 ? (
                            <div className="space-y-4">
                                {profile.experience.map((item) => (
                                    <div
                                        key={item.id}
                                        className="rounded-md bg-surface-50 px-4 py-4"
                                    >
                                        <div className="flex flex-wrap items-center justify-between gap-3">
                                            <div>
                                                <h3 className="font-semibold text-surface-900">
                                                    {item.title}
                                                </h3>
                                                <p className="text-sm text-surface-500">
                                                    {item.company}
                                                </p>
                                            </div>
                                            <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-surface-600">
                                                {item.start} - {item.end}
                                            </span>
                                        </div>
                                        <p className="mt-3 text-sm leading-6 text-surface-600">
                                            {item.description}
                                        </p>
                                        {item.certificateUrl ? (
                                            <>
                                                <a
                                                    href={item.certificateUrl}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700"
                                                >
                                                    View certificate
                                                    <ArrowUpRight size={14} />
                                                </a>
                                                <InlineCertificateViewer
                                                    url={item.certificateUrl}
                                                    title={`${item.title} certificate`}
                                                />
                                            </>
                                        ) : null}
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <EmptyState label="No experience shared yet." />
                        )}
                    </SectionCard>

                    <SectionCard
                        icon={<Trophy size={18} />}
                        title="Achievements"
                        count={profile.achievements.length}
                    >
                        {profile.achievements.length > 0 ? (
                            <div className="space-y-4">
                                {profile.achievements.map((achievement) => (
                                    <div
                                        key={achievement.id}
                                        className="rounded-md bg-surface-50 px-4 py-4"
                                    >
                                        <div className="flex items-start justify-between gap-4">
                                            <div>
                                                <h3 className="font-semibold text-surface-900">
                                                    {achievement.title}
                                                </h3>
                                                <p className="mt-1 text-sm leading-6 text-surface-600">
                                                    {achievement.description}
                                                </p>
                                            </div>
                                            {achievement.certificateUrl ? (
                                                <div className="w-full max-w-xs">
                                                    <a
                                                        href={achievement.certificateUrl}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700"
                                                    >
                                                        Certificate
                                                        <ArrowUpRight size={14} />
                                                    </a>
                                                    <InlineCertificateViewer
                                                        url={achievement.certificateUrl}
                                                        title={`${achievement.title} certificate`}
                                                    />
                                                </div>
                                            ) : null}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <EmptyState label="No achievements added yet." />
                        )}
                    </SectionCard>

                    <SectionCard
                        icon={<BookOpenText size={18} />}
                        title="Education"
                        count={profile.education.length}
                    >
                        {profile.education.length > 0 ? (
                            <div className="space-y-4">
                                {profile.education.map((education) => (
                                    <div
                                        key={education.id}
                                        className="rounded-md bg-surface-50 px-4 py-4"
                                    >
                                        <div className="flex flex-wrap items-center justify-between gap-3">
                                            <div>
                                                <h3 className="font-semibold text-surface-900">
                                                    {education.level}
                                                </h3>
                                                <p className="text-sm text-surface-500">
                                                    {education.institution ||
                                                        education.board ||
                                                        education.department ||
                                                        'Academic record'}
                                                </p>
                                            </div>
                                            <div className="text-right text-sm font-medium text-surface-500">
                                                {education.year || ' '}
                                            </div>
                                        </div>
                                        <div className="mt-3 flex flex-wrap gap-2 text-xs text-surface-500">
                                            {education.department ? (
                                                <span className="rounded-full bg-white px-3 py-1">
                                                    {education.department}
                                                </span>
                                            ) : null}
                                            {education.marks ? (
                                                <span className="rounded-full bg-white px-3 py-1">
                                                    Marks/CGPA {education.marks}
                                                </span>
                                            ) : null}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <EmptyState label="No education milestones added yet." />
                        )}
                    </SectionCard>
                </div>

                <div className="space-y-6">
                    {sidebar ? (
                        sidebar
                    ) : (
                        <>
                            <Card className="rounded-lg border border-surface-200 bg-white !p-5">
                                <div className="flex items-center justify-between gap-4">
                                    <div>
                                        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-surface-400">
                                            Profile completion
                                        </p>
                                        <p className="mt-2 text-3xl font-bold text-surface-900">
                                            {profile.summary.completionScore}%
                                        </p>
                                    </div>
                                    <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-surface-100 text-surface-600">
                                        <Star size={18} />
                                    </div>
                                </div>
                                <div className="mt-4 h-2 rounded-full bg-surface-100">
                                    <div
                                        className="h-2 rounded-full bg-primary-600"
                                        style={{ width: `${profile.summary.completionScore}%` }}
                                    />
                                </div>
                                <p className="mt-3 text-sm leading-6 text-surface-500">
                                    Add more sections to make your profile more discoverable inside campus.
                                </p>
                            </Card>

                            <Card className="rounded-lg border border-surface-200 bg-white !p-5">
                                <h2 className="text-lg font-semibold text-surface-900">
                                    Campus visibility
                                </h2>
                                <div className="mt-4 rounded-lg bg-surface-50 p-4">
                                    <div className="flex items-start gap-3">
                                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white text-surface-600">
                                            <ShieldCheck size={18} />
                                        </div>
                                        <div>
                                            <p className="font-semibold text-surface-800">
                                                Students in your college can discover this profile.
                                            </p>
                                            <p className="mt-1 text-sm leading-6 text-surface-500">
                                                Contact details stay hidden. Only the sections you maintain here are shown.
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </Card>

                            <Card className="rounded-lg border border-surface-200 bg-white !p-5">
                                <h2 className="text-lg font-semibold text-surface-900">
                                    Snapshot
                                </h2>
                                <div className="mt-4 space-y-3 text-sm">
                                    <div className="flex items-center justify-between gap-4">
                                        <span className="text-surface-500">College</span>
                                        <span className="text-right font-medium text-surface-800">
                                            {profile.identity.collegeName || 'Not assigned'}
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between gap-4">
                                        <span className="text-surface-500">Department</span>
                                        <span className="text-right font-medium text-surface-800">
                                            {profile.identity.departmentName || 'Not assigned'}
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between gap-4">
                                        <span className="text-surface-500">Current year</span>
                                        <span className="text-right font-medium text-surface-800">
                                            {profile.summary.currentYear || 'Not added'}
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between gap-4">
                                        <span className="text-surface-500">Joined</span>
                                        <span className="text-right font-medium text-surface-800">
                                            {joinedDate || 'Recently'}
                                        </span>
                                    </div>
                                </div>
                            </Card>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
