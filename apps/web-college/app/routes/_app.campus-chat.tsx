import { Hash, MessageSquare, Plus, Send, Users } from 'lucide-react';
import { Card, Button, EmptyState } from '@careernest/ui';
import type { MetaFunction, LoaderFunctionArgs, ActionFunctionArgs } from '@remix-run/node';
import { json, redirect } from '@remix-run/node';
import { useLoaderData, useFetcher } from '@remix-run/react';
import { useEffect, useRef, useState } from 'react';
import { requireUserSession } from '~/auth.server';
import { api, withBasePath } from '@careernest/lib';

export const meta: MetaFunction = () => [{ title: 'Campus Chat – CareerNest' }];

export async function loader({ request }: LoaderFunctionArgs) {
    const { token, user } = await requireUserSession(request);
    if ((user.role !== 'tpo' && user.role !== 'tpo_assistant') || !user.tenantId) throw redirect(withBasePath('/login'));

    const url = new URL(request.url);
    const channelId = url.searchParams.get('channel') || '';

    const [channelsRes, messagesRes] = await Promise.all([
        api.collegeCampusChat.listChannels(token).catch(() => ({ data: [] })) as Promise<{ data: any[] }>,
        channelId
            ? api.collegeCampusChat.listMessages(token, channelId).catch(() => ({ data: [] })) as Promise<{ data: any[] }>
            : Promise.resolve({ data: [] }),
    ]);

    const channels: any[] = channelsRes.data || [];
    const messages: any[] = messagesRes.data || [];

    return json({ channels, messages, channelId, user });
}

export async function action({ request }: ActionFunctionArgs) {
    const { token, user } = await requireUserSession(request);
    if ((user.role !== 'tpo' && user.role !== 'tpo_assistant') || !user.tenantId) throw redirect(withBasePath('/login'));

    const formData = await request.formData();
    const intent = formData.get('intent');

    if (intent === 'create-channel') {
        const name = String(formData.get('name') || '');
        if (!name.trim()) return json({ error: 'Channel name is required' }, { status: 400 });
        await api.collegeCampusChat.createChannel(token, { name, slug: name.toLowerCase().replace(/\s+/g, '-') });
        return json({ ok: true });
    }

    return json({ error: 'Unknown action' }, { status: 400 });
}

export default function CampusChat() {
    const { channels, messages, channelId, user } = useLoaderData<typeof loader>() as {
        channels: any[]; messages: any[]; channelId: string; user: any;
    };
    const fetcher = useFetcher();
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const [showCreate, setShowCreate] = useState(false);
    const [newChannel, setNewChannel] = useState('');

    const activeChannel = channels.find(c => (c.$id || c.id) === channelId);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    function handleCreateChannel(e: React.FormEvent) {
        e.preventDefault();
        if (!newChannel.trim()) return;
        fetcher.submit({ intent: 'create-channel', name: newChannel }, { method: 'post' });
        setNewChannel('');
        setShowCreate(false);
    }

    return (
        <div className="flex h-[calc(100vh-8rem)] rounded-xl border border-surface-200 overflow-hidden bg-white">
            {/* Sidebar */}
            <div className="w-56 border-r border-surface-200 flex flex-col bg-surface-50">
                <div className="px-4 py-3 border-b border-surface-200 flex items-center justify-between">
                    <span className="text-xs font-semibold text-surface-500 uppercase tracking-wider">Channels</span>
                    <button onClick={() => setShowCreate(v => !v)}
                        className="p-1 rounded hover:bg-surface-200 text-surface-500 hover:text-surface-700 transition-colors">
                        <Plus size={14} />
                    </button>
                </div>

                {showCreate && (
                    <form onSubmit={handleCreateChannel} className="px-3 py-2 border-b border-surface-200 flex gap-2">
                        <input autoFocus value={newChannel} onChange={e => setNewChannel(e.target.value)}
                            placeholder="channel-name" className="flex-1 text-xs border border-surface-200 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-primary-300" />
                        <button type="submit" className="px-2 py-1 bg-primary-600 text-white rounded text-xs hover:bg-primary-700">Add</button>
                    </form>
                )}

                <div className="flex-1 overflow-y-auto py-1">
                    {channels.length === 0 ? (
                        <p className="px-4 py-6 text-xs text-surface-400 text-center">No channels yet. Create one!</p>
                    ) : (
                        channels.map((ch: any) => {
                            const chId = ch.$id || ch.id;
                            const isActive = chId === channelId;
                            return (
                                <a key={chId} href={`?channel=${encodeURIComponent(chId)}`}
                                    className={`flex items-center gap-2 px-4 py-2 text-sm transition-colors ${isActive ? 'bg-primary-50 text-primary-700 font-medium' : 'text-surface-600 hover:bg-surface-100'}`}>
                                    <Hash size={13} className="shrink-0" />
                                    <span className="truncate">{ch.name || ch.slug || chId}</span>
                                </a>
                            );
                        })
                    )}
                </div>
            </div>

            {/* Chat area */}
            <div className="flex-1 flex flex-col">
                {/* Header */}
                <div className="px-5 py-3 border-b border-surface-200 flex items-center gap-2">
                    {activeChannel ? (
                        <>
                            <Hash size={16} className="text-surface-500" />
                            <span className="font-semibold text-surface-900">{activeChannel.name || channelId}</span>
                            {activeChannel.description && (
                                <span className="text-sm text-surface-400 ml-2">— {activeChannel.description}</span>
                            )}
                        </>
                    ) : (
                        <span className="text-surface-400 text-sm">Select a channel to view messages</span>
                    )}
                </div>

                {/* Messages */}
                <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
                    {!channelId ? (
                        <div className="h-full flex items-center justify-center">
                            <EmptyState icon={<MessageSquare size={28} />} title="No channel selected" description="Pick a channel from the sidebar." />
                        </div>
                    ) : messages.length === 0 ? (
                        <div className="h-full flex items-center justify-center">
                            <EmptyState icon={<MessageSquare size={28} />} title="No messages yet" description="Be the first to say something!" />
                        </div>
                    ) : (
                        messages.map((msg: any, i: number) => {
                            const senderName = msg.sender?.name || msg.senderName || msg.senderEmail || msg.senderId || 'Unknown';
                            const msgInitials = senderName.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2) || '?';
                            const timestamp = msg.createdAt || msg.$createdAt;
                            return (
                                <div key={msg.id || msg.$id || i} className="flex items-start gap-3">
                                    {msg.sender?.profilePicture ? (
                                        <img src={msg.sender.profilePicture} alt={senderName} crossOrigin="anonymous"
                                            className="h-8 w-8 rounded-full object-cover shrink-0" />
                                    ) : (
                                        <div className="h-8 w-8 rounded-full bg-primary-100 text-primary-700 text-xs font-bold flex items-center justify-center shrink-0 uppercase">
                                            {msgInitials}
                                        </div>
                                    )}
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-baseline gap-2">
                                            <span className="text-xs font-semibold text-surface-900">{senderName}</span>
                                            {msg.sender?.departmentName && (
                                                <span className="text-[11px] text-surface-400">{msg.sender.departmentName}</span>
                                            )}
                                            {timestamp && (
                                                <span className="text-[11px] text-surface-400">{new Date(timestamp).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span>
                                            )}
                                        </div>
                                        <p className="text-sm text-surface-700 mt-0.5">{msg.body || msg.text || msg.content || ''}</p>
                                    </div>
                                </div>
                            );
                        })
                    )}
                    <div ref={messagesEndRef} />
                </div>

                {/* Read-only notice for TPO */}
                {channelId && (
                    <div className="px-5 py-3 border-t border-surface-200 bg-surface-50 text-xs text-surface-400 flex items-center gap-2">
                        <Users size={13} /> Admin view — messages are read-only. Students send messages via the student portal.
                    </div>
                )}
            </div>
        </div>
    );
}
