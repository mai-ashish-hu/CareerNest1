import { useEffect, useRef, useState, useCallback } from 'react';
import type { MetaFunction, LoaderFunctionArgs, ActionFunctionArgs } from '@remix-run/node';
import { json } from '@remix-run/node';
import { useLoaderData } from '@remix-run/react';
import { requireUserSession } from '~/auth.server';
import { api } from '@careernest/lib';

export const meta: MetaFunction = () => [{ title: 'Interview Room – CareerNest' }];

type SessionStatus = 'waiting_for_start' | 'active' | 'grace_period' | 'ended';

type SessionWindow = {
    scheduledStartTime: string;
    activationTime: string;
    endTime: string;
    gracePeriodEndTime: string;
};

const FIVE_MINUTES_MS = 5 * 60 * 1000;

const LANGUAGES = [
    { value: 'javascript', label: 'JavaScript' },
    { value: 'python',     label: 'Python' },
    { value: 'typescript', label: 'TypeScript' },
    { value: 'java',       label: 'Java' },
    { value: 'c',          label: 'C' },
    { value: 'cpp',        label: 'C++' },
    { value: 'csharp',     label: 'C#' },
    { value: 'kotlin',     label: 'Kotlin' },
    { value: 'go',         label: 'Go' },
    { value: 'rust',       label: 'Rust' },
    { value: 'swift',      label: 'Swift' },
    { value: 'php',        label: 'PHP' },
    { value: 'ruby',       label: 'Ruby' },
    { value: 'dart',       label: 'Dart' },
] as const;

const DEFAULT_CODE: Record<string, string> = {
    javascript: 'function solve() {\n    \n}\n\nsolve();\n',
    python:     'def solve():\n    pass\n\nif __name__ == "__main__":\n    solve()\n',
    typescript: 'function solve(): void {\n    \n}\n\nsolve();\n',
    java:       'public class Main {\n    public static void main(String[] args) {\n        // Write your solution here\n    }\n}\n',
    c:          '#include <stdio.h>\n\nint main() {\n\n    return 0;\n}\n',
    cpp:        '#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n\n    return 0;\n}\n',
    csharp:     'using System;\n\npublic class Program\n{\n    public static void Main(string[] args)\n    {\n    }\n}\n',
    kotlin:     'fun solve() {\n}\n\nfun main() {\n    solve()\n}\n',
    go:         'package main\n\nfunc solve() {\n}\n\nfunc main() {\n    solve()\n}\n',
    rust:       'fn solve() {\n}\n\nfn main() {\n    solve();\n}\n',
    swift:      'import Foundation\n\nfunc solve() {\n}\n\nsolve()\n',
    php:        '<?php\n\nfunction solve(): void\n{\n}\n\nsolve();\n',
    ruby:       'def solve\nend\n\nsolve\n',
    dart:       'void solve() {\n}\n\nvoid main() {\n    solve();\n}\n',
};

const toMonacoLanguage = (language: string) => {
    const languageMap: Record<string, string> = { cpp: 'cpp', c: 'c', csharp: 'csharp', dart: 'dart' };
    return languageMap[language] || language;
};

export async function loader({ request, params }: LoaderFunctionArgs) {
    const { token, user } = await requireUserSession(request);
    const roomId = params.roomId!;
    let roomInfo: any = null;
    try {
        const res = await api.interviews.getRoomDetails(token, roomId) as any;
        roomInfo = res.data || res;
    } catch (err: any) {
        roomInfo = { roomId, status: 'unknown', error: err?.message || 'Room not found' };
    }
    return json({ user, roomId, roomInfo });
}

// Server-side join action — avoids relying on cookie-based auth for direct API calls
// (nginx routes /api/* directly to the backend, bypassing the Remix proxy that adds X-Portal-Id)
export async function action({ request }: ActionFunctionArgs) {
    const { token } = await requireUserSession(request);
    const body = await request.json().catch(() => ({})) as { interviewId?: string };
    if (!body.interviewId) return json({ error: 'interviewId required' }, { status: 400 });
    try {
        const result = await api.interviews.join(token, body.interviewId);
        return json(result);
    } catch (err: any) {
        return json({ error: err?.message || 'Join failed' }, { status: err?.status ?? 500 });
    }
}

// ─── Types ────────────────────────────────────────────────────────────────────
interface ChatMessage { id: string; sender: string; text: string; time: string; }

// ─── Icons ────────────────────────────────────────────────────────────────────
const MicIcon = ({ off }: { off?: boolean }) => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {off ? (
            <><line x1="1" y1="1" x2="23" y2="23" /><path d="M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V4a3 3 0 0 0-5.94-.6" /><path d="M17 16.95A7 7 0 0 1 5 12v-2m14 0v2a7 7 0 0 1-.11 1.23" /><line x1="12" y1="19" x2="12" y2="23" /><line x1="8" y1="23" x2="16" y2="23" /></>
        ) : (
            <><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" /><path d="M19 10v2a7 7 0 0 1-14 0v-2" /><line x1="12" y1="19" x2="12" y2="23" /><line x1="8" y1="23" x2="16" y2="23" /></>
        )}
    </svg>
);
const CamIcon = ({ off }: { off?: boolean }) => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {off ? (
            <><path d="M16 16v1a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2m5.66 0H14a2 2 0 0 1 2 2v3.34l1 1L23 7v10" /><line x1="1" y1="1" x2="23" y2="23" /></>
        ) : (
            <><polygon points="23 7 16 12 23 17 23 7" /><rect x="1" y="5" width="15" height="14" rx="2" ry="2" /></>
        )}
    </svg>
);
const PhoneOffIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.42 19.42 0 0 1 3.43 8.64 19.86 19.86 0 0 1 .36 0a2 2 0 0 1 2-2.18h3A2 2 0 0 1 7.5.82" />
        <line x1="23" y1="1" x2="1" y2="23" />
    </svg>
);
const MonitorIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
        <line x1="8" y1="21" x2="16" y2="21" /><line x1="12" y1="17" x2="12" y2="21" />
    </svg>
);
const ChatIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
);
const CodeIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="16 18 22 12 16 6" /><polyline points="8 6 2 12 8 18" />
    </svg>
);
const PlayIcon = () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3" /></svg>
);

const JS_WORKER_TIMEOUT_MS = 5000;
const JS_WORKER_PRELUDE = `
'use strict';
const logs = [];
const serialize = (value) => { if (typeof value === 'string') return value; try { return JSON.stringify(value); } catch { return String(value); } };
const writeLog = (prefix, args) => { logs.push(prefix + args.map(serialize).join(' ')); };
console.log = (...args) => writeLog('', args);
console.info = (...args) => writeLog('', args);
console.warn = (...args) => writeLog('Warn: ', args);
console.error = (...args) => writeLog('Error: ', args);
const blockNetwork = () => { throw new Error('Network access is disabled during local execution'); };
self.fetch = blockNetwork;
self.importScripts = () => { throw new Error('External script loading is disabled during local execution'); };
self.XMLHttpRequest = class { constructor() { blockNetwork(); } };
self.WebSocket = class { constructor() { blockNetwork(); } };
self.EventSource = class { constructor() { blockNetwork(); } };
`;

async function runJavaScriptInWorker(code: string, stdinInput: string) {
    if (typeof window === 'undefined' || typeof Worker === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') {
        throw new Error('Local JavaScript execution is not available in this browser');
    }
    const workerSource = [
        JS_WORKER_PRELUDE,
        `const stdin = ${JSON.stringify(stdinInput)};\n`,
        '(async () => {\n', code, '\n})()\n',
        '  .then(() => self.postMessage({ type: "result", logs, exitCode: 0 }))\n',
        '  .catch((error) => self.postMessage({ type: "error", logs, exitCode: 1, error: error instanceof Error ? error.message : String(error) }));\n',
    ].join('');
    const workerUrl = URL.createObjectURL(new Blob([workerSource], { type: 'text/javascript' }));
    const worker = new Worker(workerUrl, { name: 'interview-js-runner' });
    return await new Promise<{ logs: string[]; exitCode: number }>((resolve, reject) => {
        const timeout = window.setTimeout(() => {
            worker.terminate(); URL.revokeObjectURL(workerUrl);
            resolve({ logs: ['Error: Execution timed out after 5 seconds'], exitCode: 1 });
        }, JS_WORKER_TIMEOUT_MS);
        const cleanup = () => { window.clearTimeout(timeout); worker.terminate(); URL.revokeObjectURL(workerUrl); };
        worker.onmessage = (event: MessageEvent<{ logs?: string[]; error?: string; exitCode?: number; type?: string }>) => {
            cleanup();
            const logs = Array.isArray(event.data?.logs) ? event.data.logs : [];
            const exitCode = Number(event.data?.exitCode ?? (event.data?.type === 'error' ? 1 : 0));
            if (event.data?.type === 'error' && event.data.error) {
                resolve({ logs: [...logs, `Error: ${event.data.error}`], exitCode });
                return;
            }
            resolve({ logs, exitCode });
        };
        worker.onerror = (event) => { cleanup(); reject(new Error(event.message || 'Failed to run JavaScript safely')); };
    });
}

// ─── Code Editor ──────────────────────────────────────────────────────────────
function CodeEditor({ value, language, onChange, readOnly = false }: {
    value: string; language: string; onChange?: (v: string) => void; readOnly?: boolean;
}) {
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const lineNumbersRef = useRef<HTMLDivElement>(null);
    const lineCount = Math.max(value.split('\n').length, 12);
    const syncScroll = useCallback(() => {
        if (!textareaRef.current || !lineNumbersRef.current) return;
        lineNumbersRef.current.scrollTop = textareaRef.current.scrollTop;
    }, []);
    return (
        <div className="w-full h-full rounded-2xl border border-white/10 bg-slate-950 overflow-hidden">
            <div className="flex items-center justify-between border-b border-white/10 bg-black/20 px-4 py-2 text-[11px] uppercase tracking-[0.28em] text-white/40">
                <span>{toMonacoLanguage(language)}</span>
                <span>{readOnly ? 'Read only' : 'Live editor'}</span>
            </div>
            <div className="flex h-[calc(100%-37px)]">
                <div ref={lineNumbersRef} className="select-none overflow-hidden border-r border-white/10 bg-black/20 px-3 py-3 text-right font-mono text-xs leading-6 text-white/30">
                    {Array.from({ length: lineCount }, (_, i) => <div key={i + 1}>{i + 1}</div>)}
                </div>
                <textarea
                    ref={textareaRef}
                    aria-label={`${language} code editor`}
                    spellCheck={false}
                    readOnly={readOnly}
                    onScroll={syncScroll}
                    onChange={(e) => onChange?.(e.target.value)}
                    className="h-full w-full resize-none bg-transparent px-4 py-3 font-mono text-sm leading-6 text-white outline-none"
                    style={{ tabSize: 4 }}
                    value={value}
                />
            </div>
        </div>
    );
}

// ─── Agora Video Container ─────────────────────────────────────────────────────
function AgoraVideoTrack({ track, className, style }: { track: any | null; className?: string; style?: React.CSSProperties }) {
    const containerRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!track || !containerRef.current) return;
        track.play(containerRef.current);
        return () => { try { track.stop(); } catch { /* ignore */ } };
    }, [track]);
    return <div ref={containerRef} className={className} style={{ width: '100%', height: '100%', ...style }} />;
}

// ─── Main Interview Room ──────────────────────────────────────────────────────
function InterviewRoom({ roomId, user, roomInfo }: { roomId: string; user: any; roomInfo: any; }) {
    const initialWindow: SessionWindow = roomInfo?.sessionWindow || {
        scheduledStartTime: roomInfo?.scheduledAt,
        activationTime: new Date(new Date(roomInfo?.scheduledAt).getTime() - 10 * 60 * 1000).toISOString(),
        endTime: new Date(new Date(roomInfo?.scheduledAt).getTime() + Number(roomInfo?.durationMinutes || 60) * 60 * 1000).toISOString(),
        gracePeriodEndTime: new Date(new Date(roomInfo?.scheduledAt).getTime() + (Number(roomInfo?.durationMinutes || 60) + 10) * 60 * 1000).toISOString(),
    };

    // ── State ─────────────────────────────────────────────────────────────────
    const [remoteUsers, setRemoteUsers] = useState<any[]>([]);
    const [isMuted, setIsMuted] = useState(false);
    const [isCameraOff, setIsCameraOff] = useState(false);
    const [isScreenSharing, setIsScreenSharing] = useState(false);
    const [remoteScreenSharerId, setRemoteScreenSharerId] = useState<string | null>(null);
    const [showChat, setShowChat] = useState(false);
    const [showIDE, setShowIDE] = useState(false);
    const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
    const [chatInput, setChatInput] = useState('');
    const [connectionStatus, setConnectionStatus] = useState<'connecting' | 'connected' | 'disconnected'>('connecting');
    const [hasLeft, setHasLeft] = useState(false);
    const [error, setError] = useState('');
    const [unreadChat, setUnreadChat] = useState(0);
    const [localVideoTrack, setLocalVideoTrack] = useState<any>(null);
    const [localScreenTrack, setLocalScreenTrack] = useState<any>(null);
    const [nowMs, setNowMs] = useState(Date.now());
    const [sessionWindow, setSessionWindow] = useState<SessionWindow>(initialWindow);
    const [showEndingSoon, setShowEndingSoon] = useState(false);
    const [extensionNotice, setExtensionNotice] = useState('');
    const [tabSwitchCount, setTabSwitchCount] = useState(0);
    const [showTabWarning, setShowTabWarning] = useState(false);
    const [elapsed, setElapsed] = useState('00:00');
    const [language, setLanguage] = useState<string>('python');
    const [code, setCode] = useState(DEFAULT_CODE.python);
    const [codeByLanguage, setCodeByLanguage] = useState<Record<string, string>>(() => ({ ...DEFAULT_CODE }));
    const [consoleOutput, setConsoleOutput] = useState<string[]>([]);
    const [showConsole, setShowConsole] = useState(false);
    const [isRunning, setIsRunning] = useState(false);
    const [stdinInput, setStdinInput] = useState('');

    // ── Refs ──────────────────────────────────────────────────────────────────
    const agoraClientRef = useRef<any>(null);
    const screenShareClientRef = useRef<any>(null);
    const localAudioTrackRef = useRef<any>(null);
    const localVideoTrackRef = useRef<any>(null);
    const localScreenTrackRef = useRef<any>(null);
    const screenShareUidRef = useRef<string | null>(null);
    const ablyClientRef = useRef<any>(null);
    const ablyChannelRef = useRef<any>(null);
    const agoraJoinInfoRef = useRef<{ appId: string; token: string | null; channelName: string }>({
        appId: '',
        token: null,
        channelName: '',
    });
    const codeSyncTimer = useRef<NodeJS.Timeout | null>(null);
    const startTimeRef = useRef(Date.now());
    const showChatRef = useRef(false);

    const currentUserId = (user.id ?? user.$id ?? '') as string;

    const deriveStatus = useCallback((win: SessionWindow): SessionStatus => {
        const now = nowMs;
        const activation = new Date(win.activationTime).getTime();
        const end = new Date(win.endTime).getTime();
        const graceEnd = new Date(win.gracePeriodEndTime).getTime();
        if (now < activation) return 'waiting_for_start';
        if (now <= end) return 'active';
        if (now <= graceEnd) return 'grace_period';
        return 'ended';
    }, [nowMs]);

    const sessionStatus = deriveStatus(sessionWindow);

    // ── Derived ───────────────────────────────────────────────────────────────
    const selfInitials = (user.name || 'Y').split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2);
    const screenSharerUser = remoteScreenSharerId
        ? remoteUsers.find((remoteUser) => String(remoteUser.uid) === remoteScreenSharerId) || null
        : null;
    const mainRemoteUser = remoteUsers.find((remoteUser) => String(remoteUser.uid) !== remoteScreenSharerId) || remoteUsers[0] || null;
    const mainRemoteInitials = '??';
    const hasRemoteVideo = mainRemoteUser?.videoTrack && !mainRemoteUser.videoTrack.isPlaying === false;
    const activeScreenTrack = localScreenTrack ?? screenSharerUser?.videoTrack ?? null;
    const isShowingScreenShare = Boolean(activeScreenTrack);

    // ── Timers ────────────────────────────────────────────────────────────────
    useEffect(() => {
        const tick = setInterval(() => setNowMs(Date.now()), 1000);
        return () => clearInterval(tick);
    }, []);

    useEffect(() => {
        const endMs = new Date(sessionWindow.endTime).getTime();
        const remainingToEnd = endMs - nowMs;
        setShowEndingSoon(remainingToEnd > 0 && remainingToEnd <= FIVE_MINUTES_MS);
    }, [nowMs, sessionWindow.endTime]);

    useEffect(() => {
        showChatRef.current = showChat;
    }, [showChat]);

    useEffect(() => {
        const timer = setInterval(() => {
            const diff = Math.floor((Date.now() - startTimeRef.current) / 1000);
            const h = Math.floor(diff / 3600);
            const m = Math.floor((diff % 3600) / 60);
            const s = diff % 60;
            setElapsed(h > 0
                ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
                : `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`);
        }, 1000);
        return () => clearInterval(timer);
    }, []);

    // ── Send signal via Ably ──────────────────────────────────────────────────
    const sendSignal = useCallback((type: string, data: unknown, targetId?: string) => {
        const channel = ablyChannelRef.current;
        if (!channel) return;
        const event = {
            id: Math.random().toString(36).slice(2),
            roomId,
            senderId: currentUserId,
            senderName: user.name || 'Student',
            receiverId: targetId || 'broadcast',
            type,
            payload: JSON.stringify(data ?? {}),
            createdAt: new Date().toISOString(),
            $createdAt: new Date().toISOString(),
        };
        channel.publish(type, event);
    }, [roomId, currentUserId, user.name]);

    const syncConsoleOutput = useCallback((lines: string[], options?: { isRunning?: boolean; language?: string; stdin?: string }) => {
        const normalizedLines = lines.map((line) => String(line));
        setConsoleOutput(normalizedLines);
        sendSignal('code_output', {
            lines: normalizedLines,
            isRunning: options?.isRunning ?? false,
            language: options?.language ?? language,
            stdin: options?.stdin ?? stdinInput,
        });
    }, [language, sendSignal, stdinInput]);

    // ── Tab switch (anti-cheat) ───────────────────────────────────────────────
    useEffect(() => {
        const handleVisibilityChange = () => {
            if (document.hidden) {
                setTabSwitchCount(n => n + 1);
                setShowTabWarning(true);
                sendSignal('tab_switch', { senderName: user.name });
            }
        };
        document.addEventListener('visibilitychange', handleVisibilityChange);
        return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
    }, [user.name, sendSignal]);

    // ── Handle incoming Ably signal ───────────────────────────────────────────
    const handleIncomingSignal = useCallback((signal: any) => {
        if (signal.senderId === currentUserId) return;

        const rawPayload = signal.payload ?? signal.data ?? '{}';
        const payload = typeof rawPayload === 'string'
            ? (() => { try { return JSON.parse(rawPayload); } catch { return {}; } })()
            : (rawPayload || {});

        switch (signal.type) {
            case 'chat': {
                const msgId = signal.id || String(Date.now());
                const msg: ChatMessage = {
                    id: msgId,
                    sender: payload.senderName || signal.senderName || 'Participant',
                    text: payload.text || '',
                    time: new Date(signal.createdAt || Date.now()).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
                };
                setChatMessages(prev => { if (prev.some(m => m.id === msgId)) return prev; return [...prev, msg]; });
                if (!showChatRef.current) setUnreadChat(n => n + 1);
                break;
            }
            case 'code_update':
                if (payload.language && payload.code !== undefined) {
                    setCodeByLanguage(prev => ({ ...prev, [payload.language]: payload.code }));
                    setLanguage(payload.language);
                    setCode(payload.code);
                }
                break;
            case 'interview_time_extended': {
                const nextEndTime = payload.newEndTime;
                const addedMinutes = Number(payload.addedMinutes || 0);
                if (nextEndTime) {
                    setSessionWindow(prev => {
                        const endMs = new Date(nextEndTime).getTime();
                        return { ...prev, endTime: new Date(endMs).toISOString(), gracePeriodEndTime: new Date(endMs + 10 * 60 * 1000).toISOString() };
                    });
                }
                if (addedMinutes > 0) {
                    setExtensionNotice(`Interview time extended by ${addedMinutes} minutes.`);
                    setTimeout(() => setExtensionNotice(''), 5000);
                }
                break;
            }
            case 'screen_share_started':
                setRemoteScreenSharerId(String(payload.screenUid || signal.senderId || ''));
                break;
            case 'screen_share_stopped':
                setRemoteScreenSharerId(prev => prev === String(payload.screenUid || signal.senderId || '') ? null : prev);
                break;
            default:
                break;
        }
    }, [currentUserId]);

    // ── Startup: join Agora + Ably ────────────────────────────────────────────
    useEffect(() => {
        if (typeof window === 'undefined') return;
        if (sessionStatus === 'waiting_for_start' || sessionStatus === 'ended') return;

        let cancelled = false;

        const init = async () => {
            try {
                // 1. Get Agora + session info from backend (via Remix action to use session auth)
                const joinRes = await fetch(
                    `${window.location.pathname}?_data=${encodeURIComponent('routes/interview.$roomId')}`,
                    {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        credentials: 'same-origin',
                        body: JSON.stringify({ interviewId: roomInfo.interviewId }),
                    }
                ).then(r => r.json()) as any;
                const joinData = joinRes.data || joinRes;
                if (cancelled) return;

                if (joinData.sessionWindow) setSessionWindow(joinData.sessionWindow);

                const agoraAppId = joinData.agoraAppId as string;
                const agoraToken = joinData.agoraToken as string | null;
                const channelName = joinData.channelName as string;
                agoraJoinInfoRef.current = { appId: agoraAppId, token: agoraToken, channelName };

                if (!agoraAppId || !channelName) {
                    throw new Error('Interview video service is not configured. Please contact support.');
                }

                // 2. Connect to Ably
                const AblyModule = await import('ably');
                const Ably = AblyModule.default || AblyModule;
                const ablyClient = new (Ably as any).Realtime({
                    authUrl: `/api/v1/interview-signal/rooms/${roomId}/ably-token`,
                    // No Authorization header — cookies are forwarded via same-origin proxy
                });
                ablyClientRef.current = ablyClient;

                const channel = ablyClient.channels.get(`interview:${roomId}`);
                ablyChannelRef.current = channel;

                channel.subscribe((msg: any) => {
                    if (cancelled) return;
                    handleIncomingSignal({ ...msg.data, type: msg.data?.type || msg.name });
                });

                // 3. Join Agora channel
                const AgoraRTC = (await import('agora-rtc-sdk-ng')).default;
                const client = AgoraRTC.createClient({ mode: 'rtc', codec: 'vp8' });
                agoraClientRef.current = client;

                client.on('user-published', async (remoteUser: any, mediaType: 'audio' | 'video') => {
                    await client.subscribe(remoteUser, mediaType);
                    if (mediaType === 'audio') { remoteUser.audioTrack?.play(); }
                    setRemoteUsers(prev => {
                        const idx = prev.findIndex(u => u.uid === remoteUser.uid);
                        if (idx >= 0) { const n = [...prev]; n[idx] = remoteUser; return n; }
                        return [...prev, remoteUser];
                    });
                });

                client.on('user-unpublished', (remoteUser: any) => {
                    setRemoteUsers(prev => prev.map(u => u.uid === remoteUser.uid ? remoteUser : u));
                });

                client.on('user-left', (remoteUser: any) => {
                    setRemoteUsers(prev => prev.filter(u => u.uid !== remoteUser.uid));
                    setRemoteScreenSharerId(prev => (prev === String(remoteUser.uid) ? null : prev));
                });

                client.on('connection-state-change', (curState: string) => {
                    if (cancelled) return;
                    if (curState === 'CONNECTED') setConnectionStatus('connected');
                    else if (curState === 'CONNECTING' || curState === 'RECONNECTING') setConnectionStatus('connecting');
                    else if (curState === 'DISCONNECTED') setConnectionStatus('disconnected');
                });

                await client.join(agoraAppId, channelName, agoraToken, null);
                if (cancelled) return;

                // 4. Publish local tracks
                const mediaIssues: string[] = [];
                let audioTrack: any = null;
                let videoTrack: any = null;

                try {
                    audioTrack = await AgoraRTC.createMicrophoneAudioTrack({ encoderConfig: 'high_quality' });
                    localAudioTrackRef.current = audioTrack;
                } catch {
                    setIsMuted(true);
                    mediaIssues.push('Microphone unavailable. Joined muted.');
                }

                try {
                    videoTrack = await AgoraRTC.createCameraVideoTrack({ encoderConfig: '720p_2' });
                    localVideoTrackRef.current = videoTrack;
                    if (!cancelled) setLocalVideoTrack(videoTrack);
                } catch {
                    setIsCameraOff(true);
                    mediaIssues.push('Camera unavailable. Joined with microphone only.');
                }

                const tracksToPublish = [audioTrack, videoTrack].filter(Boolean);
                if (tracksToPublish.length > 0) {
                    await client.publish(tracksToPublish);
                }

                if (cancelled) return;
                setConnectionStatus('connected');
                if (mediaIssues.length > 0) setError(mediaIssues.join(' '));

                // 5. Announce join
                const joinEvent = {
                    id: Math.random().toString(36).slice(2),
                    roomId,
                    senderId: currentUserId,
                    senderName: user.name || 'Student',
                    receiverId: 'broadcast',
                    type: 'join',
                    payload: JSON.stringify({ name: user.name }),
                    createdAt: new Date().toISOString(),
                    $createdAt: new Date().toISOString(),
                };
                channel.publish('join', joinEvent);
            } catch (err: any) {
                if (!cancelled) {
                    setConnectionStatus('disconnected');
                    setError(err?.message || 'Could not initialize the interview room');
                }
            }
        };

        init();

        return () => {
            cancelled = true;
            // Announce leave
            ablyChannelRef.current?.publish('leave', {
                id: Math.random().toString(36).slice(2),
                roomId, senderId: currentUserId, senderName: user.name,
                receiverId: 'broadcast', type: 'leave',
                payload: JSON.stringify({ userId: currentUserId }),
                createdAt: new Date().toISOString(), $createdAt: new Date().toISOString(),
            });

            // Cleanup Ably
            try { ablyChannelRef.current?.unsubscribe(); } catch { /* ignore */ }
            try { ablyClientRef.current?.close(); } catch { /* ignore */ }
            ablyChannelRef.current = null;
            ablyClientRef.current = null;

            // Cleanup Agora
            const client = agoraClientRef.current;
            if (client) {
                const audio = localAudioTrackRef.current;
                const video = localVideoTrackRef.current;
                const screen = localScreenTrackRef.current;
                [audio, video, screen].filter(Boolean).forEach((t: any) => { try { t.stop(); t.close(); } catch { /* ignore */ } });
                client.leave().catch(() => {});
                agoraClientRef.current = null;
            }
            screenShareClientRef.current?.leave().catch(() => {});
            screenShareClientRef.current = null;
            screenShareUidRef.current = null;
            localAudioTrackRef.current = null;
            localVideoTrackRef.current = null;
            localScreenTrackRef.current = null;
            if (codeSyncTimer.current) clearTimeout(codeSyncTimer.current);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [sessionStatus]);

    // ── Media controls ────────────────────────────────────────────────────────
    const toggleMute = useCallback(async () => {
        const audioTrack = localAudioTrackRef.current;
        if (!audioTrack) return;
        const newMuted = !isMuted;
        await audioTrack.setEnabled(!newMuted);
        setIsMuted(newMuted);
        sendSignal('mute_status', { isMuted: newMuted, isCameraOff });
    }, [isMuted, isCameraOff, sendSignal]);

    const toggleCamera = useCallback(async () => {
        const videoTrack = localVideoTrackRef.current;
        if (!videoTrack) return;
        const newOff = !isCameraOff;
        await videoTrack.setEnabled(!newOff);
        setIsCameraOff(newOff);
        sendSignal('mute_status', { isMuted, isCameraOff: newOff });
    }, [isCameraOff, isMuted, sendSignal]);

    const stopScreenShare = useCallback(async (shouldNotify = true) => {
        const screenTrack = localScreenTrackRef.current;
        const screenClient = screenShareClientRef.current;
        const screenUid = screenShareUidRef.current;

        if (screenTrack) {
            try { await screenClient?.unpublish?.([screenTrack]); } catch { /* ignore */ }
            try { screenTrack.stop(); screenTrack.close(); } catch { /* ignore */ }
        }

        await screenClient?.leave?.().catch(() => {});

        localScreenTrackRef.current = null;
        screenShareClientRef.current = null;
        screenShareUidRef.current = null;
        setLocalScreenTrack(null);
        setIsScreenSharing(false);

        if (shouldNotify) {
            sendSignal('screen_share_stopped', { screenUid });
        }
    }, [sendSignal]);

    const toggleScreenShare = useCallback(async () => {
        const client = agoraClientRef.current;
        if (!client) return;

        if (isScreenSharing) {
            await stopScreenShare(true);
        } else {
            try {
                const AgoraRTC = (await import('agora-rtc-sdk-ng')).default;
                const { appId, token: agoraToken, channelName } = agoraJoinInfoRef.current;
                if (!appId || !channelName) {
                    throw new Error('Screen sharing is unavailable right now.');
                }

                const screenClient = AgoraRTC.createClient({ mode: 'rtc', codec: 'vp8' });
                const screenUid = await screenClient.join(appId, channelName, agoraToken, null);
                const screenTrack = await AgoraRTC.createScreenVideoTrack({ encoderConfig: '1080p_1' }, 'disable');
                await screenClient.publish([screenTrack as any]);
                screenShareClientRef.current = screenClient;
                screenShareUidRef.current = String(screenUid);
                localScreenTrackRef.current = screenTrack;
                setLocalScreenTrack(screenTrack);
                setIsScreenSharing(true);
                sendSignal('screen_share_started', { screenUid: String(screenUid) });
                (screenTrack as any).on?.('track-ended', async () => {
                    await stopScreenShare(true);
                });
            } catch (err: any) {
                if (err?.name !== 'NotAllowedError') setError(err?.message || 'Could not start screen sharing.');
            }
        }
    }, [isScreenSharing, sendSignal, stopScreenShare]);

    const sendChat = useCallback(async () => {
        if (!chatInput.trim()) return;
        const text = chatInput.trim(); setChatInput('');
        setChatMessages(prev => [...prev, { id: Date.now().toString(), sender: user.name + ' (You)', text, time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) }]);
        sendSignal('chat', { text, senderName: user.name });
    }, [chatInput, user.name, sendSignal]);

    const leaveRoom = useCallback(async () => {
        // Publish leave signal then cleanup
        ablyChannelRef.current?.publish('leave', {
            id: Math.random().toString(36).slice(2),
            roomId, senderId: currentUserId, senderName: user.name,
            receiverId: 'broadcast', type: 'leave',
            payload: JSON.stringify({ userId: currentUserId }),
            createdAt: new Date().toISOString(), $createdAt: new Date().toISOString(),
        });

        const client = agoraClientRef.current;
        if (client) {
            [localAudioTrackRef.current, localVideoTrackRef.current, localScreenTrackRef.current]
                .filter(Boolean).forEach((t: any) => { try { t.stop(); t.close(); } catch { /* ignore */ } });
            await client.leave().catch(() => {});
        }
        await screenShareClientRef.current?.leave?.().catch(() => {});

        try { ablyChannelRef.current?.unsubscribe(); } catch { /* ignore */ }
        try { ablyClientRef.current?.close(); } catch { /* ignore */ }

        if (codeSyncTimer.current) clearTimeout(codeSyncTimer.current);
        setHasLeft(true);
    }, [currentUserId, roomId, user.name]);

    const handleCodeChange = useCallback((newCode: string) => {
        setCode(newCode);
        setCodeByLanguage(prev => ({ ...prev, [language]: newCode }));
        if (codeSyncTimer.current) clearTimeout(codeSyncTimer.current);
        codeSyncTimer.current = setTimeout(() => {
            sendSignal('code_update', { language, code: newCode });
        }, 120);
    }, [language, sendSignal]);

    const handleLanguageChange = useCallback((newLang: string) => {
        const nextCodeByLanguage = { ...codeByLanguage, [language]: code };
        const newCode = nextCodeByLanguage[newLang] ?? DEFAULT_CODE[newLang] ?? '';
        nextCodeByLanguage[newLang] = newCode;
        setCodeByLanguage(nextCodeByLanguage);
        setLanguage(newLang);
        setCode(newCode);
        syncConsoleOutput([], { language: newLang });
        sendSignal('code_update', { language: newLang, code: newCode });
    }, [codeByLanguage, language, code, sendSignal, syncConsoleOutput]);

    const handleResetCode = useCallback(() => {
        const resetCode = DEFAULT_CODE[language] || '';
        setCode(resetCode);
        setCodeByLanguage(prev => ({ ...prev, [language]: resetCode }));
        syncConsoleOutput([]);
        sendSignal('code_update', { language, code: resetCode });
    }, [language, sendSignal, syncConsoleOutput]);

    const clearConsoleOutput = useCallback(() => {
        syncConsoleOutput([]);
    }, [syncConsoleOutput]);

    const runCode = useCallback(async () => {
        setIsRunning(true);
        setShowConsole(true);
        syncConsoleOutput([], { isRunning: true });
        try {
            if (language === 'javascript') {
                const result = await runJavaScriptInWorker(code, stdinInput);
                const lines = result.logs.length ? [...result.logs, `Exit code: ${result.exitCode}`] : ['(no output)', `Exit code: ${result.exitCode}`];
                syncConsoleOutput(lines);
            } else {
                const res = await api.interviews.executeCode('', { language, code, input: stdinInput }) as any;
                const result = res.data || res;
                const lines: string[] = [];
                if (result.stdout) lines.push(...String(result.stdout).split('\n').filter(Boolean));
                if (result.stderr) lines.push(...String(result.stderr).split('\n').filter(Boolean).map((l: string) => `Error: ${l}`));
                lines.push(`Exit code: ${Number(result.exitCode ?? 1)}`);
                syncConsoleOutput(lines.length ? lines : ['(no output)']);
            }
        } catch (err: any) {
            syncConsoleOutput([`Error: ${err.message}`]);
        } finally {
            setIsRunning(false);
        }
    }, [code, language, stdinInput, syncConsoleOutput]);

    // ── Guard screens ─────────────────────────────────────────────────────────
    if (roomInfo?.error) return (
        <div className="min-h-screen bg-gray-950 flex items-center justify-center">
            <div className="text-center p-8">
                <div className="text-red-400 text-5xl mb-4">⚠️</div>
                <h1 className="text-white text-xl font-semibold mb-2">Room Not Found</h1>
                <p className="text-gray-400 text-sm mb-6">{roomInfo.error}</p>
                <button onClick={() => window.history.back()} className="px-6 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700">Go Back</button>
            </div>
        </div>
    );

    if (hasLeft) return (
        <div className="min-h-screen bg-gray-950 flex items-center justify-center">
            <div className="text-center p-8">
                <div className="text-5xl mb-4">👋</div>
                <h1 className="text-white text-xl font-semibold mb-2">You've left the interview</h1>
                <p className="text-gray-400 text-sm mb-6">Good luck with the results!</p>
                <button onClick={() => window.history.back()} className="px-6 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700">Go Back</button>
            </div>
        </div>
    );

    if (sessionStatus === 'waiting_for_start') return (
        <div className="min-h-screen bg-gray-950 flex items-center justify-center">
            <div className="text-center p-8">
                <h1 className="text-white text-xl font-semibold mb-2">Interview will start soon</h1>
                <p className="text-gray-400 text-sm mb-6">The interview room opens 10 minutes before the scheduled time.</p>
                <button onClick={() => window.history.back()} className="px-6 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700">Go Back</button>
            </div>
        </div>
    );

    if (sessionStatus === 'ended') return (
        <div className="min-h-screen bg-gray-950 flex items-center justify-center">
            <div className="text-center p-8">
                <h1 className="text-white text-xl font-semibold mb-2">This interview session has ended.</h1>
                <p className="text-gray-400 text-sm mb-6">The 10-minute grace period is over.</p>
                <button onClick={() => window.history.back()} className="px-6 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700">Go Back</button>
            </div>
        </div>
    );

    const remoteUserCount = remoteUsers.length;

    return (
        <div className="bg-gray-950 select-none" style={{ height: '100vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>

            {/* Tab switch warning */}
            {showTabWarning && (
                <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center" onClick={() => setShowTabWarning(false)}>
                    <div className="bg-red-900/80 border-2 border-red-500 rounded-2xl p-8 max-w-sm w-full text-center shadow-2xl">
                        <div className="text-5xl mb-3">⚠️</div>
                        <h2 className="text-white text-xl font-bold mb-2">Tab Switch Detected!</h2>
                        <p className="text-red-200 text-sm mb-2">Switching tabs during the interview is not allowed.</p>
                        <p className="text-red-300 text-xs mb-4">The interviewer has been notified. ({tabSwitchCount} switch{tabSwitchCount !== 1 ? 'es' : ''})</p>
                        <button onClick={() => setShowTabWarning(false)} className="px-6 py-2 bg-red-600 text-white rounded-xl font-semibold hover:bg-red-700 transition-colors">
                            Return to Interview
                        </button>
                    </div>
                </div>
            )}

            {/* Header */}
            <div style={{ flexShrink: 0 }} className="flex items-center justify-between px-5 py-2.5 bg-gray-900/90 border-b border-white/5">
                <div className="flex items-center gap-3">
                    <span className="text-white font-semibold text-sm">CareerNest Interview</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${
                        connectionStatus === 'connected'  ? 'bg-green-500/20 text-green-400' :
                        connectionStatus === 'connecting' ? 'bg-yellow-500/20 text-yellow-400 animate-pulse' :
                                                            'bg-red-500/20 text-red-400'
                    }`}>
                        {connectionStatus === 'connected' ? 'Connected' : connectionStatus === 'connecting' ? 'Connecting…' : 'Disconnected'}
                    </span>
                    {isScreenSharing && (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-400 flex items-center gap-1">
                            <span className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-pulse inline-block" />
                            Sharing Screen
                        </span>
                    )}
                </div>
                <div className="text-gray-500 text-xs">{remoteUserCount + 1} participant{remoteUserCount !== 0 ? 's' : ''}{` · ${elapsed}`}</div>
            </div>

            {/* Banners */}
            {error && (
                <div style={{ flexShrink: 0 }} className="bg-red-900/50 border-b border-red-500/30 px-5 py-2 text-red-300 text-sm text-center">{error}</div>
            )}
            {showEndingSoon && (
                <div style={{ flexShrink: 0 }} className="bg-yellow-900/50 border-b border-yellow-500/30 px-5 py-2 text-yellow-200 text-sm text-center">
                    This interview will end in 5 minutes.
                </div>
            )}
            {extensionNotice && (
                <div style={{ flexShrink: 0 }} className="bg-blue-900/50 border-b border-blue-500/30 px-5 py-2 text-blue-200 text-sm text-center">{extensionNotice}</div>
            )}

            {/* Main area */}
            <div style={{ flex: 1, display: 'flex', overflow: 'hidden', minHeight: 0 }}>

                {/* Video section */}
                <div
                    className="relative bg-gray-900 overflow-hidden"
                    style={showIDE
                        ? { width: '38%', flexShrink: 0, display: 'flex', flexDirection: 'column' }
                        : { flex: 1, display: 'flex', flexDirection: 'column' }}
                >
                    {isShowingScreenShare ? (
                        <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
                            {/* Screen preview */}
                            <div style={{ flex: 1, position: 'relative', background: '#000', overflow: 'hidden' }}>
                                <AgoraVideoTrack track={activeScreenTrack} className="w-full h-full object-contain" />
                                <div className="absolute top-3 left-3 flex items-center gap-1.5 bg-blue-600/90 text-white text-xs px-2.5 py-1 rounded-full">
                                    <span className="w-1.5 h-1.5 bg-white rounded-full animate-pulse" />
                                    {localScreenTrack ? "You're sharing your screen" : 'Participant is sharing their screen'}
                                </div>
                            </div>
                            {/* Participant strip */}
                            <div className="bg-gray-950 border-l border-white/10 overflow-y-auto" style={{ width: 148, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 8, padding: 8 }}>
                                <div className="relative rounded-xl overflow-hidden border border-white/10 bg-gray-800" style={{ aspectRatio: '16/9', width: '100%' }}>
                                    {localVideoTrack && !isCameraOff ? (
                                        <AgoraVideoTrack track={localVideoTrack} className="w-full h-full object-cover" />
                                    ) : (
                                        <div className="absolute inset-0 flex items-center justify-center bg-gray-800">
                                            <span className="text-white text-lg font-bold">{selfInitials}</span>
                                        </div>
                                    )}
                                    <div className="absolute bottom-1 left-1.5"><span className="text-white text-[10px] bg-black/60 px-1 py-0.5 rounded">You</span></div>
                                </div>
                                {mainRemoteUser && (
                                    <div className="relative rounded-xl overflow-hidden border border-white/10 bg-gray-800" style={{ aspectRatio: '16/9', width: '100%' }}>
                                        {mainRemoteUser.videoTrack ? (
                                            <AgoraVideoTrack track={mainRemoteUser.videoTrack} className="w-full h-full object-cover" />
                                        ) : (
                                            <div className="absolute inset-0 flex items-center justify-center bg-gray-800">
                                                <span className="text-white text-lg font-bold">{mainRemoteInitials}</span>
                                            </div>
                                        )}
                                        <div className="absolute bottom-1 left-1.5"><span className="text-white text-[10px] bg-black/60 px-1 py-0.5 rounded">Participant</span></div>
                                    </div>
                                )}
                            </div>
                        </div>
                    ) : (
                        <div style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
                            {/* Remote main view */}
                            {mainRemoteUser?.videoTrack ? (
                                <AgoraVideoTrack track={mainRemoteUser.videoTrack} className="w-full h-full object-cover" />
                            ) : (
                                <div className="absolute inset-0 flex items-center justify-center bg-gray-900">
                                    {mainRemoteUser ? (
                                        <div className="text-center">
                                            <div className="w-24 h-24 rounded-full bg-violet-600 flex items-center justify-center text-white text-3xl font-bold mx-auto">{mainRemoteInitials}</div>
                                            <p className="text-white/60 text-sm mt-3 font-medium">Participant</p>
                                            <p className="text-white/30 text-xs">Camera off</p>
                                        </div>
                                    ) : (
                                        <p className="text-white/40 text-sm">Waiting for other participant to join...</p>
                                    )}
                                </div>
                            )}

                            {mainRemoteUser && (
                                <div className="absolute bottom-4 left-4">
                                    <span className="px-2 py-0.5 bg-black/60 rounded text-white text-xs backdrop-blur-sm">Participant</span>
                                </div>
                            )}

                            {/* Self-view PiP */}
                            <div className="absolute rounded-xl overflow-hidden border-2 border-white/20 shadow-2xl bg-gray-800" style={{ bottom: 16, right: 16, width: 180, height: 120, zIndex: 10 }}>
                                {localVideoTrack && !isCameraOff ? (
                                    <AgoraVideoTrack track={localVideoTrack} className="w-full h-full object-cover" />
                                ) : (
                                    <div className="absolute inset-0 flex items-center justify-center bg-gray-900">
                                        <span className="text-white text-lg font-bold">{selfInitials}</span>
                                    </div>
                                )}
                                <div className="absolute bottom-1 left-1 flex items-center gap-1">
                                    <span className="px-2 py-0.5 bg-black/60 rounded text-white text-xs backdrop-blur-sm">You</span>
                                    {isMuted && (
                                        <span className="w-5 h-5 bg-red-500/80 rounded-full flex items-center justify-center"><MicIcon off /></span>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Chat overlay */}
                    {showChat && (
                        <div className="absolute top-0 right-0 bottom-0 border-l border-white/10 flex flex-col" style={{ width: 280, zIndex: 20, backgroundColor: '#0b0b0b' }}>
                            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 flex-shrink-0" style={{ backgroundColor: '#0b0b0b' }}>
                                <span className="text-sm font-semibold" style={{ color: '#ffffff' }}>Chat</span>
                                <button onClick={() => setShowChat(false)} className="text-white/40 hover:text-white text-xl leading-none">&times;</button>
                            </div>
                            <div className="flex-1 overflow-y-auto p-3 space-y-3" style={{ backgroundColor: '#0b0b0b' }}>
                                {chatMessages.length === 0 && <p className="text-white/25 text-xs text-center mt-6">No messages yet</p>}
                                {chatMessages.map(m => (
                                    <div key={m.id}>
                                        <div className="flex items-center gap-1.5 mb-0.5">
                                            <span className="text-xs font-medium" style={{ color: '#aaaaaa' }}>{m.sender}</span>
                                            <span className="text-white/25 text-[10px]">{m.time}</span>
                                        </div>
                                        <p className="text-xs rounded-lg px-2.5 py-1.5" style={{ color: '#ffffff', backgroundColor: '#1a1a1a' }}>{m.text}</p>
                                    </div>
                                ))}
                            </div>
                            <div className="p-3 border-t border-white/10 flex gap-2 flex-shrink-0" style={{ backgroundColor: '#0b0b0b' }}>
                                <input
                                    type="text"
                                    value={chatInput}
                                    onChange={e => setChatInput(e.target.value)}
                                    onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendChat(); }}}
                                    placeholder="Type a message…"
                                    className="flex-1 text-xs px-2.5 py-2 rounded-lg focus:outline-none focus:border-blue-500 placeholder-white/25"
                                    style={{ backgroundColor: '#111111', color: '#ffffff', border: '1px solid #333' }}
                                />
                                <button onClick={sendChat} disabled={!chatInput.trim()} className="px-3 py-2 bg-blue-600 text-white text-xs rounded-lg hover:bg-blue-700 disabled:opacity-40 transition-colors">→</button>
                            </div>
                        </div>
                    )}
                </div>

                {/* IDE Panel */}
                {showIDE && (
                    <div className="bg-gray-950 border-l border-white/10" style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minWidth: 0 }}>
                        <div style={{ flexShrink: 0 }} className="flex items-center gap-3 px-4 py-2.5 bg-gray-900 border-b border-white/5">
                            <span className="text-white/60 text-xs font-medium">Language:</span>
                            <select value={language} onChange={e => handleLanguageChange(e.target.value)} className="bg-gray-800 text-white text-xs px-2.5 py-1.5 rounded-lg border border-white/10 focus:outline-none focus:border-blue-500 cursor-pointer">
                                {LANGUAGES.map(l => <option key={l.value} value={l.value}>{l.label}</option>)}
                            </select>
                            <button onClick={runCode} disabled={isRunning} title="Run code" className="flex items-center gap-1.5 px-3 py-1.5 bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white text-xs font-medium rounded-lg transition-colors">
                                <PlayIcon /> Run
                            </button>
                            <button onClick={handleResetCode} title="Reset code" className="px-2.5 py-1.5 bg-white/5 hover:bg-white/10 text-white/50 hover:text-white text-xs rounded-lg transition-colors">Reset</button>
                            <div style={{ flex: 1 }} />
                            <span className="text-white/25 text-xs hidden sm:inline">Recruiter can see your code live</span>
                            <button onClick={() => setShowConsole(v => !v)} title="Toggle console" className={`px-2.5 py-1.5 text-xs rounded-lg transition-colors ${showConsole ? 'bg-blue-600/30 text-blue-400' : 'bg-white/5 text-white/40 hover:text-white'}`}>Console</button>
                            <button onClick={() => setShowIDE(false)} title="Close IDE" className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/15 text-white/40 hover:text-white flex items-center justify-center transition-colors">✕</button>
                        </div>
                        <div style={{ flex: showConsole ? 0.65 : 1, minHeight: 0, overflow: 'hidden' }}>
                            <CodeEditor value={code} language={language} onChange={handleCodeChange} />
                        </div>
                        {showConsole && (
                            <div className="border-t border-white/10" style={{ flex: 0.35, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
                                <div className="flex items-center justify-between px-3 py-1.5 bg-gray-900/80 border-b border-white/5 flex-shrink-0">
                                    <span className="text-white/40 text-xs font-medium">Console Output</span>
                                    <button onClick={clearConsoleOutput} className="text-white/30 hover:text-white text-xs">Clear</button>
                                </div>
                                <div className="px-3 py-2 border-b border-white/5 bg-gray-900/70">
                                    <label className="block text-white/40 text-[11px] mb-1">Stdin (optional)</label>
                                    <textarea value={stdinInput} onChange={e => setStdinInput(e.target.value)} rows={2} placeholder="Provide input for your program" className="w-full bg-black/30 text-white/85 text-xs px-2 py-1.5 rounded border border-white/10 focus:outline-none focus:border-blue-500 resize-none" />
                                </div>
                                <div className="flex-1 overflow-y-auto p-3 font-mono text-xs" style={{ background: '#0d1117' }}>
                                    {consoleOutput.length === 0
                                        ? <p className="text-white/20">Click Run to execute on backend and see stdout/stderr…</p>
                                        : consoleOutput.map((line, i) => (
                                            <div key={i} className={`py-0.5 ${line.startsWith('Error') ? 'text-red-400' : line.startsWith('Warn') ? 'text-yellow-400' : 'text-green-300'}`}>{line}</div>
                                        ))
                                    }
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Controls bar */}
            <div style={{ flexShrink: 0 }} className="bg-gray-900/95 border-t border-white/10 px-6 py-3">
                <div className="flex items-center justify-center gap-3">
                    <button onClick={toggleMute} title={isMuted ? 'Unmute' : 'Mute'} className={`w-12 h-12 rounded-full flex items-center justify-center transition-all text-white ${isMuted ? 'bg-red-500 hover:bg-red-600' : 'bg-white/10 hover:bg-white/20'}`}>
                        <MicIcon off={isMuted} />
                    </button>
                    <button onClick={toggleCamera} title={isCameraOff ? 'Camera on' : 'Camera off'} className={`w-12 h-12 rounded-full flex items-center justify-center transition-all text-white ${isCameraOff ? 'bg-red-500 hover:bg-red-600' : 'bg-white/10 hover:bg-white/20'}`}>
                        <CamIcon off={isCameraOff} />
                    </button>
                    <button onClick={toggleScreenShare} title={isScreenSharing ? 'Stop sharing screen' : 'Share screen'} className={`w-12 h-12 rounded-full flex items-center justify-center transition-all text-white ${isScreenSharing ? 'bg-blue-500 hover:bg-blue-600' : 'bg-white/10 hover:bg-white/20'}`}>
                        <MonitorIcon />
                    </button>
                    <button onClick={() => { setShowChat(v => { const n = !v; if (n) setUnreadChat(0); return n; }); }} title="Chat" className={`relative w-12 h-12 rounded-full flex items-center justify-center transition-all text-white ${showChat ? 'bg-blue-500 hover:bg-blue-600' : 'bg-white/10 hover:bg-white/20'}`}>
                        <ChatIcon />
                        {unreadChat > 0 && <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-red-500 rounded-full text-white text-[10px] flex items-center justify-center font-bold">{unreadChat}</span>}
                    </button>
                    <button onClick={() => setShowIDE(v => !v)} title={showIDE ? 'Close IDE' : 'Open IDE (Code Editor)'} className={`w-12 h-12 rounded-full flex items-center justify-center transition-all text-white ${showIDE ? 'bg-blue-500 hover:bg-blue-600' : 'bg-white/10 hover:bg-white/20'}`}>
                        <CodeIcon />
                    </button>
                    <button onClick={leaveRoom} title="Leave interview" className="w-16 h-12 rounded-full bg-red-600 text-white flex items-center justify-center hover:bg-red-700 transition-colors ml-4">
                        <PhoneOffIcon />
                    </button>
                </div>
                <p className="text-center text-white/15 text-[10px] mt-1.5">Room: {roomId}</p>
            </div>
        </div>
    );
}

// ─── Page Export ──────────────────────────────────────────────────────────────
export default function InterviewRoomPage() {
    const { user, roomId, roomInfo } = useLoaderData<typeof loader>();
    return <InterviewRoom roomId={roomId} user={user} roomInfo={roomInfo} />;
}
