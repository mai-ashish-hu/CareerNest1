export function WaitingRoom({ scheduledAt, canJoin }: { scheduledAt?: string; canJoin?: boolean }) {
    return (
        <div className="flex min-h-[360px] flex-col items-center justify-center rounded-lg border border-dashed border-white/15 bg-white/[0.03] p-6 text-center">
            <h2 className="text-lg font-semibold">{canJoin ? 'Ready to join' : 'Waiting room'}</h2>
            {scheduledAt && <p className="mt-2 text-sm text-white/60">Scheduled for {new Date(scheduledAt).toLocaleString()}</p>}
        </div>
    );
}
