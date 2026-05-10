import type { ReactNode } from 'react';

export function FeedbackPanel({ title = 'Feedback', children }: { title?: string; children?: ReactNode }) {
    return (
        <section className="rounded-lg border border-white/10 bg-white/[0.06] p-3">
            <h2 className="mb-3 text-sm font-semibold">{title}</h2>
            {children || <p className="text-sm text-white/60">Feedback draft will appear here when enabled.</p>}
        </section>
    );
}
