import { ArrowLeft, BookOpen, ExternalLink, Link2, ListVideo, Play, Video } from 'lucide-react';
import { Card } from '@careernest/ui';
import type { MetaFunction, LoaderFunctionArgs } from '@remix-run/node';
import { json } from '@remix-run/node';
import { useLoaderData, Link } from '@remix-run/react';
import { requireUserSession } from '~/auth.server';
import { api } from '@careernest/lib';
import { useEffect, useMemo, useRef, useState } from 'react';

export const meta: MetaFunction<typeof loader> = ({ data }) => [
    { title: `${(data as any)?.course?.name || 'Course'} – CareerNest` },
];

function getYouTubeId(url: string) {
    const m = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/);
    return m ? m[1] : null;
}

async function retry<T>(task: () => Promise<T>, attempts = 3, waitMs = 250): Promise<T> {
    let lastError: unknown;
    for (let i = 0; i < attempts; i++) {
        try {
            return await task();
        } catch (error) {
            lastError = error;
            if (i < attempts - 1) {
                await new Promise((resolve) => setTimeout(resolve, waitMs));
            }
        }
    }
    throw lastError;
}

export async function loader({ request, params }: LoaderFunctionArgs) {
    const { token } = await requireUserSession(request);
    const id = params.id!;

    let course: any = null;
    let sections: any[] = [];
    let error: string | null = null;

    try {
        const res = await retry<any>(() => api.courses.getById(token, id));
        course = res.data || res;
    } catch {
        error = 'Unable to load this course right now. Please retry in a moment.';
        return json({ course: null, sections: [], error }, { status: 502 });
    }

    try {
        const res = await retry<any>(() => api.courses.listSections(token, id));
        const raw = res.data;
        sections = Array.isArray(raw) ? raw : raw?.sections || [];
    } catch { /* sections optional */ }

    // Also pick up sections from getById response if listSections returned nothing
    if (sections.length === 0 && Array.isArray(course?.sections)) {
        sections = course.sections;
    }

    // Safety: only render sections that actually belong to this course.
    sections = sections.filter((section: any) => {
        const sectionCourseId = section?.courseId;
        return !sectionCourseId || sectionCourseId === id;
    });

    return json({ course, sections, error });
}

function withQualityParam(url: string, quality: string) {
    try {
        const parsed = new URL(url, typeof window !== 'undefined' ? window.location.origin : 'http://localhost');
        if (!quality || quality === 'auto') {
            parsed.searchParams.delete('quality');
        } else {
            parsed.searchParams.set('quality', quality);
        }
        return parsed.toString();
    } catch {
        return url;
    }
}

function FastCourseVideoPlayer({ src, title }: { src: string; title: string }) {
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const [quality, setQuality] = useState('auto');
    const [speed, setSpeed] = useState('1');

    const effectiveSrc = useMemo(() => withQualityParam(src, quality), [src, quality]);

    function seekBy(delta: number) {
        const video = videoRef.current;
        if (!video) return;
        const current = Number.isFinite(video.currentTime) ? video.currentTime : 0;
        const max = Number.isFinite(video.duration) ? video.duration : Number.MAX_SAFE_INTEGER;
        const next = Math.max(0, Math.min(current + delta, max));
        video.currentTime = next;
    }

    function onSpeedChange(value: string) {
        const video = videoRef.current;
        setSpeed(value);
        if (video) video.playbackRate = Number(value);
    }

    function onQualityChange(value: string) {
        const video = videoRef.current;
        const previousTime = video?.currentTime || 0;
        const wasPlaying = !!video && !video.paused;
        const previousSpeed = video?.playbackRate || Number(speed);

        setQuality(value);

        setTimeout(() => {
            const nextVideo = videoRef.current;
            if (!nextVideo) return;
            const restore = () => {
                nextVideo.currentTime = previousTime;
                nextVideo.playbackRate = previousSpeed;
                if (wasPlaying) void nextVideo.play();
                nextVideo.removeEventListener('loadedmetadata', restore);
            };
            nextVideo.addEventListener('loadedmetadata', restore);
        }, 0);
    }

    return (
        <div className="rounded-xl overflow-hidden bg-black border border-surface-200">
            <div className="aspect-video bg-black">
                <video
                    ref={videoRef}
                    key={effectiveSrc}
                    src={effectiveSrc}
                    className="w-full h-full"
                    title={title}
                    controls
                    playsInline
                    preload="metadata"
                />
            </div>

            <div className="flex flex-wrap items-center gap-2 bg-white px-3 py-2">
                <button onClick={() => seekBy(-10)} className="px-2 py-1 rounded border border-surface-200 bg-surface-50 text-xs font-medium text-surface-700 hover:bg-surface-100">-10s</button>
                <button onClick={() => seekBy(10)} className="px-2 py-1 rounded border border-surface-200 bg-surface-50 text-xs font-medium text-surface-700 hover:bg-surface-100">+10s</button>
                <div className="ml-auto flex items-center gap-2">
                    <label className="text-xs text-surface-500">Quality</label>
                    <select
                        value={quality}
                        onChange={(e) => onQualityChange(e.target.value)}
                        className="text-xs rounded border border-surface-200 bg-white px-2 py-1 text-surface-700"
                    >
                        <option value="auto">Auto</option>
                        <option value="1080">1080p</option>
                        <option value="720">720p</option>
                        <option value="480">480p</option>
                        <option value="360">360p</option>
                    </select>

                    <label className="text-xs text-surface-500">Speed</label>
                    <select
                        value={speed}
                        onChange={(e) => onSpeedChange(e.target.value)}
                        className="text-xs rounded border border-surface-200 bg-white px-2 py-1 text-surface-700"
                    >
                        <option value="0.75">0.75x</option>
                        <option value="1">1x</option>
                        <option value="1.25">1.25x</option>
                        <option value="1.5">1.5x</option>
                        <option value="2">2x</option>
                    </select>
                </div>
            </div>
        </div>
    );
}

export default function ViewCourse() {
    const { course, sections, error } = useLoaderData<typeof loader>() as { course: any; sections: any[]; error?: string | null };
    const [activeSection, setActiveSection] = useState<number>(0);

    if (!course) {
        return (
            <div className="mx-auto max-w-4xl space-y-4 animate-fade-in pb-12">
                <Link to="/courses" className="inline-flex items-center gap-2 text-sm font-medium text-surface-500 hover:text-surface-700 transition-colors">
                    <ArrowLeft size={16} /> Back to Courses
                </Link>
                <Card className="border border-rose-200 bg-rose-50 !p-5">
                    <p className="text-sm font-medium text-rose-700">{error || 'Unable to load this course.'}</p>
                    <p className="mt-1 text-xs text-rose-600">The course service timed out. Please try again.</p>
                </Card>
            </div>
        );
    }

    const isVideo = course.courseType === 'video';
    const isMultiLink = course.courseType === 'link' && course.contentLink?.trim().startsWith('[');

    let links: { label?: string; url: string }[] = [];
    if (isMultiLink) {
        try { links = JSON.parse(course.contentLink); } catch { links = []; }
    }

    const activeItem = sections[activeSection];
    const selectedVideoUrl =
        activeItem?.videoUrl ||
        activeItem?.contentUrl ||
        course.videoUrl ||
        course.contentLink ||
        '';
    const selectedYouTubeId = selectedVideoUrl ? getYouTubeId(selectedVideoUrl) : null;

    return (
        <div className="mx-auto max-w-4xl space-y-4 animate-fade-in pb-12">
            <Link to="/courses" className="inline-flex items-center gap-2 text-sm font-medium text-surface-500 hover:text-surface-700 transition-colors">
                <ArrowLeft size={16} /> Back to Courses
            </Link>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* Main content */}
                <div className="lg:col-span-2 space-y-4">
                    {/* Video player or link */}
                    {isVideo && selectedVideoUrl ? (
                        selectedYouTubeId ? (
                            <div className="rounded-xl overflow-hidden aspect-video bg-black">
                                <iframe
                                    src={`https://www.youtube.com/embed/${selectedYouTubeId}`}
                                    className="w-full h-full"
                                    allowFullScreen
                                    title={activeItem?.title || course.name}
                                />
                            </div>
                        ) : (
                            <FastCourseVideoPlayer src={selectedVideoUrl} title={activeItem?.title || course.name} />
                        )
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
