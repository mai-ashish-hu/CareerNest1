import { CheckCircle2, MessageSquare } from 'lucide-react';
import { Card, EmptyState } from '@careernest/ui';
import type { LoaderFunctionArgs, MetaFunction } from '@remix-run/node';
import { json } from '@remix-run/node';
import { Form, useLoaderData } from '@remix-run/react';
import { requireCompanyUserSession } from '~/utils/company.server';
import { api } from '@careernest/lib';

export const meta: MetaFunction = () => [{ title: 'Feedback Due – Company – CareerNest' }];

export async function loader({ request }: LoaderFunctionArgs) {
    const { token } = await requireCompanyUserSession(request);
    const due = await api.interviewFeedback.due(token).catch(() => ({ data: [] })) as any;
    return json({ due: due.data || [] });
}

export default function FeedbackDuePage() {
    const { due } = useLoaderData<typeof loader>() as any;
    return (
        <div className="space-y-5">
            <div>
                <h1 className="text-2xl font-bold text-surface-900">Feedback Due</h1>
                <p className="text-sm text-surface-500">Draft scorecards and pending evaluator submissions.</p>
            </div>
            <div className="space-y-3">
                {due.map((item: any) => (
                    <Card key={item.$id} className="p-4">
                        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                            <div>
                                <p className="text-sm font-semibold">{item.evaluatorName || 'Evaluator'}</p>
                                <p className="text-xs text-surface-500">Round {item.roundId} · {item.status}</p>
                            </div>
                            <Form method="post" action={`/api/v1/interview-feedback/${item.$id}/submit`}>
                                <button type="submit" className="inline-flex items-center rounded-md bg-primary-600 px-3 py-2 text-xs font-medium text-white">
                                    <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> Submit
                                </button>
                            </Form>
                        </div>
                    </Card>
                ))}
                {due.length === 0 && <EmptyState icon={<MessageSquare size={24} />} title="No feedback due" description="All assigned scorecards are clear." />}
            </div>
        </div>
    );
}
