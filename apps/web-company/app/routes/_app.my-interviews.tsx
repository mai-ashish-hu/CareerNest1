import { Calendar, MessageSquare, Video } from 'lucide-react';
import { Card, EmptyState } from '@careernest/ui';
import type { LoaderFunctionArgs, MetaFunction } from '@remix-run/node';
import { json } from '@remix-run/node';
import { useLoaderData } from '@remix-run/react';
import { requireCompanyUserSession } from '~/utils/company.server';
import { api } from '@careernest/lib';

export const meta: MetaFunction = () => [{ title: 'My Interviews – Company – CareerNest' }];

export async function loader({ request }: LoaderFunctionArgs) {
    const { token } = await requireCompanyUserSession(request);
    const [workbench, due] = await Promise.all([
        api.interviewer.interviews(token).catch(() => ({ data: [] })),
        api.interviewer.feedbackDue(token).catch(() => ({ data: [] })),
    ]) as any[];
    return json({ workbench: workbench.data || [], due: due.data || [] });
}

export default function MyInterviewsPage() {
    const { workbench, due } = useLoaderData<typeof loader>() as any;
    return (
        <div className="space-y-5">
            <div>
                <h1 className="text-2xl font-bold text-surface-900">My Interviews</h1>
                <p className="text-sm text-surface-500">Prepare, join, evaluate, and submit feedback.</p>
            </div>
            <section className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                <Card className="p-4">
                    <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold"><Calendar className="h-4 w-4" /> Today and Upcoming</h2>
                    {workbench.length === 0 ? <p className="text-sm text-surface-500">No assigned interviews found.</p> : workbench.map((item: any) => (
                        <div key={item.$id} className="border-t border-surface-100 py-3 first:border-t-0">
                            <p className="text-sm font-medium">{item.roundName || item.evaluatorName || 'Interview'}</p>
                            <p className="text-xs text-surface-500">{item.status || 'pending'}</p>
                        </div>
                    ))}
                </Card>
                <Card className="p-4">
                    <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold"><MessageSquare className="h-4 w-4" /> Feedback Due</h2>
                    {due.length === 0 ? <EmptyState icon={<Video size={20} />} title="Queue clear" description="No feedback is currently due." /> : due.map((item: any) => (
                        <div key={item.$id} className="border-t border-surface-100 py-3 first:border-t-0">
                            <p className="text-sm font-medium">{item.evaluatorName || 'Scorecard'}</p>
                            <p className="text-xs text-surface-500">Round {item.roundId}</p>
                        </div>
                    ))}
                </Card>
            </section>
        </div>
    );
}
