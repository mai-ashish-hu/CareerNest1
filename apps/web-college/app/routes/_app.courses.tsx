import { useState, useRef, useCallback } from 'react';
import {
    Plus, Link2, Video, Trash2, Eye, EyeOff,
    ExternalLink, BookOpen, Search,
    Upload, Check, ListVideo, X
} from 'lucide-react';
import { Modal, EmptyState } from '@careernest/ui';
import type { MetaFunction, LoaderFunctionArgs, ActionFunctionArgs } from '@remix-run/node';
import { json, redirect } from '@remix-run/node';
import { useLoaderData, useFetcher, Link as RemixLink } from '@remix-run/react';
import { requireUserSession } from '~/auth.server';
import { api } from '@careernest/lib';
import type { Course } from '@careernest/shared';

export const meta: MetaFunction = () => [{ title: 'Courses – College – CareerNest' }];

/** Extract YouTube video ID from various URL formats */
function extractYouTubeId(url: string): string | null {
    const patterns = [
        /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/v\/)([a-zA-Z0-9_-]{11})/,
        /youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/,
    ];
    for (const pattern of patterns) {
        const match = url.match(pattern);
        if (match) return match[1];
    }
    return null;
}

/** Get YouTube thumbnail URL from a video URL */
function getYouTubeThumbnail(url: string): string | null {
    const id = extractYouTubeId(url);
    return id ? `https://img.youtube.com/vi/${id}/hqdefault.jpg` : null;
}

/** Try to get a thumbnail from a content link (single URL or first YouTube link in JSON array) */
function getThumbnailFromContent(contentLink: string): string | null {
    if (!contentLink) return null;
    // Single URL
    const directThumb = getYouTubeThumbnail(contentLink);
    if (directThumb) return directThumb;
    // JSON array of links
    try {
        const parsed = JSON.parse(contentLink);
        if (Array.isArray(parsed)) {
            for (const item of parsed) {
                const thumb = getYouTubeThumbnail(item.url || '');
                if (thumb) return thumb;
            }
        }
    } catch { /* not JSON */ }
    return null;
}

const COURSE_TYPE_CONFIG = {
    video:      { Icon: Video,  label: 'Video',      color: 'bg-blue-50 text-blue-700 border-blue-200'   },
    link:       { Icon: Link2,  label: 'Link',        color: 'bg-green-50 text-green-700 border-green-200' },
} as const;

export async function loader({ request }: LoaderFunctionArgs) {
    const { token, user } = await requireUserSession(request);
    if ((user.role !== 'tpo' && user.role !== 'tpo_assistant') || !user.tenantId) throw redirect('/login');

    const url = new URL(request.url);
    const type = url.searchParams.get('type') || '';

    const coursesRes = await api.courses.list(
        token, `limit=200${type ? `&courseType=${type}` : ''}`
    ).catch(() => ({ data: [], total: 0 })) as any;

    let courses: Course[] = coursesRes.data || [];

    // TPO_ASSISTANT sees only courses assigned to their department
    if (user.role === 'tpo_assistant' && user.department) {
        courses = courses.filter((c: Course) => !c.department || c.department === user.department);
    }

    // Livestream is no longer shown in the Courses section.
    courses = courses.filter((c: Course) => c.courseType !== 'livestream');

    return json({ courses, total: courses.length, currentType: type, userDepartment: user.department ?? null, isTpoAssistant: user.role === 'tpo_assistant' });
}

export async function action({ request }: ActionFunctionArgs) {
    const { token, user } = await requireUserSession(request);
    if ((user.role !== 'tpo' && user.role !== 'tpo_assistant') || !user.tenantId) {
        return json({ error: 'Unauthorized' }, { status: 403 });
    }
    const form = await request.formData();
    const intent = form.get('intent') as string;

    if (intent === 'create') {
        const courseType = form.get('courseType') as string;
        if (courseType !== 'video' && courseType !== 'link') {
            return json({ error: 'Unsupported course type' }, { status: 400 });
        }
        const payload: Record<string, unknown> = {
            name: form.get('name') as string,
            department: (form.get('department') as string) || '',
            instructor: (form.get('instructor') as string) || '',
            courseType,
            isPublished: true,
        };
        if (courseType === 'link') {
            const linkCount = parseInt(form.get('linkCount') as string || '1', 10);
            if (linkCount <= 1) {
                payload.contentLink = form.get('link_0_url') as string || form.get('contentLink') as string || '';
            } else {
                const links: { title: string; url: string }[] = [];
                for (let i = 0; i < linkCount; i++) {
                    const url = (form.get(`link_${i}_url`) as string || '').trim();
                    const title = (form.get(`link_${i}_title`) as string || '').trim();
                    if (url) links.push({ title: title || url, url });
                }
                payload.contentLink = JSON.stringify(links);
            }
        }
        const thumbnailUrl = form.get('thumbnailUrl') as string;
        if (thumbnailUrl) {
            payload.thumbnailUrl = thumbnailUrl;
        } else if (courseType === 'link' && payload.contentLink) {
            const autoThumb = getThumbnailFromContent(payload.contentLink as string);
            if (autoThumb) payload.thumbnailUrl = autoThumb;
        }
        try {
            const courseRes = await api.courses.create(token, payload) as any;
            const courseId = courseRes.data?.$id || courseRes.$id;
            // Return courseId + token so the client can upload videos directly to the API
            return json({ success: true, courseId, token });
        } catch (err: any) {
            return json({ error: err?.message || 'Failed to create course' }, { status: 500 });
        }
    }
    if (intent === 'toggle_publish') {
        const id = form.get('id') as string;
        const isPublished = form.get('isPublished') === 'true';
        try {
            await api.courses.update(token, id, { isPublished: !isPublished });
            return json({ success: true });
        } catch (err: any) {
            return json({ error: err?.message }, { status: 500 });
        }
    }
    if (intent === 'delete') {
        const id = form.get('id') as string;
        try {
            await api.courses.delete(token, id);
            return json({ success: true });
        } catch (err: any) {
            return json({ error: err?.message }, { status: 500 });
        }
    }
    // Stream management intents
    if (intent === 'create_stream') {
        const courseId = form.get('courseId') as string;
        const title = form.get('streamTitle') as string;
        const scheduledAt = form.get('scheduledAt') as string;
        try {
            await api.streams.create(token, {
                courseId,
                title,
                scheduledAt: new Date(scheduledAt + '+05:30').toISOString(),
                enableChat: true,
            });
            return json({ success: true });
        } catch (err: any) {
            return json({ error: err?.message || 'Failed to schedule stream' }, { status: 500 });
        }
    }
    if (intent === 'start_stream') {
        const streamId = form.get('streamId') as string;
        try {
            const result = await api.streams.start(token, streamId);
            return json({ success: true, streamData: result });
        } catch (err: any) {
            return json({ error: err?.message }, { status: 500 });
        }
    }
    if (intent === 'end_stream') {
        const streamId = form.get('streamId') as string;
        try {
            await api.streams.end(token, streamId);
            return json({ success: true });
        } catch (err: any) {
            return json({ error: err?.message }, { status: 500 });
        }
    }
    if (intent === 'delete_stream') {
        const streamId = form.get('streamId') as string;
        try {
            await api.streams.delete(token, streamId);
            return json({ success: true });
        } catch (err: any) {
            return json({ error: err?.message }, { status: 500 });
        }
    }
    return json({ error: 'Unknown intent' }, { status: 400 });
}

// ─── Video Block for multi-video upload ──────────────────────────────────────

interface VideoBlock {
    id: string;
    title: string;
    description: string;
    file: { name: string; type: string; base64: string } | null;
    error: string;
    isConverting: boolean;
}

function VideoBlockInput({
    block,
    index,
    onUpdate,
    onRemove,
    canRemove,
}: {
    block: VideoBlock;
    index: number;
    onUpdate: (id: string, updates: Partial<VideoBlock>) => void;
    onRemove: (id: string) => void;
    canRemove: boolean;
}) {
    const fileRef = useRef<HTMLInputElement>(null);

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (!file.type.match(/^video\/(mp4|webm)$/)) {
            onUpdate(block.id, { error: 'Only MP4 or WebM files are allowed.' });
            return;
        }
        if (file.size > 500 * 1024 * 1024) {
            onUpdate(block.id, { error: 'File too large. Max 500MB.' });
            return;
        }
        onUpdate(block.id, { error: '', isConverting: true });
        const reader = new FileReader();
        reader.onload = () => {
            const base64 = (reader.result as string).split(',')[1];
            onUpdate(block.id, {
                file: { name: file.name, type: file.type, base64 },
                isConverting: false,
            });
        };
        reader.onerror = () => onUpdate(block.id, { error: 'Failed to read file', isConverting: false });
        reader.readAsDataURL(file);
    };

    return (
        <div className="border border-gray-200 rounded-xl p-4 bg-gray-50 space-y-3">
            <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-gray-700">Lecture {index + 1}</span>
                {canRemove && (
                    <button type="button" onClick={() => onRemove(block.id)}
                        className="p-1 text-gray-400 hover:text-red-500 transition-colors">
                        <X className="w-4 h-4" />
                    </button>
                )}
            </div>

            {/* Video Upload */}
            <div onClick={() => fileRef.current?.click()}
                className={`border-2 border-dashed rounded-lg p-4 text-center cursor-pointer transition-colors
                    ${block.file ? 'border-green-400 bg-green-50' : 'border-gray-300 hover:border-blue-400 hover:bg-blue-50'}`}>
                {block.isConverting ? (
                    <div className="flex flex-col items-center gap-1">
                        <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                        <p className="text-xs text-gray-500">Processing...</p>
                    </div>
                ) : block.file ? (
                    <div className="flex items-center gap-2">
                        <Check className="w-5 h-5 text-green-500 flex-shrink-0" />
                        <p className="text-sm text-green-700 font-medium truncate">{block.file.name}</p>
                        <button type="button" onClick={e => { e.stopPropagation(); onUpdate(block.id, { file: null }); }}
                            className="text-xs text-gray-400 hover:text-red-500 ml-auto flex-shrink-0">Remove</button>
                    </div>
                ) : (
                    <div className="flex flex-col items-center gap-1">
                        <Upload className="w-5 h-5 text-gray-400" />
                        <p className="text-xs text-gray-500">Click to upload video (MP4, WebM · Max 500MB)</p>
                    </div>
                )}
            </div>
            <input ref={fileRef} type="file" accept="video/mp4,video/webm" className="hidden" onChange={handleFileSelect} />
            {block.error && <p className="text-xs text-red-600">{block.error}</p>}

            {/* Title + Description */}
            <input type="text" placeholder="Lecture title" value={block.title}
                onChange={e => onUpdate(block.id, { title: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent" />
            <textarea placeholder="Lecture description (optional)" value={block.description}
                onChange={e => onUpdate(block.id, { description: e.target.value })} rows={2}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none" />
        </div>
    );
}

// ─── Create Course Modal ─────────────────────────────────────────────────────

function CreateCourseModal({ onClose }: { onClose: () => void }) {
    const fetcher = useFetcher();
    const [courseType, setCourseType] = useState<'video' | 'link'>('link');

    // Multi-link blocks
    const [linkBlocks, setLinkBlocks] = useState<{ id: string; title: string; url: string }[]>([
        { id: '1', title: '', url: '' },
    ]);

    // Multi-video blocks
    const [videoBlocks, setVideoBlocks] = useState<VideoBlock[]>([
        { id: '1', title: '', description: '', file: null, error: '', isConverting: false },
    ]);

    // Upload progress state
    const [uploading, setUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [uploadStatus, setUploadStatus] = useState('');
    const [uploadError, setUploadError] = useState('');

    const updateBlock = useCallback((id: string, updates: Partial<VideoBlock>) => {
        setVideoBlocks(prev => prev.map(b => b.id === id ? { ...b, ...updates } : b));
    }, []);

    const removeBlock = useCallback((id: string) => {
        setVideoBlocks(prev => prev.filter(b => b.id !== id));
    }, []);

    const addBlock = () => {
        setVideoBlocks(prev => [
            ...prev,
            { id: String(Date.now()), title: '', description: '', file: null, error: '', isConverting: false },
        ]);
    };

    const hasAllVideos = courseType !== 'video' || videoBlocks.every(b => b.file);
    const isConverting = videoBlocks.some(b => b.isConverting);

    // Upload a single video section via XHR with progress tracking
    const uploadOneSection = (
        apiToken: string, courseId: string, block: VideoBlock, order: number
    ): Promise<void> => {
        return new Promise((resolve, reject) => {
            if (!block.file) { resolve(); return; }
            const body = JSON.stringify({
                title: block.title || `Lecture ${order + 1}`,
                description: block.description || '',
                order,
                videoBase64: block.file.base64,
                videoFileName: block.file.name,
                videoFileType: block.file.type,
            });

            const xhr = new XMLHttpRequest();
            xhr.upload.addEventListener('progress', (event) => {
                if (event.lengthComputable) {
                    const videoPct = Math.round((event.loaded / event.total) * 100);
                    setCurrentVideoPct(videoPct);
                }
            });
            xhr.addEventListener('load', () => {
                if (xhr.status >= 200 && xhr.status < 400) resolve();
                else reject(new Error(`Section upload failed (${xhr.status})`));
            });
            xhr.addEventListener('error', () => reject(new Error('Network error')));
            xhr.open('POST', `/api/v1/courses/${courseId}/sections`);
            xhr.setRequestHeader('Content-Type', 'application/json');
            xhr.setRequestHeader('Authorization', `Bearer ${apiToken}`);
            xhr.send(body);
        });
    };

    // Current video upload progress (within a single video)
    const [currentVideoPct, setCurrentVideoPct] = useState(0);
    const [currentVideoIndex, setCurrentVideoIndex] = useState(0);
    const [totalVideos, setTotalVideos] = useState(0);

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();

        if (courseType === 'video') {
            // Step 1: Create course (no video data) via Remix action
            setUploading(true);
            setUploadProgress(0);
            setUploadStatus('Creating course...');
            setUploadError('');
            setCurrentVideoIndex(0);
            setCurrentVideoPct(0);
            setTotalVideos(videoBlocks.length);

            const formData = new FormData(e.currentTarget);
            formData.set('intent', 'create');
            formData.set('courseType', courseType);

            try {
                const createRes = await fetch(
                    window.location.pathname + '?_data=routes%2F_app.courses',
                    { method: 'POST', body: formData }
                );
                const createData = await createRes.json();
                if (!createData?.success || !createData?.courseId) {
                    setUploadError(createData?.error || 'Failed to create course');
                    setUploading(false);
                    return;
                }

                const { courseId, token: apiToken } = createData;

                // Step 2: Upload each video one-by-one
                for (let i = 0; i < videoBlocks.length; i++) {
                    const block = videoBlocks[i];
                    if (!block.file) continue;

                    setCurrentVideoIndex(i);
                    setCurrentVideoPct(0);
                    const fileSizeMB = (block.file.base64.length * 0.75 / (1024 * 1024)).toFixed(0);
                    setUploadStatus(`Uploading video ${i + 1}/${videoBlocks.length} — ${block.title || block.file.name} (${fileSizeMB} MB)`);
                    // Overall progress: each video is an equal slice
                    setUploadProgress(Math.round((i / videoBlocks.length) * 100));

                    try {
                        await uploadOneSection(apiToken, courseId, block, i);
                    } catch (err: any) {
                        // Continue uploading others even if one fails
                        console.error(`Section ${i + 1} upload failed:`, err);
                    }
                }

                setUploadProgress(100);
                setUploadStatus('All videos uploaded!');
                setTimeout(onClose, 800);
            } catch (err: any) {
                setUploadError(err?.message || 'Upload failed');
                setUploading(false);
            }
            return;
        }

        // Non-video courses — use normal fetcher
        const formData = new FormData(e.currentTarget);
        formData.set('intent', 'create');
        formData.set('courseType', courseType);

        if (courseType === 'link') {
            formData.set('linkCount', String(linkBlocks.length));
            linkBlocks.forEach((block, i) => {
                formData.set(`link_${i}_title`, block.title);
                formData.set(`link_${i}_url`, block.url);
            });
        }

        fetcher.submit(formData, { method: 'post' });
    };

    const successData = fetcher.data as any;
    if (successData?.success && !uploading) { setTimeout(onClose, 100); }

    return (
        <Modal isOpen={true} onClose={uploading ? () => {} : onClose} title="Add New Course" size="lg">
            {/* Upload Progress Overlay */}
            {uploading && (
                <div className="absolute inset-0 z-50 bg-white/95 flex flex-col items-center justify-center rounded-xl p-8">
                    <div className="w-full max-w-sm space-y-5">
                        <div className="flex flex-col items-center gap-3">
                            <div className="w-14 h-14 rounded-full bg-blue-50 flex items-center justify-center">
                                {uploadProgress < 100 ? (
                                    <Upload className="w-7 h-7 text-blue-600 animate-pulse" />
                                ) : (
                                    <Check className="w-7 h-7 text-green-600" />
                                )}
                            </div>
                            <h3 className="text-lg font-semibold text-gray-900">
                                {uploadProgress < 100 ? 'Uploading Course' : 'All Videos Uploaded!'}
                            </h3>
                        </div>

                        {/* Overall progress */}
                        <div className="space-y-2">
                            <div className="flex justify-between text-sm">
                                <span className="text-gray-600">Overall</span>
                                <span className="font-semibold text-blue-700">{uploadProgress}%</span>
                            </div>
                            <div className="w-full h-3 bg-gray-200 rounded-full overflow-hidden">
                                <div
                                    className={`h-full rounded-full transition-all duration-300 ${uploadProgress < 100 ? 'bg-blue-600' : 'bg-green-500'}`}
                                    style={{ width: `${uploadProgress}%` }}
                                />
                            </div>
                        </div>

                        {/* Current video progress */}
                        {totalVideos > 0 && uploadProgress < 100 && (
                            <div className="space-y-2">
                                <div className="flex justify-between text-xs text-gray-500">
                                    <span>Video {currentVideoIndex + 1} of {totalVideos}</span>
                                    <span>{currentVideoPct}%</span>
                                </div>
                                <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                                    <div className="h-full rounded-full bg-indigo-400 transition-all duration-200"
                                        style={{ width: `${currentVideoPct}%` }} />
                                </div>
                            </div>
                        )}

                        <p className="text-sm text-gray-600 text-center">{uploadStatus}</p>

                        {uploadError && (
                            <div className="text-sm text-red-600 bg-red-50 px-4 py-2 rounded-lg text-center">
                                {uploadError}
                                <button onClick={() => { setUploading(false); setUploadError(''); }}
                                    className="block mx-auto mt-2 text-xs font-medium text-red-700 underline">Try Again</button>
                            </div>
                        )}
                        {uploadProgress < 100 && !uploadError && (
                            <p className="text-xs text-gray-400 text-center">Please don't close this window while uploading</p>
                        )}
                    </div>
                </div>
            )}
            <form onSubmit={handleSubmit} className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
                {/* Type Selector */}
                <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">Course Type *</label>
                    <div className="grid grid-cols-2 gap-2">
                        {(Object.entries(COURSE_TYPE_CONFIG) as [keyof typeof COURSE_TYPE_CONFIG, any][]).map(([type, cfg]) => (
                            <button key={type} type="button" onClick={() => setCourseType(type)}
                                className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border-2 transition-all text-sm font-medium
                                    ${courseType === type ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-gray-200 text-gray-600 hover:border-gray-300'}`}>
                                <cfg.Icon className="w-5 h-5" />
                                {cfg.label}
                            </button>
                        ))}
                    </div>
                </div>

                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Course Name *</label>
                    <input type="text" name="name" required placeholder="e.g., Introduction to Python"
                        className="w-full px-3 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Department</label>
                        <input type="text" name="department" placeholder="e.g., CSE, ALL"
                            className="w-full px-3 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent" />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Instructor</label>
                        <input type="text" name="instructor" placeholder="Instructor name"
                            className="w-full px-3 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent" />
                    </div>
                </div>

                {courseType === 'link' && (
                    <div className="space-y-3">
                        <div className="flex items-center justify-between">
                            <label className="block text-sm font-semibold text-gray-700">
                                <Link2 className="w-4 h-4 inline mr-1" />
                                Content URLs *
                            </label>
                            <span className="text-xs text-gray-400">{linkBlocks.length} link{linkBlocks.length !== 1 ? 's' : ''}</span>
                        </div>

                        {linkBlocks.map((block, i) => (
                            <div key={block.id} className="border border-gray-200 rounded-xl p-3 bg-gray-50 space-y-2">
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-semibold text-gray-500">Link {i + 1}</span>
                                    {linkBlocks.length > 1 && (
                                        <button type="button" onClick={() => setLinkBlocks(prev => prev.filter(b => b.id !== block.id))}
                                            className="p-1 text-gray-400 hover:text-red-500 transition-colors">
                                            <X className="w-3.5 h-3.5" />
                                        </button>
                                    )}
                                </div>
                                <input type="url" required placeholder="https://youtube.com/watch?v=..."
                                    value={block.url}
                                    onChange={e => setLinkBlocks(prev => prev.map(b => b.id === block.id ? { ...b, url: e.target.value } : b))}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent" />
                                <input type="text" placeholder="Title (optional, e.g. Lecture Notes PDF)"
                                    value={block.title}
                                    onChange={e => setLinkBlocks(prev => prev.map(b => b.id === block.id ? { ...b, title: e.target.value } : b))}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent" />
                            </div>
                        ))}

                        <button type="button" onClick={() => setLinkBlocks(prev => [...prev, { id: String(Date.now()), title: '', url: '' }])}
                            className="w-full py-2 border-2 border-dashed border-gray-300 rounded-xl text-sm font-medium text-gray-500 hover:border-blue-400 hover:text-blue-600 transition-colors">
                            <Plus className="w-4 h-4 inline mr-1" /> Add Link
                        </button>
                        <p className="text-xs text-gray-400">YouTube, Google Drive, Notion, PDF, or any URL</p>
                    </div>
                )}

                {courseType === 'video' && (
                    <div className="space-y-3">
                        <div className="flex items-center justify-between">
                            <label className="block text-sm font-semibold text-gray-700">
                                <ListVideo className="w-4 h-4 inline mr-1" />
                                Upload Videos *
                            </label>
                            <span className="text-xs text-gray-400">{videoBlocks.length} lecture{videoBlocks.length !== 1 ? 's' : ''}</span>
                        </div>

                        {videoBlocks.map((block, i) => (
                            <VideoBlockInput
                                key={block.id}
                                block={block}
                                index={i}
                                onUpdate={updateBlock}
                                onRemove={removeBlock}
                                canRemove={videoBlocks.length > 1}
                            />
                        ))}

                        <button type="button" onClick={addBlock}
                            className="w-full py-2 border-2 border-dashed border-gray-300 rounded-xl text-sm font-medium text-gray-500 hover:border-blue-400 hover:text-blue-600 transition-colors">
                            <Plus className="w-4 h-4 inline mr-1" /> Add Video
                        </button>
                    </div>
                )}

                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Thumbnail URL (optional)</label>
                    <input type="url" name="thumbnailUrl" placeholder="https://example.com/thumbnail.jpg"
                        className="w-full px-3 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent" />
                </div>

                {(successData as any)?.error && (
                    <p className="text-xs text-red-600 bg-red-50 px-3 py-2 rounded-lg">{(successData as any).error}</p>
                )}

                <div className="flex gap-3 pt-1">
                    <button type="button" onClick={onClose}
                        className="flex-1 px-4 py-2.5 border border-gray-300 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-50">
                        Cancel
                    </button>
                    <button type="submit"
                        disabled={fetcher.state !== 'idle' || !hasAllVideos || isConverting || uploading}
                        className="flex-1 px-4 py-2.5 bg-blue-600 rounded-xl text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
                        {fetcher.state !== 'idle' || uploading ? 'Creating...' : 'Create Course'}
                    </button>
                </div>
            </form>
        </Modal>
    );
}

// ─── Course Card ─────────────────────────────────────────────────────────────

function CourseCard({ course, onDelete }: { course: Course & { sectionCount?: number }; onDelete: (c: Course) => void }) {
    const fetcher = useFetcher();
    const cfg = course.courseType === 'video' ? COURSE_TYPE_CONFIG.video : COURSE_TYPE_CONFIG.link;
    const { Icon } = cfg;
    const thumbnail = course.thumbnailUrl || getThumbnailFromContent(course.contentLink || '');
    return (
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden hover:shadow-sm transition-all">
            <div className="relative h-32 bg-surface-100 flex items-center justify-center overflow-hidden">
                {thumbnail ? (
                    <img src={thumbnail} alt={course.name} className="w-full h-full object-cover opacity-70" />
                ) : (
                    <Icon className="w-10 h-10 text-slate-400" />
                )}
                <div className={`absolute top-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${cfg.color}`}>
                    {cfg.label}
                </div>
                <div className={`absolute top-2 right-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${course.isPublished ? 'bg-green-50 text-green-700 border-green-200' : 'bg-gray-100 text-gray-500 border-gray-200'}`}>
                    {course.isPublished ? '✓ Published' : '● Draft'}
                </div>
            </div>
            <div className="p-4">
                <h3 className="font-semibold text-gray-900 text-sm leading-tight mb-1 truncate">{course.name}</h3>
                {course.instructor && <p className="text-xs text-gray-500 mb-1">by {course.instructor}</p>}
                <div className="flex items-center gap-2 flex-wrap mb-2">
                    {course.department && (
                        <span className="inline-block px-2 py-0.5 bg-gray-100 text-gray-600 rounded text-xs">{course.department}</span>
                    )}
                    {course.courseType === 'video' && (course as any).sectionCount > 0 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-50 text-blue-600 rounded text-xs">
                            <ListVideo className="w-3 h-3" />
                            {(course as any).sectionCount} lectures
                        </span>
                    )}
                </div>
                <div className="flex items-center gap-1 mt-3 pt-3 border-t border-gray-100">
                    <RemixLink
                        to={`/view-courses/${course.$id}`}
                        className="p-2 rounded-lg text-gray-400 hover:bg-blue-50 hover:text-blue-600 transition-colors"
                        title="View course"
                    >
                        <Eye className="w-4 h-4" />
                    </RemixLink>
                    <fetcher.Form method="post" className="inline">
                        <input type="hidden" name="intent" value="toggle_publish" />
                        <input type="hidden" name="id" value={course.$id} />
                        <input type="hidden" name="isPublished" value={String(course.isPublished)} />
                        <button type="submit" title={course.isPublished ? 'Unpublish' : 'Publish'}
                            className="p-2 rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-700 transition-colors">
                            {course.isPublished ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                    </fetcher.Form>
                    {(course.courseType === 'link' && course.contentLink) && (
                        <a href={course.contentLink} target="_blank" rel="noreferrer"
                            className="p-2 rounded-lg text-gray-400 hover:bg-blue-50 hover:text-blue-600 transition-colors" title="Open link">
                            <ExternalLink className="w-4 h-4" />
                        </a>
                    )}
                    <button onClick={() => onDelete(course)}
                        className="ml-auto p-2 rounded-lg text-gray-400 hover:bg-red-50 hover:text-red-600 transition-colors" title="Delete">
                        <Trash2 className="w-4 h-4" />
                    </button>
                </div>
            </div>
        </div>
    );
}

// ─── Main Page ───────────────────────────────────────────────────────────────

export default function CoursesPage() {
    const { courses, total, currentType } = useLoaderData<typeof loader>();
    const fetcher = useFetcher();
    const [showCreate, setShowCreate] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState<Course | null>(null);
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
        <div className="min-h-screen bg-gray-50">
            <div className="bg-white border-b border-gray-200 px-6 py-5">
                <div className="max-w-7xl mx-auto flex items-center justify-between">
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900">Courses</h1>
                        <p className="text-sm text-gray-500 mt-0.5">{total} total · Videos and resource links for students</p>
                    </div>
                    <button onClick={() => setShowCreate(true)}
                        className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-semibold hover:bg-blue-700 transition-colors shadow-sm">
                        <Plus className="w-4 h-4" /> Add Course
                    </button>
                </div>
            </div>

            <div className="max-w-7xl mx-auto px-6 py-6">
                {/* Type Tabs */}
                <div className="flex items-center gap-1 bg-gray-100 rounded-xl p-1 mb-5 w-fit">
                    {([
                        { key: '', label: `All (${counts['']})` },
                        { key: 'video', label: `📹 Videos (${counts.video})` },
                        { key: 'link', label: `🔗 Links (${counts.link})` },
                    ] as { key: string; label: string }[]).map(tab => (
                        <a key={tab.key} href={tab.key ? `?type=${tab.key}` : '?'}
                            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all whitespace-nowrap
                                ${currentType === tab.key ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'}`}>
                            {tab.label}
                        </a>
                    ))}
                </div>

                {/* Search */}
                <div className="relative mb-5">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input type="text" placeholder="Search by name, instructor, department..." value={search} onChange={e => setSearch(e.target.value)}
                        className="w-full max-w-md pl-9 pr-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white" />
                </div>

                {filtered.length === 0 ? (
                    <EmptyState
                        icon={<BookOpen className="w-8 h-8" />}
                        title="No courses yet"
                        description="Add video tutorials or resource links for your students"
                        action={<button onClick={() => setShowCreate(true)} className="px-4 py-2 bg-blue-600 text-white rounded-xl text-sm font-medium hover:bg-blue-700">Add First Course</button>}
                    />
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                        {filtered.map(course => (
                            <CourseCard key={course.$id} course={course} onDelete={setDeleteTarget} />
                        ))}
                    </div>
                )}
            </div>

            {showCreate && <CreateCourseModal onClose={() => setShowCreate(false)} />}

            {deleteTarget && (
                <Modal isOpen={true} onClose={() => setDeleteTarget(null)} title="Delete Course">
                    <p className="text-gray-600 text-sm mb-4">
                        Are you sure you want to delete <strong>"{deleteTarget.name}"</strong>?
                        {deleteTarget.courseType === 'video' && ' All uploaded videos will also be deleted.'}
                        {' '}This cannot be undone.
                    </p>
                    <div className="flex gap-3">
                        <button onClick={() => setDeleteTarget(null)} className="flex-1 px-4 py-2 border border-gray-300 rounded-xl text-sm text-gray-700 hover:bg-gray-50">Cancel</button>
                        <button onClick={() => {
                            const f = new FormData();
                            f.set('intent', 'delete');
                            f.set('id', deleteTarget.$id);
                            fetcher.submit(f, { method: 'post' });
                            setDeleteTarget(null);
                        }} className="flex-1 px-4 py-2 bg-red-600 text-white text-sm rounded-xl hover:bg-red-700">Delete</button>
                    </div>
                </Modal>
            )}
        </div>
    );
}
