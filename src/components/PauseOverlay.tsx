import { RotateCcw, Volume2, VolumeX } from 'lucide-react';

interface PauseOverlayProps {
  chapterTitle: string;
  muted: boolean;
  onResume: () => void;
  onRestart: () => void;
  onOpenChapters: () => void;
  onReturnTitle: () => void;
  onToggleMute: () => void;
}

export function PauseOverlay({
  chapterTitle,
  muted,
  onResume,
  onRestart,
  onOpenChapters,
  onReturnTitle,
  onToggleMute,
}: PauseOverlayProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 kw-scrim">
      <div className="kw-panel kw-animate-in w-full max-w-sm rounded-2xl p-6 sm:p-8 text-center">
        <p className="text-xs font-medium text-[#FFD166]">{chapterTitle}</p>
        <h2 className="font-display mt-1 text-3xl font-bold text-[#FBF6EC]">Paused</h2>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            onClick={onResume}
            className="min-h-11 w-full rounded-lg bg-[#DF4B3E] hover:bg-[#EE5B4D] text-[#FBF6EC] font-semibold transition-colors cursor-pointer"
          >
            Resume
          </button>
          <button
            onClick={onRestart}
            className="min-h-11 w-full rounded-lg border border-[#FBF6EC]/25 hover:border-[#FFD166] text-[#FBF6EC] font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            Restart
          </button>
          <div className="mt-1 grid grid-cols-2 gap-2.5">
            <button
              onClick={onOpenChapters}
              className="min-h-10 rounded-lg border border-[#FBF6EC]/20 hover:bg-[#FBF6EC]/10 text-sm text-[#FBF6EC]/90 transition-colors cursor-pointer"
            >
              Chapters
            </button>
            <button
              onClick={onReturnTitle}
              className="min-h-10 rounded-lg border border-[#FBF6EC]/20 hover:bg-[#FBF6EC]/10 text-sm text-[#FBF6EC]/90 transition-colors cursor-pointer"
            >
              Main Menu
            </button>
          </div>
          <button
            onClick={onToggleMute}
            className="mt-2 inline-flex items-center justify-center gap-2 text-xs text-[#FBF6EC]/75 hover:text-[#FFD166] transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            <span>{muted ? 'Unmute audio' : 'Mute audio'}</span>
          </button>
        </div>

        <p className="mt-5 text-[11px] text-[#FBF6EC]/50">
          Esc / P to resume · R to restart
        </p>
      </div>
    </div>
  );
}
