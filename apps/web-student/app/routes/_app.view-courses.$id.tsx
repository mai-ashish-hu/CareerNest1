import { ArrowLeft, BookOpen, ExternalLink, Link2, ListVideo, Play, Video } from 'lucide-react';
import { Card } from '@careernest/ui';
import type { MetaFunction, LoaderFunctionArgs } from '@remix-run/node';
import { json, redirect } from '@remix-run/node';
import { useLoaderData, Link } from '@remix-run/react';
import { requireUserSession } from '~/auth.server';
import { api } from '@careernest/lib';
import { useState } from 'react';

export const meta: MetaFunction<typeof loader> = ({ data }) => [
    { title: `${(data as any)?.course?.name || 'Course'} – CareerNest` },
];

function getYouTubeId(url: string) {
    const m = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/);
    return m ? m[1] : null;
}

export async function loader({ request, params }: LoaderFunctionArgs) {
    const { token } = await requireUserSession(request);
    const id = params.id!;

    let course: any = null;
    let sections: any[] = [];

    try {
        const res = await api.courses.getById(token, id) as any;
        course = res.data || res;
    } catch {
        throw redirect('/courses');
    }

    try {
        const res = await api.courses.listSections(token, id) as any;
        sections = res.data || [];
    } catch { /* sections optional */ }

    return json({ course, sections });
}

export default function ViewCourse() {
    const { course, sections } = useLoaderData<typeof loader>() as { course: any; sections: any[] };
    const [activeSection, setActiveSection] = useState<number>(0);

    if (!course) return null;

    const isVideo = course.courseType === 'video';
    const isMultiLink = course.courseType === 'link' && course.contentLink?.trim().startsWith('[');

    let links: { label?: string; url: string }[] = [];
    if (isMultiLink) {
        try { links = JSON.parse(course.contentLink); } catch { links = []; }
    }

    const activeItem = sections[activeSection];

    return (
        <div className="mx-auto max-w-4xl space-y-4 animate-fade-in pb-12">
            <Link to="/courses" className="inline-flex items-center gap-2 text-sm font-medium text-surface-500 hover:text-surface-700 transition-colors">
                <ArrowLeft size={16} /> Back to Courses
            </Link>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* Main content */}
                <div className="lg:col-span-2 space-y-4">
                    {/* Video player or link */}
                    {isVideo && activeItem?.contentUrl && getYouTubeId(activeItem.contentUrl) ? (
                        <div className="rounded-xl overflow-hidden aspect-video bg-black">
                            <iframe
                                src={`https://www.youtube.com/embed/${getYouTubeId(activeItem.contentUrl)}`}
                                className="w-full h-full"
                                allowFullScreen
                                title={activeItem.title}
                            />
                        </div>
                    ) : isVideo && course.contentLink && getYouTubeId(course.contentLink) ? (
                        <div className="rounded-xl overflow-hidden aspect-video bg-black">
                            <iframe
                                src={`https://www.youtube.com/embed/${getYouTubeId(course.contentLink)}`}
                                className="w-full h-full"
                                allowFullScreen
                                title={course.name}
                            />
                        </div>
                    ) : null}

                    {/* Course info */}
                    <Card className="border border-surface-200 !p-5 space-y-3">
                        <div className="flex items-start gap-3">
                            <div className={`p-2.5 rounded-lg ${isVideo ? 'bg-blue-50 text-blue-600' : 'bg-green-50 text-green-600'}`}>
                                {isVideo ? <Video size={18} /> : <Link2 size={18} />}
                            </div>
                            <div className="flex-1">
                                <h1 className="text-lg font-bold text-surface-900">{course.name}</h1>
                                {course.instructor && <p className="text-sm text-surface-500 mt-0.5">by {course.instructor}</p>}
                            </div>
                        </div>
                        {course.description && (
                            <p className="text-sm text-surface-600 leading-6">{course.description}</p>
                        )}

                        {/* Single link */}
                        {course.courseType === 'link' && !isMultiLink && course.contentLink && (
                            <a href={course.contentLink} target="_blank" rel="noreferrer"
                                className="inline-flex items-center gap-2 px-4 py-2 bg-primary-600 text-white text-sm font-medium rounded-lg hover:bg-primary-700 transition-colors">
                                Open Resource <ExternalLink size={14} />
                            </a>
                        )}
                    </Card>

                    {/* Multi-link resources */}
                    {isMultiLink && links.length > 0 && (
                        <Card className="border border-surface-200 !p-5">
                            <h2 className="text-sm font-semibold text-surface-700 mb-3">Resources</h2>
                            <div className="space-y-2">
                                {links.map((item, i) => (
                                    <a key={i} href={item.url} target="_blank" rel="noreferrer"
                                        className="flex items-center gap-3 p-3 rounded-lg border border-surface-200 hover:bg-surface-50 transition-colors group">
                                        <ExternalLink size={15} className="text-surface-400 group-hover:text-primary-600 shrink-0" />
                                        <span className="text-sm text-surface-700 truncate">{item.label || item.url}</span>
                                    </a>
                                ))}
                            </div>
                        </Card>
                    )}
                </div>

                {/* Sidebar: sections */}
                {isVideo && sections.length > 0 && (
                    <div className="lg:col-span-1">
                        <Card className="border border-surface-200 !p-0 overflow-hidden">
                            <div className="px-4 py-3 border-b border-surface-100 flex items-center gap-2">
                                <ListVideo size={15} className="text-surface-500" />
                                <span className="text-sm font-semibold text-surface-700">{sections.length} Lectures</span>
                            </div>
                            <div className="divide-y divide-surface-100 max-h-[60vh] overflow-y-auto">
                                {sections.map((section: any, i: number) => (
                                    <button key={section.$id || i} onClick={() => setActiveSection(i)}
                                        className={`w-full text-left px-4 py-3 flex items-start gap-3 hover:bg-surface-50 transition-colors ${activeSection === i ? 'bg-primary-50' : ''}`}>
                                        <div className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${activeSection === i ? 'bg-primary-600 text-white' : 'bg-surface-100 text-surface-600'}`}>
                                            {activeSection === i ? <Play size={10} /> : i + 1}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className={`text-xs font-medium truncate ${activeSection === i ? 'text-primary-700' : 'text-surface-700'}`}>
                                                {section.title || `Lecture ${i + 1}`}
                                            </p>
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </Card>
                    </div>
                )}

                {/* No sections placeholder */}
                {isVideo && sections.length === 0 && (
                    <div className="lg:col-span-1">
                        <Card className="border border-surface-200 !p-5 text-center">
                            <BookOpen size={24} className="mx-auto text-surface-300 mb-2" />
                            <p className="text-sm text-surface-400">No lectures added yet.</p>
                        </Card>
                    </div>
                )}
            </div>
        </div>
    );
}
