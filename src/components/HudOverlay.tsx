import { HudSnapshot } from '../game/types';
import { Diamond, Feather, Pause, Volume2, VolumeX, Wind } from 'lucide-react';
import { formatNumber, formatTime } from './Formatters';

interface HudOverlayProps {
  hud: HudSnapshot;
  showHint: boolean;
  onPause: () => void;
  onToggleMute: () => void;
}

export function HudOverlay({ hud, showHint, onPause, onToggleMute }: HudOverlayProps) {
  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-4 sm:p-6">
      {/* Top edge unobtrusive HUD */}
      <div className="flex items-start justify-between gap-4">
        {/* Left: Score, Combo, Integrity, Dash */}
        <div className="flex flex-col gap-2">
          <div className="flex items-baseline gap-3 text-[#FBF6EC] drop-shadow-[0_2px_10px_rgba(8,14,24,0.85)]">
            <span className="font-mono-num text-2xl sm:text-3xl font-semibold tracking-tight">
              {formatNumber(hud.score)}
            </span>
            {hud.combo > 1 && (
              <span className="font-mono-num text-sm sm:text-base font-semibold text-[#FFD166]">
                ×{hud.combo}
              </span>
            )}
          </div>

          <div className="flex items-center gap-4 text-xs text-[#FBF6EC]/90 drop-shadow-[0_1px_6px_rgba(8,14,24,0.9)]">
            {/* Wing Integrity feathers (non-hue-only icon + count) */}
            <div className="flex items-center gap-1" aria-label={`Wing integrity ${hud.integrity} of ${hud.maxIntegrity}`}>
              {Array.from({ length: hud.maxIntegrity }).map((_, i) => (
                <Feather
                  key={i}
                  className={`h-4 w-4 transition-opacity ${
                    i < hud.integrity ? 'text-[#FBF6EC] opacity-100' : 'text-[#FBF6EC]/25 opacity-60'
                  }`}
                />
              ))}
            </div>

            <span aria-hidden="true" className="text-[#FBF6EC]/40">·</span>

            {/* Gale Dash charges */}
            <div className="flex items-center gap-1.5" aria-label={`Gale dash charges ${hud.dashCharges} of ${hud.dashMaxCharges}`}>
              <Wind className="h-3.5 w-3.5 text-[#9EE6EC]" />
              <div className="flex items-center gap-1">
                {Array.from({ length: hud.dashMaxCharges }).map((_, i) => {
                  const full = i < hud.dashCharges;
                  const recharging = i === hud.dashCharges;
                  return (
                    <span
                      key={i}
                      className="relative h-1.5 w-5 overflow-hidden rounded-full bg-[#FBF6EC]/20"
                    >
                      <span
                        className="absolute inset-y-0 left-0 bg-[#9EE6EC] transition-all duration-75"
                        style={{
                          width: full
                            ? '100%'
                            : recharging
                              ? `${Math.round(hud.dashRechargeRatio * 100)}%`
                              : '0%',
                        }}
                      />
                    </span>
                  );
                })}
              </div>
            </div>

            {hud.mode === 'CHAPTER' && (
              <>
                <span aria-hidden="true" className="text-[#FBF6EC]/40 hidden sm:inline">·</span>
                <div className="hidden sm:flex items-center gap-1" aria-label="Sun shards collected">
                  {hud.shardsCollected.map((got, idx) => (
                    <Diamond
                      key={idx}
                      className={`h-3.5 w-3.5 ${
                        got ? 'fill-[#FFD166] text-[#FFD166]' : 'text-[#FBF6EC]/35'
                      }`}
                    />
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Center progress rail for Chapters */}
        {hud.mode === 'CHAPTER' ? (
          <div className="hidden md:flex flex-col items-center gap-1.5 pt-1 min-w-[210px] drop-shadow-[0_1px_6px_rgba(8,14,24,0.85)]">
            <div className="flex w-full items-center justify-between text-xs text-[#FBF6EC]/85">
              <span className="font-medium truncate max-w-[140px]">{hud.chapterTitle}</span>
              <span className="font-mono-num">{hud.distance}m / {hud.targetDistance}m</span>
            </div>
            <div className="relative h-1 w-full rounded-full bg-[#FBF6EC]/20 overflow-hidden">
              <div
                className="h-full bg-[#FFD166] transition-[width] duration-75"
                style={{ width: `${Math.round(hud.progressRatio * 100)}%` }}
              />
            </div>
          </div>
        ) : (
          <div className="hidden md:flex items-center gap-2 pt-1 text-xs text-[#FBF6EC]/85 drop-shadow-[0_1px_6px_rgba(8,14,24,0.85)]">
            <span className="font-medium">{hud.biomeName}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num">{hud.distance}m</span>
          </div>
        )}

        {/* Right: Timer + Audio + Pause buttons */}
        <div className="pointer-events-auto flex items-center gap-2.5">
          <div className="flex flex-col items-end mr-1 drop-shadow-[0_2px_8px_rgba(8,14,24,0.85)]">
            <span className="font-mono-num text-sm sm:text-base font-medium text-[#FBF6EC]">
              {hud.mode === 'CHAPTER' ? formatTime(hud.timeSec) : `${hud.distance}m`}
            </span>
            <span className="font-mono-num text-[11px] text-[#FBF6EC]/70">
              {hud.speedKmh} km/h
            </span>
          </div>
          <button
            onClick={onToggleMute}
            aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#FBF6EC]/25 bg-[#0F1B2B]/55 text-[#FBF6EC] hover:border-[#FFD166] hover:text-[#FFD166] transition-colors cursor-pointer"
          >
            {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            onClick={onPause}
            aria-label="Pause game"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#FBF6EC]/25 bg-[#0F1B2B]/55 text-[#FBF6EC] hover:border-[#FFD166] hover:text-[#FFD166] transition-colors cursor-pointer"
          >
            <Pause className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Bottom subtle contextual hint that fades out once player starts swinging */}
      <div className="flex flex-col items-center gap-1 pb-1 sm:pb-2">
        {hud.inSweetSpot && (
          <p className="text-xs sm:text-sm font-semibold tracking-wide text-[#FFE066] drop-shadow-[0_2px_8px_rgba(8,14,24,0.9)]">
            Release to Surge
          </p>
        )}
        {showHint && !hud.inSweetSpot && (
          <p className="text-xs sm:text-sm font-medium text-[#FBF6EC]/90 bg-[#0F1B2B]/55 px-4 py-1.5 rounded-full border border-[#FBF6EC]/15">
            Hold Click or Space near a brass ring to swing · Release when gold to Surge
          </p>
        )}
      </div>
    </div>
  );
}
