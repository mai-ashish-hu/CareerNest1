import type { RoomParticipant } from './ParticipantGrid';

export function ParticipantTile({ participant }: { participant: RoomParticipant }) {
    return (
        <div className="flex aspect-video min-h-[180px] flex-col justify-between rounded-lg border border-white/10 bg-white/[0.06] p-4">
            <div className="flex items-center justify-between gap-2 text-xs text-white/60">
                <span className="truncate capitalize">{participant.role.replace('_', ' ')}</span>
                {participant.attendanceStatus && <span className="capitalize">{participant.attendanceStatus.replace('_', ' ')}</span>}
            </div>
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-white/10 text-xl font-semibold">
                {participant.displayName.slice(0, 1).toUpperCase()}
            </div>
            <p className="truncate text-center text-sm font-medium">{participant.displayName}</p>
        </div>
    );
}
