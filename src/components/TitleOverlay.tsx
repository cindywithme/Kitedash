import { HERO_ARTWORK_URL } from '../game/catalog';
import { countCollectedShards, countMedals } from '../game/storage';
import { SaveData } from '../game/types';
import { Volume2, VolumeX } from 'lucide-react';
import { formatNumber } from './Formatters';

interface TitleOverlayProps {
  save: SaveData;
  onPlayJourney: () => void;
  onPlayEndless: () => void;
  onOpenChapters: () => void;
  onOpenHangar: () => void;
  onOpenRecords: () => void;
  onOpenSettings: () => void;
  onToggleMute: () => void;
}

export function TitleOverlay({
  save,
  onPlayJourney,
  onPlayEndless,
  onOpenChapters,
  onOpenHangar,
  onOpenRecords,
  onOpenSettings,
  onToggleMute,
}: TitleOverlayProps) {
  const shards = countCollectedShards(save);
  const medals = countMedals(save);

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-5 sm:p-8 lg:p-10 pointer-events-none">
      {/* Subtle painterly poster backdrop softly blended over live sky canvas edges */}
      <img
        src={HERO_ARTWORK_URL}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="pointer-events-none fixed inset-0 -z-10 h-full w-full object-cover opacity-30 mix-blend-soft-light"
      />
      <div className="pointer-events-none fixed inset-0 -z-10 bg-gradient-to-b from-[#0E1B2B]/55 via-[#0E1B2B]/15 to-[#0E1B2B]/72" />

      {/* Top 3-zone bar */}
      <header className="pointer-events-auto flex items-center justify-between gap-6">
        <span className="font-display text-xl font-bold tracking-tight text-[#FBF6EC] whitespace-nowrap shrink-0">
          Kiteward
        </span>

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#FBF6EC]/85">
          <button
            onClick={onOpenChapters}
            className="hover:text-[#FFD166] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Chapters
          </button>
          <button
            onClick={onOpenHangar}
            className="hover:text-[#FFD166] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Hangar
          </button>
          <button
            onClick={onOpenRecords}
            className="hover:text-[#FFD166] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Records
          </button>
          <button
            onClick={onOpenSettings}
            className="hover:text-[#FFD166] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Settings
          </button>
        </nav>

        <button
          onClick={onToggleMute}
          aria-label={save.settings.muted ? 'Unmute audio' : 'Mute audio'}
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#FBF6EC]/25 bg-[#101C2B]/65 text-[#FBF6EC] hover:border-[#FFD166] hover:text-[#FFD166] transition-colors shrink-0 cursor-pointer"
        >
          {save.settings.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        </button>
      </header>

      {/* Center hero title anchored with breathing room over the live flying kite */}
      <main className="pointer-events-auto my-auto max-w-xl kw-animate-in">
        <p className="text-sm font-medium tracking-wide text-[#FFE6A6] drop-shadow-sm">
          Six painted skies · Endless wind
        </p>
        <h1 className="font-display mt-2 text-5xl sm:text-6xl lg:text-7xl font-bold leading-[1.02] tracking-tight text-[#FBF6EC] drop-shadow-[0_6px_28px_rgba(8,14,24,0.65)]">
          Ride the high wire of the sky.
        </h1>
        <p className="mt-4 max-w-md text-sm sm:text-base leading-relaxed text-[#FBF6EC]/85 drop-shadow-[0_2px_10px_rgba(8,14,24,0.7)]">
          Tether to brass anchors, release at the golden apex to surge, dive through timber seals, and chain lantern rings before the mist closes in.
        </p>

        <div className="mt-7 flex flex-wrap items-center gap-3">
          <button
            onClick={onPlayJourney}
            className="min-h-12 px-8 py-3 rounded-lg bg-[#DF4B3E] hover:bg-[#EE5B4D] active:scale-[0.98] text-[#FBF6EC] font-semibold text-base shadow-[0_10px_28px_rgba(223,75,62,0.38)] transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            Play
          </button>
          <button
            onClick={onPlayEndless}
            className="min-h-12 px-6 py-3 rounded-lg border border-[#FBF6EC]/35 bg-[#101C2B]/60 hover:bg-[#101C2B]/85 hover:border-[#FFD166] active:scale-[0.98] text-[#FBF6EC] font-medium text-base transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            Endless
          </button>
        </div>

        {/* Mobile navigation row */}
        <div className="mt-5 flex md:hidden flex-wrap items-center gap-x-5 gap-y-2 text-sm font-medium text-[#FBF6EC]/85">
          <button onClick={onOpenChapters} className="hover:text-[#FFD166] whitespace-nowrap cursor-pointer">
            Chapters
          </button>
          <button onClick={onOpenHangar} className="hover:text-[#FFD166] whitespace-nowrap cursor-pointer">
            Hangar
          </button>
          <button onClick={onOpenRecords} className="hover:text-[#FFD166] whitespace-nowrap cursor-pointer">
            Records
          </button>
          <button onClick={onOpenSettings} className="hover:text-[#FFD166] whitespace-nowrap cursor-pointer">
            Settings
          </button>
        </div>
      </main>

      {/* Quiet unboxed footer metadata & quick controls legend */}
      <footer className="pointer-events-auto flex flex-col sm:flex-row sm:items-end justify-between gap-3 text-xs sm:text-sm text-[#FBF6EC]/80">
        <div className="flex flex-wrap items-center gap-2 font-mono-num">
          <span>{formatNumber(save.notes)} Notes</span>
          <span aria-hidden="true">·</span>
          <span>{shards}/18 Shards</span>
          <span aria-hidden="true">·</span>
          <span>{medals.gold}/6 Gold</span>
          {save.endlessBestDistance > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>Best {save.endlessBestDistance}m</span>
            </>
          )}
        </div>
        <p className="text-xs text-[#FBF6EC]/70">
          Hold Click or Space to tether · Down / Right-Click to dive · Shift to dash
        </p>
      </footer>
    </div>
  );
}
