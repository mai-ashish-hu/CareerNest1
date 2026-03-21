import { useState } from 'react';
import {
    BookOpen, Link2, Video, ExternalLink, Search,
    Play, ListVideo
} from 'lucide-react';
import { EmptyState } from '@careernest/ui';
import type { MetaFunction, LoaderFunctionArgs } from '@remix-run/node';
import { json } from '@remix-run/node';
import { useLoaderData, useNavigate } from '@remix-run/react';
import { requireUserSession } from '~/auth.server';
import { api } from '@careernest/lib';
import type { Course } from '@careernest/shared';

export const meta: MetaFunction = () => [{ title: 'Courses – Student – CareerNest' }];

function getYouTubeThumbnail(url: string): string | null {
    const match = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/v\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/);
    return match ? `https://img.youtube.com/vi/${match[1]}/hqdefault.jpg` : null;
}
function getThumbnailFromContent(contentLink: string): string | null {
    if (!contentLink) return null;
    const direct = getYouTubeThumbnail(contentLink);
    if (direct) return direct;
    try {
        const parsed = JSON.parse(contentLink);
        if (Array.isArray(parsed)) {
            for (const item of parsed) {
                const t = getYouTubeThumbnail(item.url || '');
                if (t) return t;
            }
        }
    } catch { /* not JSON */ }
    return null;
}

const COURSE_TYPE_CONFIG = {
    video:      { Icon: Video,  label: 'Video',       color: 'bg-blue-50 text-blue-700',     accent: 'bg-blue-600' },
    link:       { Icon: Link2,  label: 'Resource',    color: 'bg-green-50 text-green-700',   accent: 'bg-green-600' },
} as const;

export async function loader({ request }: LoaderFunctionArgs) {
    const { token } = await requireUserSession(request);
    const url = new URL(request.url);
    const requestedType = url.searchParams.get('type') || '';
    const type = requestedType === 'video' || requestedType === 'link' ? requestedType : '';

    const coursesRes = await api.courses.list(
        token,
        `limit=100${type ? `&courseType=${type}` : ''}`
    ).catch(() => ({ data: [], total: 0 })) as any;

    const courses: (Course & { sectionCount?: number })[] = (coursesRes.data || []).filter((c: Course) => c.isPublished !== false);
    return json({ courses, total: courses.length, currentType: type });
}

function CourseCard({ course }: { course: Course & { sectionCount?: number } }) {
    const cfg = course.courseType === 'video' ? COURSE_TYPE_CONFIG.video : COURSE_TYPE_CONFIG.link;
    const { Icon } = cfg;
    const navigate = useNavigate();
    const courseId = (course as any).$id || (course as any).id || '';

    const isMultiLink = course.courseType === 'link' && course.contentLink?.trim().startsWith('[');

    const handleAction = () => {
        if (course.courseType === 'link' && course.contentLink && !isMultiLink) {
            // Single-link courses open directly
            window.open(course.contentLink, '_blank');
        } else {
            // Multi-link and video courses navigate to detail page
            navigate(courseId ? `/view-courses/${courseId}` : '/courses');
        }
    };

    return (
        <div
            className="rounded-lg border border-surface-200 bg-white overflow-hidden hover:border-surface-300 transition-colors cursor-pointer group"
            onClick={handleAction}
        >
            {/* Thumbnail */}
            <div className={`relative h-36 ${cfg.accent} flex items-center justify-center overflow-hidden`}>
                {(course.thumbnailUrl || getThumbnailFromContent(course.contentLink || '')) ? (
                    <img src={(course.thumbnailUrl || getThumbnailFromContent(course.contentLink || ''))!} alt={course.name} className="w-full h-full object-cover" />
                ) : (
                    <Icon className="w-10 h-10 text-white/40" />
                )}
                {/* Overlay play button for video courses */}
                {course.courseType === 'video' && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity">
                        <div className="w-12 h-12 rounded-full bg-white/90 flex items-center justify-center">
                            <Play className="w-5 h-5 text-blue-600 ml-0.5" />
                        </div>
                    </div>
                )}
                {/* Type Badge */}
                <span className={`absolute top-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium ${cfg.color}`}>
                    {cfg.label}
                </span>
                {/* Lecture count for video courses */}
                {course.courseType === 'video' && (course.sectionCount ?? 0) > 0 && (
                    <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2 py-0.5 bg-black/60 text-white rounded text-xs">
                        <ListVideo className="w-3 h-3" />
                        {course.sectionCount} lectures
                    </span>
                )}
            </div>

            {/* Info */}
            <div className="p-3">
                <h3 className="text-sm font-medium text-surface-900 leading-snug line-clamp-2 group-hover:text-primary-700 transition-colors">
                    {course.name}
                </h3>
                {course.instructor && (
                    <p className="text-xs text-surface-400 mt-1">by {course.instructor}</p>
                )}
                <div className="flex items-center gap-2 flex-wrap mt-2">
                    {course.department && (
                        <span className="px-1.5 py-0.5 bg-surface-100 text-surface-500 rounded text-xs">{course.department}</span>
                    )}
                    {course.courseType === 'link' && (
                        <span className="flex items-center gap-1 text-xs text-green-600">
                            <ExternalLink className="w-3 h-3" />
                            {isMultiLink ? 'Multiple resources' : 'Opens in new tab'}
                        </span>
                    )}
                </div>
            </div>
        </div>
    );
}

export default function StudentCoursesPage() {
    const { courses, total, currentType } = useLoaderData<typeof loader>();
    const [search, setSearch] = useState('');

    const filtered = courses.filter(c =>
        !search || c.name.toLowerCase().includes(search.toLowerCase()) ||
        (c.instructor || '').toLowerCase().includes(search.toLowerCase()) ||
        (c.department || '').toLowerCase().includes(search.toLowerCase())
    );

    const counts = {
        '': courses.length,
        video: courses.filter(c => c.courseType === 'video').length,
        link: courses.filter(c => c.courseType === 'link').length,
    };

    return (
        <div className="space-y-6 animate-fade-in">
            {/* Filters */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                <div className="flex items-center gap-1 border border-surface-200 rounded-lg p-0.5 bg-white">
                    {([
                        { key: '', label: `All (${counts['']})` },
                        { key: 'video', label: `Videos (${counts.video})` },
                        { key: 'link', label: `Resources (${counts.link})` },
                    ] as { key: string; label: string }[]).map(tab => (
                        <a key={tab.key} href={tab.key ? `?type=${tab.key}` : '?'}
                            className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap
                                ${currentType === tab.key ? 'bg-surface-100 text-surface-900' : 'text-surface-500 hover:text-surface-700'}`}>
                            {tab.label}
                        </a>
                    ))}
                </div>

                <div className="relative">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-400" />
                    <input type="text" placeholder="Search courses..." value={search} onChange={e => setSearch(e.target.value)}
                        className="w-full sm:w-64 pl-8 pr-3 py-1.5 border border-surface-200 rounded-lg text-sm bg-white focus:ring-2 focus:ring-primary-100 focus:border-primary-400 outline-none" />
                </div>
            </div>

            {/* Grid */}
            {filtered.length === 0 ? (
                <div className="rounded-lg border border-surface-200 bg-white">
                    <EmptyState
                        icon={<BookOpen size={20} />}
                        title="No courses available"
                        description="Check back soon for new content."
                    />
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {filtered.map(course => (
                        <CourseCard key={(course as any).$id || (course as any).id} course={course} />
                    ))}
                </div>
            )}
        </div>
    );
}
