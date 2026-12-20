import { countCollectedShards, countMedals } from '../game/storage';
import { SaveData } from '../game/types';
import { X } from 'lucide-react';
import { formatNumber, formatTime, medalColorClass, medalLabel } from './Formatters';

interface RecordsPanelProps {
  save: SaveData;
  onClose: () => void;
}

export function RecordsPanel({ save, onClose }: RecordsPanelProps) {
  const medals = countMedals(save);
  const shards = countCollectedShards(save);

  const stats = [
    { label: 'Endless Best', value: `${save.endlessBestDistance}m` },
    { label: 'High Score', value: formatNumber(save.endlessBestScore) },
    { label: 'Sun Shards', value: `${shards} / 18` },
    { label: 'Gold Medals', value: `${medals.gold} / 6` },
    { label: 'Total Distance', value: `${formatNumber(save.totalDistance)}m` },
    { label: 'Rings Passed', value: formatNumber(save.totalRings) },
    { label: 'Apex Surges', value: formatNumber(save.totalSurges) },
    { label: 'Total Flights', value: formatNumber(save.totalRuns) },
  ];

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-6 kw-scrim">
      <div className="kw-panel kw-animate-in flex max-h-[90vh] w-full max-w-3xl flex-col rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-4 border-b border-[#FBF6EC]/12 px-5 py-4 sm:px-7">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#FBF6EC]">
            Records
          </h2>
          <button
            onClick={onClose}
            aria-label="Close records"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#FBF6EC]/20 text-[#FBF6EC]/85 hover:border-[#FFD166] hover:text-[#FFD166] transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="kw-scroll flex-1 p-5 sm:p-7">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-y-5 gap-x-4 border-b border-[#FBF6EC]/12 pb-6">
            {stats.map((s) => (
              <div key={s.label}>
                <p className="text-xs text-[#FBF6EC]/62">{s.label}</p>
                <p className="font-mono-num mt-1 text-xl font-semibold text-[#FBF6EC]">
                  {s.value}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-6">
            <h3 className="text-sm font-semibold text-[#FBF6EC]">Recent Flights</h3>
            {save.history.length === 0 ? (
              <p className="mt-4 text-sm text-[#FBF6EC]/58">
                Complete a chapter or fly the Endless Skyway to log your first flight.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-[#FBF6EC]/10">
                {save.history.slice(0, 12).map((h) => (
                  <div
                    key={h.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-[#FBF6EC] truncate">{h.label}</p>
                      <p className="text-xs text-[#FBF6EC]/58">
                        {h.outcome === 'CLEARED' ? 'Cleared' : 'Ended'} · {h.distance}m · {formatTime(h.timeSec)}
                      </p>
                    </div>
                    <div className="flex items-center gap-4 font-mono-num shrink-0">
                      {h.mode === 'CHAPTER' && (
                        <span className={`text-xs font-semibold ${medalColorClass(h.medal)}`}>
                          {medalLabel(h.medal)}
                        </span>
                      )}
                      <span className="text-[#FBF6EC] font-medium">
                        {formatNumber(h.score)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
