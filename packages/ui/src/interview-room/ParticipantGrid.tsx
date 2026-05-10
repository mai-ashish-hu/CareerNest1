import { ParticipantTile } from './ParticipantTile';

export interface RoomParticipant {
    participantId?: string;
    displayName: string;
    role: string;
    attendanceStatus?: string;
}

export function ParticipantGrid({ participants }: { participants: RoomParticipant[] }) {
    const roster = participants.length > 0 ? participants : [{ displayName: 'Waiting for participants', role: 'session' }];
    return (
        <div className="grid h-full min-h-[420px] grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {roster.map((participant, index) => (
                <ParticipantTile key={participant.participantId || `${participant.displayName}-${index}`} participant={participant} />
            ))}
        </div>
    );
}
