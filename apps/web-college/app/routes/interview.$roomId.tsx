import { useEffect, useRef, useState, useCallback } from 'react';
import type { MetaFunction, LoaderFunctionArgs, ActionFunctionArgs } from '@remix-run/node';
import { json } from '@remix-run/node';
import { useLoaderData } from '@remix-run/react';
import { requireUserSession } from '~/auth.server';
import { api } from '@careernest/lib';

export const meta: MetaFunction = () => [{ title: 'Interview Room – CareerNest' }];

export async function loader({ request, params }: LoaderFunctionArgs) {
    const { token, user } = await requireUserSession(request);
    const roomId = params.roomId!;

    let roomInfo: any = null;
    try {
        const res = await api.interviews.getRoomDetails(token, roomId) as any;
        roomInfo = res.data || res;
    } catch (err: any) {
        roomInfo = { roomId, error: err?.message || 'Room not found' };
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

// ─── Agora Video Container ─────────────────────────────────────────────────────
function AgoraVideoTrack({ track, className }: { track: any | null; className?: string }) {
    const containerRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!track || !containerRef.current) return;
        track.play(containerRef.current);
        return () => { try { track.stop(); } catch { /* ignore */ } };
    }, [track]);
    return <div ref={containerRef} className={className} style={{ width: '100%', height: '100%' }} />;
}

function getInitials(name: string) {
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || '??';
}

export default function InterviewRoomPage() {
    const { user, roomId, roomInfo } = useLoaderData<typeof loader>();
    const currentUser = user as { id?: string; $id?: string; name?: string };

    const [remoteUsers, setRemoteUsers] = useState<any[]>([]);
    const [localVideoTrack, setLocalVideoTrack] = useState<any>(null);
    const [isMuted, setIsMuted] = useState(false);
    const [isCameraOff, setIsCameraOff] = useState(false);
    const [isScreenSharing, setIsScreenSharing] = useState(false);
    const [showChat, setShowChat] = useState(false);
    const [chatMessages, setChatMessages] = useState<{ id: string; sender: string; text: string; time: string }[]>([]);
    const [chatInput, setChatInput] = useState('');
    const [hasLeft, setHasLeft] = useState(false);
    const [connectionStatus, setConnectionStatus] = useState<'connecting' | 'connected'>('connecting');
    const [unreadChat, setUnreadChat] = useState(0);

    const agoraClientRef = useRef<any>(null);
    const localAudioTrackRef = useRef<any>(null);
    const localVideoTrackRef = useRef<any>(null);
    const localScreenTrackRef = useRef<any>(null);
    const ablyClientRef = useRef<any>(null);
    const ablyChannelRef = useRef<any>(null);
    const showChatRef = useRef(false);

    const currentUserId = currentUser.id ?? currentUser.$id ?? '';

    useEffect(() => { showChatRef.current = showChat; }, [showChat]);

    const sendSignal = useCallback((type: string, data: unknown, targetId?: string) => {
        const channel = ablyChannelRef.current;
        if (!channel) return;
        channel.publish(type, {
            id: Math.random().toString(36).slice(2),
            roomId, senderId: currentUserId, senderName: user.name || currentUser.name || 'Interviewer',
            receiverId: targetId || 'broadcast', type,
            payload: JSON.stringify(data ?? {}),
            createdAt: new Date().toISOString(), $createdAt: new Date().toISOString(),
        });
    }, [roomId, currentUserId, user.name]);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        let cancelled = false;

        const init = async () => {
            try {
                // 1. Get session info from backend via Remix action (uses session auth)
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

                const agoraAppId = joinData.agoraAppId as string;
                const agoraToken = joinData.agoraToken as string | null;
                const channelName = joinData.channelName as string;

                if (!agoraAppId || !channelName) {
                    throw new Error('Interview video service is not configured.');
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
                    const signal = { ...msg.data, type: msg.data?.type || msg.name };
                    if (signal.senderId === currentUserId) return;

                    const rawPayload = signal.payload ?? '{}';
                    const payload = typeof rawPayload === 'string'
                        ? (() => { try { return JSON.parse(rawPayload); } catch { return {}; } })()
                        : rawPayload;

                    if (signal.type === 'chat') {
                        const msgId = signal.id || String(Date.now());
                        const m = {
                            id: msgId,
                            sender: payload.senderName || signal.senderName || 'Participant',
                            text: payload.text || '',
                            time: new Date(signal.createdAt || Date.now()).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
                        };
                        setChatMessages(prev => { if (prev.some(x => x.id === msgId)) return prev; return [...prev, m]; });
                        if (!showChatRef.current) setUnreadChat(n => n + 1);
                    }
                });

                // 3. Join Agora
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
                });

                client.on('connection-state-change', (curState: string) => {
                    if (!cancelled) setConnectionStatus(curState === 'CONNECTED' ? 'connected' : 'connecting');
                });

                await client.join(agoraAppId, channelName, agoraToken, null);
                if (cancelled) return;

                // 4. Publish local tracks
                let audioTrack: any = null;
                let videoTrack: any = null;
                try {
                    audioTrack = await AgoraRTC.createMicrophoneAudioTrack({ encoderConfig: 'high_quality' });
                    localAudioTrackRef.current = audioTrack;
                } catch { setIsMuted(true); }

                try {
                    videoTrack = await AgoraRTC.createCameraVideoTrack({ encoderConfig: '720p_2' });
                    localVideoTrackRef.current = videoTrack;
                    if (!cancelled) setLocalVideoTrack(videoTrack);
                } catch { setIsCameraOff(true); }

                const toPublish = [audioTrack, videoTrack].filter(Boolean);
                if (toPublish.length > 0) await client.publish(toPublish);

                if (!cancelled) {
                    setConnectionStatus('connected');
                    sendSignal('join', { userId: currentUserId, name: user.name });
                }
            } catch { /* ignore media errors in college portal */ }
        };

        init();

        return () => {
            cancelled = true;
            sendSignal('leave', { userId: currentUserId });
            try { ablyChannelRef.current?.unsubscribe(); } catch { /* ignore */ }
            try { ablyClientRef.current?.close(); } catch { /* ignore */ }
            ablyChannelRef.current = null; ablyClientRef.current = null;

            [localAudioTrackRef.current, localVideoTrackRef.current, localScreenTrackRef.current]
                .filter(Boolean).forEach((t: any) => { try { t.stop(); t.close(); } catch { /* ignore */ } });
            agoraClientRef.current?.leave().catch(() => {});
            agoraClientRef.current = null;
            localAudioTrackRef.current = null; localVideoTrackRef.current = null; localScreenTrackRef.current = null;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const toggleMute = () => {
        const audioTrack = localAudioTrackRef.current;
        if (!audioTrack) return;
        const newMuted = !isMuted;
        audioTrack.setEnabled(!newMuted);
        setIsMuted(newMuted);
        sendSignal('mute_status', { isMuted: newMuted, isCameraOff });
    };

    const toggleCamera = () => {
        const videoTrack = localVideoTrackRef.current;
        if (!videoTrack) return;
        const newOff = !isCameraOff;
        videoTrack.setEnabled(!newOff);
        setIsCameraOff(newOff);
        sendSignal('mute_status', { isMuted, isCameraOff: newOff });
    };

    const toggleScreenShare = async () => {
        const client = agoraClientRef.current;
        if (!client) return;

        if (isScreenSharing) {
            const screenTrack = localScreenTrackRef.current;
            if (screenTrack) {
                await client.unpublish([screenTrack]);
                screenTrack.stop(); screenTrack.close();
                localScreenTrackRef.current = null;
            }
            const videoTrack = localVideoTrackRef.current;
            if (videoTrack && !isCameraOff) await client.publish([videoTrack]);
            setIsScreenSharing(false);
        } else {
            try {
                const AgoraRTC = (await import('agora-rtc-sdk-ng')).default;
                const screenTrack = await AgoraRTC.createScreenVideoTrack({ encoderConfig: '1080p_1' }, 'disable');
                const videoTrack = localVideoTrackRef.current;
                if (videoTrack) await client.unpublish([videoTrack]);
                await client.publish([screenTrack as any]);
                localScreenTrackRef.current = screenTrack;
                setIsScreenSharing(true);
            } catch { /* user denied or unsupported */ }
        }
    };

    const sendChat = async () => {
        if (!chatInput.trim()) return;
        const text = chatInput.trim(); setChatInput('');
        setChatMessages(prev => [...prev, { id: Date.now().toString(), sender: user.name + ' (You)', text, time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) }]);
        sendSignal('chat', { text, senderName: user.name });
    };

    const leaveRoom = async () => {
        sendSignal('leave', { userId: currentUserId });
        try { ablyChannelRef.current?.unsubscribe(); } catch { /* ignore */ }
        try { ablyClientRef.current?.close(); } catch { /* ignore */ }
        [localAudioTrackRef.current, localVideoTrackRef.current, localScreenTrackRef.current]
            .filter(Boolean).forEach((t: any) => { try { t.stop(); t.close(); } catch { /* ignore */ } });
        await agoraClientRef.current?.leave().catch(() => {});
        setHasLeft(true);
    };

    if (roomInfo?.error) return (
        <div className="min-h-screen bg-gray-950 flex items-center justify-center">
            <div className="text-center p-8"><p className="text-red-400 text-xl mb-4">⚠️ Room Not Found</p><p className="text-gray-400 text-sm mb-6">{roomInfo.error}</p><button onClick={() => window.history.back()} className="px-6 py-2 bg-blue-600 text-white rounded-xl">Go Back</button></div>
        </div>
    );

    if (hasLeft) return (
        <div className="min-h-screen bg-gray-950 flex items-center justify-center">
            <div className="text-center p-8"><p className="text-white text-xl mb-4">👋 You've left the interview</p><button onClick={() => window.history.back()} className="px-6 py-2 bg-blue-600 text-white rounded-xl">Go Back</button></div>
        </div>
    );

    const mainRemoteUser = remoteUsers[0] || null;
    const gridCols = remoteUsers.length === 0 ? 'grid-cols-1' : 'grid-cols-2';

    return (
        <div className="min-h-screen bg-gray-950 flex flex-col">
            {/* Top bar */}
            <div className="flex items-center justify-between px-6 py-3 bg-gray-900 border-b border-white/5">
                <span className="text-white font-semibold text-sm">CareerNest Interview · {(user as any).collegeName || user.name}</span>
                <span className={`text-xs px-2 py-0.5 rounded-full ${connectionStatus === 'connected' ? 'bg-green-500/20 text-green-400' : 'bg-yellow-500/20 text-yellow-400 animate-pulse'}`}>
                    {connectionStatus === 'connected' ? `${1 + remoteUsers.length} participant(s)` : 'Connecting...'}
                </span>
            </div>

            {/* Main */}
            <div className="flex flex-1 overflow-hidden">
                <div className="flex-1 p-4 relative">
                    <div className={`grid ${gridCols} gap-3 h-full`}>
                        {/* Local */}
                        <div className="relative bg-gray-900 rounded-lg overflow-hidden aspect-video flex items-center justify-center">
                            {localVideoTrack && !isCameraOff ? (
                                <AgoraVideoTrack track={localVideoTrack} className="w-full h-full object-cover" />
                            ) : (
                                <div className="flex flex-col items-center gap-2">
                                    <div className="w-16 h-16 rounded-full bg-primary-600 flex items-center justify-center text-white text-2xl font-bold">{getInitials(user.name)}</div>
                                    <p className="text-white/50 text-xs">{isCameraOff ? 'Camera off' : 'No camera'}</p>
                                </div>
                            )}
                            <span className="absolute bottom-2 left-2 px-2 py-0.5 bg-black/50 text-white text-xs rounded-lg">{user.name} (You){isMuted && ' 🔇'}</span>
                        </div>

                        {/* Remote */}
                        {mainRemoteUser && (
                            <div className="relative bg-gray-900 rounded-lg overflow-hidden aspect-video flex items-center justify-center">
                                {mainRemoteUser.videoTrack ? (
                                    <AgoraVideoTrack track={mainRemoteUser.videoTrack} className="w-full h-full object-cover" />
                                ) : (
                                    <div className="w-16 h-16 rounded-full bg-violet-600 flex items-center justify-center text-white text-2xl font-bold">P</div>
                                )}
                                <span className="absolute bottom-2 left-2 px-2 py-0.5 bg-black/50 text-white text-xs rounded-lg">Participant</span>
                            </div>
                        )}
                    </div>

                    {remoteUsers.length === 0 && connectionStatus === 'connected' && (
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                            <p className="text-white/30 text-sm">Waiting for the candidate to join...</p>
                        </div>
                    )}
                </div>

                {showChat && (
                    <div className="w-64 border-l border-white/10 flex flex-col" style={{ backgroundColor: '#0b0b0b' }}>
                        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10" style={{ backgroundColor: '#0b0b0b' }}>
                            <span className="text-sm font-medium" style={{ color: '#ffffff' }}>Chat</span>
                            <button onClick={() => setShowChat(false)} className="text-white/40 hover:text-white text-lg">×</button>
                        </div>
                        <div className="flex-1 overflow-y-auto p-3 space-y-2" style={{ backgroundColor: '#0b0b0b' }}>
                            {chatMessages.map(m => (
                                <div key={m.id}>
                                    <p className="text-xs" style={{ color: '#aaaaaa' }}>{m.sender} · {m.time}</p>
                                    <p className="text-sm rounded-lg px-2 py-1 mt-0.5" style={{ color: '#ffffff', backgroundColor: '#1a1a1a' }}>{m.text}</p>
                                </div>
                            ))}
                        </div>
                        <div className="p-3 border-t border-white/10 flex gap-2" style={{ backgroundColor: '#0b0b0b' }}>
                            <input type="text" value={chatInput} onChange={e => setChatInput(e.target.value)}
                                onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); sendChat(); }}}
                                placeholder="Message..." className="flex-1 text-sm px-2 py-1.5 rounded-lg focus:outline-none placeholder-white/30"
                                style={{ backgroundColor: '#111111', color: '#ffffff', border: '1px solid #333' }} />
                            <button onClick={sendChat} className="text-sm px-2" style={{ color: '#ffffff' }}>➤</button>
                        </div>
                    </div>
                )}
            </div>

            {/* Controls */}
            <div className="bg-gray-900 border-t border-white/10 py-4 flex items-center justify-center gap-4">
                {[
                    { label: isMuted ? '🔇' : '🎤', onClick: toggleMute, active: isMuted, title: isMuted ? 'Unmute' : 'Mute' },
                    { label: isCameraOff ? '📷' : '📹', onClick: toggleCamera, active: isCameraOff, title: isCameraOff ? 'Turn on camera' : 'Turn off camera' },
                    { label: '🖥️', onClick: toggleScreenShare, active: isScreenSharing, title: 'Share screen' },
                    { label: '💬', onClick: () => { setShowChat(v => !v); setUnreadChat(0); }, active: showChat, title: 'Chat', badge: unreadChat > 0 && !showChat ? unreadChat : 0 },
                ].map(btn => (
                    <button key={btn.title} onClick={btn.onClick} title={btn.title}
                        className={`relative w-12 h-12 rounded-full text-xl flex items-center justify-center transition-all ${btn.active ? 'bg-blue-500' : 'bg-white/10 hover:bg-white/20'}`}>
                        {btn.label}
                        {(btn as any).badge > 0 && (
                            <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full text-white text-[10px] flex items-center justify-center">{(btn as any).badge}</span>
                        )}
                    </button>
                ))}
                <button onClick={leaveRoom} className="w-14 h-12 rounded-full bg-red-600 text-white text-xl flex items-center justify-center hover:bg-red-700 transition-colors ml-4" title="Leave">📵</button>
            </div>
        </div>
    );
}
