import { useEffect, useRef, useState } from 'react';
import type { CampusChatChannel, CampusChatMessage } from '@careernest/shared';
import { Badge, Button, EmptyState } from '@careernest/ui';
import { ChevronDown, MessageSquareMore, RefreshCw, Search, Send } from 'lucide-react';
import type { ActionFunctionArgs, LoaderFunctionArgs, MetaFunction } from '@remix-run/node';
import { json, redirect } from '@remix-run/node';
import {
    Form,
    Link,
    useActionData,
    useLoaderData,
    useNavigation,
    useRevalidator,
} from '@remix-run/react';
import { api, ApiClientError } from '@careernest/lib';
import { requireUserSession } from '~/auth.server';
import { getProfileInitials, normalizeProfilePictureUrl } from '~/utils/student-profile';

export const meta: MetaFunction = () => [{ title: 'Chat – Student – CareerNest' }];

type ActionData = { error?: string };

export async function loader({ request }: LoaderFunctionArgs) {
    const { token } = await requireUserSession(request);
    const url = new URL(request.url);

    try {
        const channelsRes = await api.campusChat.listChannels(token) as { data: CampusChatChannel[] };
        const channels = channelsRes.data || [];
        const requestedChannelId = url.searchParams.get('channelId') || '';
        const selectedChannelId = channels.find((channel) => channel.id === requestedChannelId)?.id
            || channels[0]?.id
            || '';

        const messagesRes = selectedChannelId
            ? await api.campusChat.listMessages(token, selectedChannelId) as { data: CampusChatMessage[] }
            : { data: [] as CampusChatMessage[] };

        return json({
            channels,
            selectedChannelId,
            messages: messagesRes.data || [],
        });
    } catch {
        return json({
            channels: [],
            selectedChannelId: '',
            messages: [],
        });
    }
}

export async function action({ request }: ActionFunctionArgs) {
    const { token } = await requireUserSession(request);
    const formData = await request.formData();
    const channelId = String(formData.get('channelId') || '');
    const body = String(formData.get('body') || '').trim();

    if (!channelId || !body) {
        return json<ActionData>({ error: 'Select a channel and enter a message.' }, { status: 400 });
    }

    try {
        await api.campusChat.sendMessage(token, { channelId, body });
        return redirect(`/chat?channelId=${encodeURIComponent(channelId)}`);
    } catch (error) {
        const message = error instanceof ApiClientError ? error.message : 'Unable to send message right now.';
        return json<ActionData>({ error: message }, { status: 400 });
    }
}

function ChatAvatar({ message }: { message: CampusChatMessage }) {
    const profilePicture = normalizeProfilePictureUrl(message.sender.profilePicture);
    const [hasImageError, setHasImageError] = useState(false);

    useEffect(() => {
        setHasImageError(false);
    }, [profilePicture]);

    if (profilePicture && !hasImageError) {
        return (
            <img
                src={profilePicture}
                alt={message.sender.name}
                onError={() => setHasImageError(true)}
                className="h-8 w-8 rounded-md object-cover"
            />
        );
    }

    return (
        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-surface-100 text-xs font-medium text-surface-600">
            {getProfileInitials(message.sender.name)}
        </div>
    );
}

function renderLinkedMessage(body: string) {
    return body.split('\n').map((line, lineIndex) => {
        const parts = line.split(/(https?:\/\/[^\s]+)/g);
        return (
            <span key={`${line}-${lineIndex}`}>
                {parts.map((part, partIndex) => (
                    /^https?:\/\//i.test(part) ? (
                        <a
                            key={`${part}-${partIndex}`}
                            href={part}
                            target="_blank"
                            rel="noreferrer"
                            className="underline underline-offset-2 hover:opacity-80"
                        >
                            {part}
                        </a>
                    ) : (
                        <span key={`${part}-${partIndex}`}>{part}</span>
                    )
                ))}
                {lineIndex < body.split('\n').length - 1 ? <br /> : null}
            </span>
        );
    });
}

export default function CampusChat() {
    const { channels, selectedChannelId, messages } = useLoaderData<typeof loader>() as {
        channels: CampusChatChannel[];
        selectedChannelId: string;
        messages: CampusChatMessage[];
    };
    const actionData = useActionData<typeof action>() as ActionData | undefined;
    const navigation = useNavigation();
    const revalidator = useRevalidator();
    const selectedChannel = channels.find((channel) => channel.id === selectedChannelId) || null;
    const isReadOnly = selectedChannel?.slug === 'courses';
    const isSubmitting = navigation.state === 'submitting';
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const messageListRef = useRef<HTMLDivElement>(null);
    const formRef = useRef<HTMLFormElement>(null);
    const prevNavState = useRef(navigation.state);
    const [courseSearch, setCourseSearch] = useState('');

    const visibleMessages = isReadOnly && courseSearch.trim()
        ? messages.filter((message) =>
            message.body.toLowerCase().includes(courseSearch.trim().toLowerCase())
        )
        : messages;

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages.length, selectedChannelId]);

    useEffect(() => {
        if (prevNavState.current === 'submitting' && navigation.state !== 'submitting') {
            formRef.current?.reset();
        }
        prevNavState.current = navigation.state;
    }, [navigation.state]);

    useEffect(() => {
        if (!selectedChannelId) return;
        const interval = window.setInterval(() => {
            if (revalidator.state === 'idle') {
                revalidator.revalidate();
            }
        }, 15000);
        return () => window.clearInterval(interval);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedChannelId]);


    if (channels.length === 0) {
        return (
            <div className="rounded-lg border border-surface-200 bg-white">
                <EmptyState
                    icon={<MessageSquareMore size={20} />}
                    title="Chat not available"
                    description="No chat channels have been set up yet."
                />
            </div>
        );
    }

    return (
        <div className="animate-fade-in grid gap-4 xl:grid-cols-[240px_minmax(0,1fr)] h-[calc(100vh-8rem)]">
            {/* Channel List */}
            <div className="rounded-lg border border-surface-200 bg-white overflow-hidden flex flex-col">
                <div className="flex items-center justify-between border-b border-surface-200 px-3 py-2.5">
                    <h2 className="text-sm font-semibold text-surface-900">Channels</h2>
                    <button
                        type="button"
                        onClick={() => revalidator.revalidate()}
                        className="rounded-md p-1 text-surface-400 hover:bg-surface-100 hover:text-surface-700"
                    >
                        <RefreshCw size={14} />
                    </button>
                </div>
                <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5">
                    {channels.map((channel) => (
                        <Link
                            key={channel.id}
                            to={`/chat?channelId=${channel.id}`}
                            className={`block rounded-md px-3 py-2 transition-colors ${
                                channel.id === selectedChannelId
                                    ? 'bg-primary-50 text-primary-700'
                                    : 'text-surface-600 hover:bg-surface-50'
                            }`}
                        >
                            <p className="text-sm font-medium">{channel.name}</p>
                            {channel.description && (
                                <p className="text-xs text-surface-400 truncate mt-0.5">{channel.description}</p>
                            )}
                        </Link>
                    ))}
                </div>
            </div>

            {/* Chat Area */}
            <div className="rounded-lg border border-surface-200 bg-white overflow-hidden flex flex-col">
                {/* Channel Header */}
                <div className="border-b border-surface-200 px-4 py-3 flex items-center justify-between">
                    <div>
                        <h2 className="text-sm font-semibold text-surface-900">
                            {selectedChannel?.name || 'Select a channel'}
                        </h2>
                        {selectedChannel?.description && (
                            <p className="text-xs text-surface-400 mt-0.5">{selectedChannel.description}</p>
                        )}
                    </div>
                    <Badge>{visibleMessages.length} messages</Badge>
                </div>

                {isReadOnly && (
                    <div className="px-4 py-2.5 border-b border-surface-100 bg-white">
                        <div className="relative">
                            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-surface-400" />
                            <input
                                type="text"
                                value={courseSearch}
                                onChange={(event) => setCourseSearch(event.target.value)}
                                placeholder="Search courses by keyword..."
                                className="w-full rounded-lg border border-surface-200 bg-surface-50 py-2 pl-9 pr-3 text-sm outline-none focus:border-primary-300 focus:ring-2 focus:ring-primary-100"
                            />
                        </div>
                    </div>
                )}

                {/* Messages */}
                <div className="relative flex-1 bg-surface-50 min-h-0">
                    <div ref={messageListRef} className="h-full overflow-y-auto px-4 py-4 space-y-3 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-surface-300 [&::-webkit-scrollbar-track]:bg-transparent">
                    {visibleMessages.length > 0 ? (
                        visibleMessages.map((message) => (
                            <div
                                key={message.id}
                                className={`flex gap-2.5 ${message.mine ? 'justify-end' : 'justify-start'}`}
                            >
                                {!message.mine && <ChatAvatar message={message} />}
                                <div
                                    className={`max-w-[80%] sm:max-w-md rounded-lg px-3 py-2 ${
                                        message.mine
                                            ? 'bg-primary-600 text-white'
                                            : 'bg-white border border-surface-200 text-surface-700'
                                    }`}
                                >
                                    <div className="flex items-center gap-2 text-xs opacity-70">
                                        <span className="font-medium">
                                            {message.mine ? 'You' : message.sender.name}
                                        </span>
                                        <span>
                                            {new Date(message.createdAt).toLocaleTimeString('en-IN', {
                                                hour: '2-digit',
                                                minute: '2-digit',
                                            })}
                                        </span>
                                    </div>
                                    <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed">
                                        {renderLinkedMessage(message.body)}
                                    </p>
                                </div>
                                {message.mine && <ChatAvatar message={message} />}
                            </div>
                        ))
                    ) : (
                        <EmptyState
                            icon={<MessageSquareMore size={20} />}
                            title={isReadOnly && courseSearch ? 'No matching courses' : 'No messages yet'}
                            description={isReadOnly && courseSearch ? 'Try a different keyword.' : 'Start the conversation.'}
                        />
                    )}
                    <div ref={messagesEndRef} />
                    </div>
                    <button
                        type="button"
                        onClick={scrollToBottom}
                        className="absolute bottom-4 right-4 w-8 h-8 rounded-full bg-primary-600 flex items-center justify-center text-white shadow-lg hover:bg-primary-700 transition-colors"
                        title="Scroll to bottom"
                    >
                        <ChevronDown size={16} />
                    </button>
                </div>

                {/* Message Input — hidden for read-only channels (e.g. Courses) */}
                {!isReadOnly && (
                    <div className="border-t border-surface-200 px-4 py-3">
                        {actionData?.error && (
                            <div className="mb-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                                {actionData.error}
                            </div>
                        )}

                        <Form ref={formRef} method="post" className="flex items-end gap-2">
                            <input type="hidden" name="channelId" value={selectedChannelId} />
                            <textarea
                                name="body"
                                rows={1}
                                className="form-input flex-1 min-h-[40px] max-h-24 resize-none"
                                placeholder="Type a message..."
                                disabled={!selectedChannelId || isSubmitting}
                            />
                            <Button type="submit" disabled={!selectedChannelId || isSubmitting} size="sm">
                                <Send size={14} />
                            </Button>
                        </Form>
                    </div>
                )}
            </div>
        </div>
    );
}
