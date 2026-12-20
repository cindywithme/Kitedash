import { CHAPTERS } from '../game/catalog';
import { SaveData } from '../game/types';
import { Award, Diamond, Lock, X } from 'lucide-react';
import { formatNumber, formatTime, medalColorClass, medalLabel } from './Formatters';

interface ChaptersPanelProps {
  save: SaveData;
  onSelectChapter: (chapterId: string) => void;
  onUnlockChapter: (chapterId: string) => void;
  onPlayEndless: () => void;
  onClose: () => void;
}

function GaleCrownArtwork() {
  return (
    <svg viewBox="0 0 400 300" className="h-full w-full object-cover" aria-hidden="true">
      <defs>
        <linearGradient id="gcSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0F1C31" />
          <stop offset="56%" stopColor="#24456F" />
          <stop offset="100%" stopColor="#D4B06A" />
        </linearGradient>
        <radialGradient id="gcGlow" cx="50%" cy="42%" r="36%">
          <stop offset="0%" stopColor="#FFF5D6" stopOpacity="0.95" />
          <stop offset="45%" stopColor="#E8B954" stopOpacity="0.38" />
          <stop offset="100%" stopColor="#E8B954" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="400" height="300" fill="url(#gcSky)" />
      <circle cx="200" cy="126" r="105" fill="url(#gcGlow)" />
      <circle cx="200" cy="126" r="32" fill="#FFF3CC" opacity="0.92" />
      <circle cx="200" cy="126" r="46" fill="none" stroke="#FFE599" strokeOpacity="0.45" strokeWidth="1.5" />
      <circle cx="62" cy="48" r="1.4" fill="#FFF7DE" opacity="0.7" />
      <circle cx="118" cy="34" r="1.1" fill="#FFF7DE" opacity="0.55" />
      <circle cx="310" cy="44" r="1.6" fill="#FFF7DE" opacity="0.75" />
      <circle cx="348" cy="78" r="1.2" fill="#FFF7DE" opacity="0.5" />
      <circle cx="88" cy="92" r="1.2" fill="#FFF7DE" opacity="0.45" />
      <path d="M0 245 L68 188 L124 216 L200 144 L276 212 L338 178 L400 232 L400 300 L0 300 Z" fill="#1D3354" />
      <path d="M0 264 L92 222 L156 246 L200 198 L254 242 L328 214 L400 256 L400 300 L0 300 Z" fill="#121E32" />
      <rect x="195" y="128" width="10" height="76" fill="#E8B954" />
      <circle cx="200" cy="126" r="7" fill="#FFF9E0" />
    </svg>
  );
}

export function ChaptersPanel({
  save,
  onSelectChapter,
  onUnlockChapter,
  onPlayEndless,
  onClose,
}: ChaptersPanelProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-6 kw-scrim">
      <div className="kw-panel kw-animate-in flex max-h-[92vh] w-full max-w-5xl flex-col rounded-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-[#FBF6EC]/12 px-5 py-4 sm:px-7">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#FBF6EC]">
              Chapters
            </h2>
            <p className="mt-0.5 text-xs sm:text-sm text-[#FBF6EC]/68 font-mono-num">
              {formatNumber(save.notes)} Notes available
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close chapters"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#FBF6EC]/20 text-[#FBF6EC]/85 hover:border-[#FFD166] hover:text-[#FFD166] transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="kw-scroll flex-1 p-5 sm:p-7">
          {/* Endless Skyway featured bar */}
          <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-[#FBF6EC]/14 bg-[#FBF6EC]/[0.04] p-4 sm:p-5">
            <div>
              <h3 className="font-display text-xl font-semibold text-[#FBF6EC]">
                Endless Skyway
              </h3>
              <p className="mt-1 text-sm text-[#FBF6EC]/72">
                Cycle through every painted biome across an endless generated wind corridor.
                {save.endlessBestDistance > 0 && (
                  <span className="font-mono-num text-[#FFD166]">
                    {' '}· Best {save.endlessBestDistance}m · {formatNumber(save.endlessBestScore)} pts
                  </span>
                )}
              </p>
            </div>
            <button
              onClick={onPlayEndless}
              className="min-h-10 px-6 py-2 rounded-lg bg-[#E8B954] hover:bg-[#F5C865] text-[#111C2B] font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Fly Endless
            </button>
          </div>

          {/* 6 Handcrafted Chapter Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {CHAPTERS.map((ch) => {
              const unlocked = save.unlockedChapterIds.includes(ch.id);
              const prog = save.chapters[ch.id];
              const canAfford = save.notes >= ch.unlockCost;
              const shardsCount = prog
                ? (prog.shards[0] ? 1 : 0) + (prog.shards[1] ? 1 : 0) + (prog.shards[2] ? 1 : 0)
                : 0;

              return (
                <article
                  key={ch.id}
                  className="flex flex-col overflow-hidden rounded-xl border border-[#FBF6EC]/14 bg-[#0B1522]/75"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#18293D]">
                    {ch.image ? (
                      <img
                        src={ch.image}
                        alt={ch.title}
                        referrerPolicy="no-referrer"
                        className={`h-full w-full object-cover scale-[1.12] transition-transform duration-300 ${
                          unlocked ? '' : 'grayscale-[0.65] brightness-[0.6]'
                        }`}
                      />
                    ) : (
                      <div className={`h-full w-full ${unlocked ? '' : 'grayscale-[0.65] brightness-[0.6]'}`}>
                        <GaleCrownArtwork />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0B1522]/90 via-[#0B1522]/20 to-transparent" />
                    <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-medium text-[#FFE6A6]">
                          Chapter {ch.index} · {ch.region}
                        </p>
                        <h3 className="font-display text-lg font-bold text-[#FBF6EC] leading-tight">
                          {ch.title}
                        </h3>
                      </div>
                      {!unlocked && (
                        <Lock className="h-4 w-4 text-[#FBF6EC]/85 shrink-0 mb-1" />
                      )}
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <p className="text-xs leading-relaxed text-[#FBF6EC]/72">
                        {ch.description}
                      </p>
                      <div className="mt-3 flex items-center gap-3 text-xs font-mono-num text-[#FBF6EC]/80">
                        <span className={`inline-flex items-center gap-1 ${medalColorClass(prog?.medal ?? 'NONE')}`}>
                          <Award className="h-3.5 w-3.5" />
                          {medalLabel(prog?.medal ?? 'NONE')}
                        </span>
                        <span aria-hidden="true" className="text-[#FBF6EC]/30">·</span>
                        <span className="inline-flex items-center gap-1">
                          <Diamond className="h-3.5 w-3.5 text-[#FFD166]" />
                          {shardsCount}/3
                        </span>
                        {prog?.bestTime !== null && prog?.bestTime !== undefined && (
                          <>
                            <span aria-hidden="true" className="text-[#FBF6EC]/30">·</span>
                            <span>{formatTime(prog.bestTime)}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="mt-4">
                      {unlocked ? (
                        <button
                          onClick={() => onSelectChapter(ch.id)}
                          className="min-h-10 w-full rounded-lg bg-[#DF4B3E] hover:bg-[#EE5B4D] text-[#FBF6EC] text-sm font-semibold transition-colors cursor-pointer"
                        >
                          {prog && prog.clears > 0 ? 'Play Again' : 'Play Chapter'}
                        </button>
                      ) : (
                        <button
                          disabled={!canAfford}
                          onClick={() => onUnlockChapter(ch.id)}
                          className={`min-h-10 w-full rounded-lg text-sm font-semibold transition-colors ${
                            canAfford
                              ? 'bg-[#E8B954] hover:bg-[#F5C865] text-[#111C2B] cursor-pointer'
                              : 'border border-[#FBF6EC]/15 text-[#FBF6EC]/40 cursor-not-allowed'
                          }`}
                        >
                          Unlock · {ch.unlockCost} Notes
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
