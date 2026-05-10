import { Mic, MicOff, PhoneOff, ScreenShare, Video, VideoOff } from 'lucide-react';

export function RoomControls({ muted, cameraOff, onToggleMute, onToggleCamera, onLeave }: {
    muted: boolean;
    cameraOff: boolean;
    onToggleMute?: () => void;
    onToggleCamera?: () => void;
    onLeave?: () => void;
}) {
    return (
        <div className="flex flex-wrap items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/[0.06] p-2">
            <button type="button" onClick={onToggleMute} className="rounded-md bg-white/10 p-2 hover:bg-white/15" aria-label="Toggle microphone">
                {muted ? <MicOff size={18} /> : <Mic size={18} />}
            </button>
            <button type="button" onClick={onToggleCamera} className="rounded-md bg-white/10 p-2 hover:bg-white/15" aria-label="Toggle camera">
                {cameraOff ? <VideoOff size={18} /> : <Video size={18} />}
            </button>
            <button type="button" className="rounded-md bg-white/10 p-2 hover:bg-white/15" aria-label="Share screen">
                <ScreenShare size={18} />
            </button>
            <button type="button" onClick={onLeave} className="rounded-md bg-red-600 p-2 hover:bg-red-700" aria-label="Leave session">
                <PhoneOff size={18} />
            </button>
        </div>
    );
}
