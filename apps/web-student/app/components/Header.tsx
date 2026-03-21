import { Form, useLocation } from '@remix-run/react';
import { Bell, LogOut, Menu } from 'lucide-react';
import { useEffect, useState } from 'react';
import { normalizeProfilePictureUrl } from '~/utils/student-profile';

function getPageTitle(pathname: string): string {
    if (pathname.startsWith('/profile')) return 'Profile';
    if (pathname.startsWith('/network')) return 'Network';
    if (pathname.startsWith('/chat')) return 'Chat';
    if (pathname.startsWith('/drives')) return 'Drives';
    if (pathname.startsWith('/applications')) return 'Applications';
    if (pathname.startsWith('/courses')) return 'Courses';
    if (pathname.startsWith('/interviews')) return 'Interviews';
    if (pathname.startsWith('/announcements')) return 'Announcements';
    if (pathname.startsWith('/settings')) return 'Settings';
    return 'Dashboard';
}

export function Header({
    userName,
    userRole,
    profilePicture,
    completionScore,
    currentYear,
    onMenuToggle,
}: {
    userName: string;
    userRole: string;
    profilePicture?: string;
    completionScore?: number;
    currentYear?: string;
    onMenuToggle: () => void;
}) {
    const location = useLocation();
    const [hasImageError, setHasImageError] = useState(false);
    const pageTitle = getPageTitle(location.pathname);
    const normalizedProfilePicture = normalizeProfilePictureUrl(profilePicture);

    useEffect(() => {
        setHasImageError(false);
    }, [normalizedProfilePicture]);

    return (
        <header className="sticky top-0 z-30 border-b border-surface-200 bg-white">
            <div className="flex items-center justify-between gap-4 px-4 py-3 sm:px-6">
                <div className="flex items-center gap-3">
                    <button
                        onClick={onMenuToggle}
                        className="rounded-md p-1.5 text-surface-500 hover:bg-surface-100 hover:text-surface-700 lg:hidden"
                        aria-label="Toggle menu"
                    >
                        <Menu size={20} />
                    </button>
                    <h1 className="text-lg font-semibold text-surface-900">{pageTitle}</h1>
                </div>

                <div className="flex items-center gap-2">
                    <button className="relative rounded-md p-1.5 text-surface-400 hover:bg-surface-100 hover:text-surface-700">
                        <Bell size={18} />
                        <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-red-500" />
                    </button>

                    <div className="flex items-center gap-2 rounded-md px-2 py-1.5">
                        {normalizedProfilePicture && !hasImageError ? (
                            <img
                                src={normalizedProfilePicture}
                                alt={userName}
                                crossOrigin="anonymous"
                                onError={() => setHasImageError(true)}
                                className="h-7 w-7 rounded-md object-cover"
                            />
                        ) : (
                            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary-600 text-xs font-medium text-white">
                                {userName.charAt(0).toUpperCase()}
                            </div>
                        )}
                        <span className="hidden text-sm font-medium text-surface-700 sm:block">{userName}</span>
                    </div>

                    <Form method="post" action="/logout">
                        <button
                            type="submit"
                            className="rounded-md p-1.5 text-surface-400 hover:bg-surface-100 hover:text-red-600"
                            title="Logout"
                        >
                            <LogOut size={18} />
                        </button>
                    </Form>
                </div>
            </div>
        </header>
    );
}
