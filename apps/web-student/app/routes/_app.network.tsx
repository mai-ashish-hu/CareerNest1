import type { StudentDirectoryItem } from '@careernest/shared';
import { useEffect, useState } from 'react';
import { Badge, Button, EmptyState } from '@careernest/ui';
import { ArrowRight, MapPin, Search, Users } from 'lucide-react';
import type { LoaderFunctionArgs, MetaFunction } from '@remix-run/node';
import { json } from '@remix-run/node';
import { Form, Link, useLoaderData } from '@remix-run/react';
import { api } from '@careernest/lib';
import { requireUserSession } from '~/auth.server';
import { getProfileInitials } from '~/utils/student-profile';

type NetworkStudent = StudentDirectoryItem;

export const meta: MetaFunction = () => [{ title: 'Network – Student – CareerNest' }];

export async function loader({ request }: LoaderFunctionArgs) {
    const { token } = await requireUserSession(request);
    const url = new URL(request.url);
    const q = (url.searchParams.get('q') || '').trim();
    const page = url.searchParams.get('page') || '1';

    if (!q) {
        return json({
            students: [],
            total: 0,
            page: 1,
            limit: 12,
            query: '',
            hasSearch: false,
            error: '',
        });
    }

    const params = new URLSearchParams({ q, page, limit: '12' });

    try {
        const response = await api.students.searchDirectory(token, params.toString()) as {
            data: StudentDirectoryItem[];
            total: number;
            limit: number;
            page: number;
        };
        return json({
            students: response.data || [],
            total: response.total || 0,
            page: Number(response.page || page),
            limit: Number(response.limit || 12),
            query: q,
            hasSearch: true,
            error: '',
        });
    } catch {
        return json({
            students: [],
            total: 0,
            page: 1,
            limit: 12,
            query: q,
            hasSearch: true,
            error: 'Search is unavailable right now. Please try again.',
        });
    }
}

function DirectoryAvatar({ student }: { student: StudentDirectoryItem }) {
    const [hasImageError, setHasImageError] = useState(false);

    useEffect(() => {
        setHasImageError(false);
    }, [student.profilePicture]);

    if (student.profilePicture && !hasImageError) {
        return (
            <img
                src={student.profilePicture}
                alt={student.name}
                crossOrigin="anonymous"
                onError={() => setHasImageError(true)}
                className="h-10 w-10 rounded-lg object-cover"
            />
        );
    }

    return (
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-surface-100 text-sm font-medium text-surface-600">
            {getProfileInitials(student.name)}
        </div>
    );
}

export default function StudentNetwork() {
    const { students, total, page, limit, query, hasSearch, error } = useLoaderData<typeof loader>() as {
        students: NetworkStudent[];
        total: number;
        page: number;
        limit: number;
        query: string;
        hasSearch: boolean;
        error: string;
    };
    const totalPages = Math.max(1, Math.ceil(total / limit));

    return (
        <div className="space-y-6 animate-fade-in">
            {/* Search */}
            <div className="rounded-lg border border-surface-200 bg-white p-4">
                <Form method="get" className="flex flex-col gap-3 sm:flex-row sm:items-end">
                    <div className="flex-1">
                        <label htmlFor="network-search" className="form-label">Search students</label>
                        <div className="relative">
                            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-surface-400" />
                            <input
                                id="network-search"
                                name="q"
                                defaultValue={query}
                                placeholder="Search by name or ID..."
                                className="form-input pl-9"
                            />
                        </div>
                    </div>
                    <Button type="submit">
                        <Search size={16} />
                        Search
                    </Button>
                </Form>
            </div>

            {/* Results count */}
            {hasSearch && !error && (
                <div className="flex items-center justify-between">
                    <p className="text-sm text-surface-500">
                        {total} student{total !== 1 ? 's' : ''} found
                    </p>
                </div>
            )}

            {!hasSearch ? (
                <div className="rounded-lg border border-surface-200 bg-white">
                    <EmptyState
                        icon={<Search size={20} />}
                        title="Search for students"
                        description="Enter a name or student ID to find peers in your campus."
                    />
                </div>
            ) : error ? (
                <div className="rounded-lg border border-surface-200 bg-white">
                    <EmptyState
                        icon={<Users size={20} />}
                        title="Search unavailable"
                        description={error}
                    />
                </div>
            ) : students.length > 0 ? (
                <>
                    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                        {students.map((student) => (
                            <div key={student.studentId} className="rounded-lg border border-surface-200 bg-white p-4">
                                <div className="flex items-start gap-3">
                                    <DirectoryAvatar student={student} />
                                    <div className="min-w-0 flex-1">
                                        <h3 className="text-sm font-semibold text-surface-900 truncate">{student.name}</h3>
                                        {student.headline && (
                                            <p className="text-xs text-surface-500 truncate">{student.headline}</p>
                                        )}
                                        <p className="text-xs text-surface-400 mt-0.5">
                                            {student.departmentName}
                                            {student.currentYear ? ` · ${student.currentYear}` : ''}
                                        </p>
                                    </div>
                                    <Badge>{student.skills.length} skills</Badge>
                                </div>

                                {student.about && (
                                    <p className="mt-3 text-sm text-surface-500 line-clamp-2">{student.about}</p>
                                )}

                                <div className="mt-3 flex flex-wrap gap-1.5">
                                    {student.skills.slice(0, 4).map((skill) => (
                                        <span
                                            key={skill}
                                            className="rounded bg-surface-100 px-2 py-0.5 text-xs text-surface-600"
                                        >
                                            {skill}
                                        </span>
                                    ))}
                                    {student.skills.length > 4 && (
                                        <span className="rounded bg-primary-50 px-2 py-0.5 text-xs font-medium text-primary-700">
                                            +{student.skills.length - 4}
                                        </span>
                                    )}
                                </div>

                                <div className="mt-3 pt-3 border-t border-surface-100 flex items-center justify-between text-xs text-surface-400">
                                    <div className="flex items-center gap-3">
                                        <span>{student.achievementsCount} achievements</span>
                                        <span>{student.projectsCount} projects</span>
                                    </div>
                                    <Link
                                        to={`/viewprofile?sid=${student.studentId}`}
                                        prefetch="intent"
                                        className="font-medium text-primary-600 hover:text-primary-700 flex items-center gap-1"
                                    >
                                        View Profile <ArrowRight size={12} />
                                    </Link>
                                </div>
                            </div>
                        ))}
                    </div>

                    {totalPages > 1 && (
                        <div className="flex items-center justify-between rounded-lg border border-surface-200 bg-white px-4 py-3">
                            <p className="text-sm text-surface-500">
                                Page {page} of {totalPages}
                            </p>
                            <div className="flex items-center gap-2">
                                {page > 1 && (
                                    <Link
                                        to={`?${new URLSearchParams({ q: query, page: String(page - 1) }).toString()}`}
                                        prefetch="intent"
                                        className="rounded-md border border-surface-200 px-3 py-1.5 text-sm font-medium text-surface-600 hover:bg-surface-50"
                                    >
                                        Previous
                                    </Link>
                                )}
                                {page < totalPages && (
                                    <Link
                                        to={`?${new URLSearchParams({ q: query, page: String(page + 1) }).toString()}`}
                                        prefetch="intent"
                                        className="rounded-md border border-surface-200 px-3 py-1.5 text-sm font-medium text-surface-600 hover:bg-surface-50"
                                    >
                                        Next
                                    </Link>
                                )}
                            </div>
                        </div>
                    )}
                </>
            ) : (
                <div className="rounded-lg border border-surface-200 bg-white">
                    <EmptyState
                        icon={<Users size={20} />}
                        title="No students found"
                        description={query ? 'Try a different search term.' : 'Students will appear here once profiles are ready.'}
                    />
                </div>
            )}
        </div>
    );
}
