import { RunSummary } from '../game/types';
import { Award, Diamond, RotateCcw } from 'lucide-react';
import { formatNumber, formatTime, medalColorClass, medalLabel } from './Formatters';

interface SummaryOverlayProps {
  summary: RunSummary;
  nextUnlocked: boolean;
  onRetry: () => void;
  onNextChapter: () => void;
  onOpenHangar: () => void;
  onOpenChapters: () => void;
  onReturnTitle: () => void;
}

export function SummaryOverlay({
  summary,
  nextUnlocked,
  onRetry,
  onNextChapter,
  onOpenHangar,
  onOpenChapters,
  onReturnTitle,
}: SummaryOverlayProps) {
  const cleared = summary.outcome === 'CLEARED';

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 kw-scrim">
      <div className="kw-panel kw-animate-in w-full max-w-md rounded-2xl p-6 sm:p-8">
        <div className="text-center">
          <p className="text-xs font-medium text-[#FFE6A6]">
            {summary.chapterTitle}
            {summary.isNewBestScore ? ' · New Best Score' : ''}
            {summary.isNewBestDistance ? ' · New Distance Record' : ''}
          </p>
          <h2 className="font-display mt-1 text-3xl sm:text-4xl font-bold text-[#FBF6EC]">
            {cleared ? 'Beacon Reached' : 'Flight Ended'}
          </h2>
        </div>

        {/* Key metrics */}
        <div className="mt-6 grid grid-cols-3 gap-3 border-y border-[#FBF6EC]/12 py-4 text-center">
          <div>
            <p className="text-[11px] text-[#FBF6EC]/60">Score</p>
            <p className="font-mono-num mt-0.5 text-lg font-semibold text-[#FBF6EC]">
              {formatNumber(summary.score)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#FBF6EC]/60">
              {summary.mode === 'CHAPTER' ? 'Time' : 'Distance'}
            </p>
            <p className="font-mono-num mt-0.5 text-lg font-semibold text-[#FBF6EC]">
              {summary.mode === 'CHAPTER' ? formatTime(summary.timeSec) : `${summary.distance}m`}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#FBF6EC]/60">
              {summary.mode === 'CHAPTER' ? 'Medal' : 'Max Combo'}
            </p>
            <p className={`font-mono-num mt-0.5 text-lg font-semibold ${
              summary.mode === 'CHAPTER' ? medalColorClass(summary.medal) : 'text-[#FFD166]'
            }`}>
              {summary.mode === 'CHAPTER' ? (
                <span className="inline-flex items-center gap-1">
                  <Award className="h-4 w-4" />
                  {medalLabel(summary.medal)}
                </span>
              ) : (
                `×${summary.maxCombo}`
              )}
            </p>
          </div>
        </div>

        {/* Shards & Wind Notes breakdown */}
        {summary.mode === 'CHAPTER' && (
          <div className="mt-4 flex items-center justify-between text-sm">
            <span className="text-[#FBF6EC]/72">Sun Shards</span>
            <div className="flex items-center gap-1.5">
              {summary.shardsCollected.map((got, idx) => (
                <Diamond
                  key={idx}
                  className={`h-4 w-4 ${got ? 'fill-[#FFD166] text-[#FFD166]' : 'text-[#FBF6EC]/25'}`}
                />
              ))}
            </div>
          </div>
        )}

        <div className="mt-4 space-y-1.5 text-xs text-[#FBF6EC]/75">
          {summary.notesBreakdown.map((item) => (
            <div key={item.label} className="flex justify-between">
              <span>{item.label}</span>
              <span className="font-mono-num text-[#FFE6A6]">+{item.value} Notes</span>
            </div>
          ))}
          <div className="flex justify-between border-t border-[#FBF6EC]/12 pt-2 text-sm font-semibold text-[#FBF6EC]">
            <span>Earned</span>
            <span className="font-mono-num text-[#FFD166]">+{summary.notesEarned} Notes</span>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-6 flex flex-col gap-2.5">
          {cleared && summary.nextChapterId && nextUnlocked ? (
            <button
              onClick={onNextChapter}
              className="min-h-11 w-full rounded-lg bg-[#DF4B3E] hover:bg-[#EE5B4D] text-[#FBF6EC] font-semibold transition-colors cursor-pointer"
            >
              Next Chapter
            </button>
          ) : (
            <button
              onClick={onRetry}
              className="min-h-11 w-full rounded-lg bg-[#DF4B3E] hover:bg-[#EE5B4D] text-[#FBF6EC] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              Play Again
            </button>
          )}

          <div className="grid grid-cols-3 gap-2">
            {cleared && summary.nextChapterId && nextUnlocked ? (
              <button
                onClick={onRetry}
                className="min-h-10 rounded-lg border border-[#FBF6EC]/20 hover:bg-[#FBF6EC]/10 text-xs font-medium text-[#FBF6EC] transition-colors cursor-pointer"
              >
                Retry
              </button>
            ) : (
              <button
                onClick={onOpenChapters}
                className="min-h-10 rounded-lg border border-[#FBF6EC]/20 hover:bg-[#FBF6EC]/10 text-xs font-medium text-[#FBF6EC] transition-colors cursor-pointer"
              >
                Chapters
              </button>
            )}
            <button
              onClick={onOpenHangar}
              className="min-h-10 rounded-lg border border-[#FBF6EC]/20 hover:bg-[#FBF6EC]/10 text-xs font-medium text-[#FBF6EC] transition-colors cursor-pointer"
            >
              Hangar
            </button>
            <button
              onClick={onReturnTitle}
              className="min-h-10 rounded-lg border border-[#FBF6EC]/20 hover:bg-[#FBF6EC]/10 text-xs font-medium text-[#FBF6EC] transition-colors cursor-pointer"
            >
              Menu
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
