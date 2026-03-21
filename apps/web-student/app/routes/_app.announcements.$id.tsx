import { ArrowLeft, Clock, Megaphone } from 'lucide-react';
import { Card } from '@careernest/ui';
import type { MetaFunction, LoaderFunctionArgs } from '@remix-run/node';
import { json, redirect } from '@remix-run/node';
import { useLoaderData, Link } from '@remix-run/react';
import { requireUserSession } from '~/auth.server';
import { api, withBasePath } from '@careernest/lib';

export const meta: MetaFunction<typeof loader> = ({ data }) => [
    { title: `${(data as any)?.announcement?.title || 'Announcement'} – CareerNest` },
];

export async function loader({ request, params }: LoaderFunctionArgs) {
    const { token } = await requireUserSession(request);
    const id = params.id!;

    let announcement: any = null;
    try {
        const res = await api.announcements.getById(token, id) as any;
        announcement = res.data || res;
    } catch {
        throw redirect(withBasePath('/announcements'));
    }

    return json({ announcement });
}

export default function AnnouncementDetail() {
    const { announcement } = useLoaderData<typeof loader>() as { announcement: any };

    return (
        <div className="mx-auto max-w-2xl space-y-4 animate-fade-in">
            <Link
                to="/announcements"
                className="inline-flex items-center gap-2 text-sm font-medium text-surface-500 hover:text-surface-700 transition-colors"
            >
                <ArrowLeft size={16} />
                Back to Announcements
            </Link>

            <Card className="border border-surface-200 !p-6 space-y-4">
                <div className="flex items-start gap-4">
                    <div className="p-3 rounded-xl bg-primary-50 text-primary-500 flex-shrink-0">
                        <Megaphone size={22} />
                    </div>
                    <div className="flex-1 min-w-0">
                        <h1 className="text-xl font-bold text-surface-900 leading-snug">
                            {announcement?.title}
                        </h1>
                        {announcement?.$createdAt && (
                            <p className="flex items-center gap-1.5 text-xs text-surface-400 mt-1">
                                <Clock size={12} />
                                {new Date(announcement.$createdAt).toLocaleDateString('en-IN', {
                                    day: 'numeric', month: 'long', year: 'numeric',
                                })}
                            </p>
                        )}
                    </div>
                </div>

                <hr className="border-surface-100" />

                <p className="text-sm text-surface-700 leading-7 whitespace-pre-wrap">
                    {announcement?.body}
                </p>
            </Card>
        </div>
    );
}
