import type { ReactNode } from 'react';

export function InterviewRoomShell({ title, status, sidebar, children }: { title: string; status: string; sidebar?: ReactNode; children: ReactNode }) {
    return (
        <div className="min-h-screen bg-surface-950 text-white">
            <header className="flex items-center justify-between gap-4 border-b border-white/10 px-4 py-3">
                <div className="min-w-0">
                    <h1 className="truncate text-sm font-semibold">{title}</h1>
                    <p className="text-xs text-white/60">{status}</p>
                </div>
            </header>
            <main className="grid min-h-[calc(100vh-57px)] grid-cols-1 lg:grid-cols-[1fr_360px]">
                <section className="min-w-0 p-3">{children}</section>
                {sidebar && <aside className="border-t border-white/10 bg-white/[0.03] p-3 lg:border-l lg:border-t-0">{sidebar}</aside>}
            </main>
        </div>
    );
}
