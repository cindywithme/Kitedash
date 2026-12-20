import { useEffect, useRef, useState } from 'react';
import { KITES, TRAILS, getKiteById, getTrailById } from '../game/catalog';
import { renderKitePreview } from '../game/renderer';
import { countCollectedShards } from '../game/storage';
import { SaveData } from '../game/types';
import { Check, Lock, X } from 'lucide-react';
import { formatNumber } from './Formatters';

interface HangarPanelProps {
  save: SaveData;
  onUnlockKite: (id: string) => void;
  onEquipKite: (id: string) => void;
  onUnlockTrail: (id: string) => void;
  onEquipTrail: (id: string) => void;
  onClose: () => void;
}

function StatBar({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center gap-3 text-xs">
      <span className="w-14 text-[#FBF6EC]/72">{label}</span>
      <div className="flex flex-1 items-center gap-1">
        {Array.from({ length: 5 }).map((_, i) => (
          <span
            key={i}
            className={`h-1.5 flex-1 rounded-full ${
              i < value ? 'bg-[#E8B954]' : 'bg-[#FBF6EC]/15'
            }`}
          />
        ))}
      </div>
    </div>
  );
}

export function HangarPanel({
  save,
  onUnlockKite,
  onEquipKite,
  onUnlockTrail,
  onEquipTrail,
  onClose,
}: HangarPanelProps) {
  const [tab, setTab] = useState<'KITES' | 'TRAILS'>('KITES');
  const [previewKiteId, setPreviewKiteId] = useState(save.equippedKiteId);
  const [previewTrailId, setPreviewTrailId] = useState(save.equippedTrailId);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const previewKite = getKiteById(previewKiteId);
  const previewTrail = getTrailById(previewTrailId);
  const totalShards = countCollectedShards(save);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const start = performance.now();
    const render = (now: number) => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(200, Math.round(rect.width));
      const h = Math.max(150, Math.round(rect.height));
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      renderKitePreview(ctx, w, h, previewKite, previewTrail, (now - start) / 1000);
      raf = window.requestAnimationFrame(render);
    };
    raf = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(raf);
  }, [previewKite, previewTrail]);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-6 kw-scrim">
      <div className="kw-panel kw-animate-in flex max-h-[92vh] w-full max-w-4xl flex-col rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-4 border-b border-[#FBF6EC]/12 px-5 py-4 sm:px-7">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#FBF6EC]">
              Hangar
            </h2>
            <p className="mt-0.5 text-xs sm:text-sm text-[#FBF6EC]/70 font-mono-num">
              {formatNumber(save.notes)} Notes · {totalShards}/18 Shards
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close hangar"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#FBF6EC]/20 text-[#FBF6EC]/85 hover:border-[#FFD166] hover:text-[#FFD166] transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="kw-scroll flex-1 p-5 sm:p-7">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            {/* Live Canvas Preview Showcase */}
            <div className="md:col-span-5 flex flex-col gap-4">
              <div className="relative h-52 sm:h-60 w-full overflow-hidden rounded-xl border border-[#FBF6EC]/16">
                <canvas ref={canvasRef} className="h-full w-full block" />
              </div>
              <div>
                <h3 className="font-display text-xl font-bold text-[#FBF6EC]">
                  {previewKite.name}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#FBF6EC]/72">
                  {previewKite.tagline}
                </p>
              </div>
              <div className="flex flex-col gap-2">
                <StatBar label="Lift" value={previewKite.stats.lift} />
                <StatBar label="Swing" value={previewKite.stats.swing} />
                <StatBar label="Dive" value={previewKite.stats.dive} />
                <StatBar label="Dash" value={previewKite.stats.dash} />
              </div>
            </div>

            {/* Catalog Tabs */}
            <div className="md:col-span-7 flex flex-col gap-4">
              <div className="inline-flex self-start items-center gap-1 rounded-lg bg-[#FBF6EC]/[0.06] p-1">
                <button
                  onClick={() => setTab('KITES')}
                  className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                    tab === 'KITES'
                      ? 'bg-[#E8B954] text-[#111C2B]'
                      : 'text-[#FBF6EC]/75 hover:text-[#FBF6EC]'
                  }`}
                >
                  Kite Frames
                </button>
                <button
                  onClick={() => setTab('TRAILS')}
                  className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                    tab === 'TRAILS'
                      ? 'bg-[#E8B954] text-[#111C2B]'
                      : 'text-[#FBF6EC]/75 hover:text-[#FBF6EC]'
                  }`}
                >
                  Silk Ribbons
                </button>
              </div>

              {tab === 'KITES' ? (
                <div className="flex flex-col gap-2.5">
                  {KITES.map((k) => {
                    const unlocked = save.unlockedKiteIds.includes(k.id);
                    const equipped = save.equippedKiteId === k.id;
                    const needsShards = (k.requiredShards ?? 0) > totalShards;
                    const canAfford = save.notes >= k.cost && !needsShards;

                    return (
                      <div
                        key={k.id}
                        onClick={() => setPreviewKiteId(k.id)}
                        className={`flex items-center justify-between gap-4 rounded-xl border p-3.5 transition-colors cursor-pointer ${
                          previewKiteId === k.id
                            ? 'border-[#FFD166]/65 bg-[#FBF6EC]/[0.08]'
                            : 'border-[#FBF6EC]/12 bg-[#0B1522]/60 hover:border-[#FBF6EC]/30'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className="h-7 w-7 shrink-0 rounded-full border border-[#FBF6EC]/35"
                            style={{ background: `linear-gradient(135deg, ${k.primaryColor} 55%, ${k.secondaryColor} 55%)` }}
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#FBF6EC] truncate">{k.name}</p>
                            <p className="text-xs text-[#FBF6EC]/62 truncate">
                              {k.dashMaxCharges} Dash · {k.maxIntegrity} Feathers
                            </p>
                          </div>
                        </div>

                        {equipped ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#FFD166] shrink-0">
                            <Check className="h-3.5 w-3.5" />
                            Equipped
                          </span>
                        ) : unlocked ? (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setPreviewKiteId(k.id);
                              onEquipKite(k.id);
                            }}
                            className="min-h-9 px-4 rounded-lg border border-[#FBF6EC]/25 hover:border-[#FFD166] text-xs font-semibold text-[#FBF6EC] shrink-0 cursor-pointer"
                          >
                            Equip
                          </button>
                        ) : (
                          <button
                            disabled={!canAfford}
                            onClick={(e) => {
                              e.stopPropagation();
                              setPreviewKiteId(k.id);
                              onUnlockKite(k.id);
                            }}
                            className={`min-h-9 px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 ${
                              canAfford
                                ? 'bg-[#E8B954] hover:bg-[#F5C865] text-[#111C2B] cursor-pointer'
                                : 'border border-[#FBF6EC]/15 text-[#FBF6EC]/40 cursor-not-allowed'
                            }`}
                          >
                            <Lock className="h-3 w-3" />
                            {needsShards ? `${k.requiredShards} Shards` : `${k.cost} Notes`}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {TRAILS.map((t) => {
                    const unlocked = save.unlockedTrailIds.includes(t.id);
                    const equipped = save.equippedTrailId === t.id;
                    const canAfford = save.notes >= t.cost;

                    return (
                      <div
                        key={t.id}
                        onClick={() => setPreviewTrailId(t.id)}
                        className={`flex items-center justify-between gap-4 rounded-xl border p-3.5 transition-colors cursor-pointer ${
                          previewTrailId === t.id
                            ? 'border-[#FFD166]/65 bg-[#FBF6EC]/[0.08]'
                            : 'border-[#FBF6EC]/12 bg-[#0B1522]/60 hover:border-[#FBF6EC]/30'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className="h-7 w-7 shrink-0 rounded-full border border-[#FBF6EC]/35"
                            style={{ background: `linear-gradient(135deg, ${t.ribbonPrimary} 55%, ${t.ribbonSecondary} 55%)` }}
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#FBF6EC] truncate">{t.name}</p>
                            <p className="text-xs text-[#FBF6EC]/62 truncate">{t.description}</p>
                          </div>
                        </div>

                        {equipped ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#FFD166] shrink-0">
                            <Check className="h-3.5 w-3.5" />
                            Equipped
                          </span>
                        ) : unlocked ? (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setPreviewTrailId(t.id);
                              onEquipTrail(t.id);
                            }}
                            className="min-h-9 px-4 rounded-lg border border-[#FBF6EC]/25 hover:border-[#FFD166] text-xs font-semibold text-[#FBF6EC] shrink-0 cursor-pointer"
                          >
                            Equip
                          </button>
                        ) : (
                          <button
                            disabled={!canAfford}
                            onClick={(e) => {
                              e.stopPropagation();
                              setPreviewTrailId(t.id);
                              onUnlockTrail(t.id);
                            }}
                            className={`min-h-9 px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 ${
                              canAfford
                                ? 'bg-[#E8B954] hover:bg-[#F5C865] text-[#111C2B] cursor-pointer'
                                : 'border border-[#FBF6EC]/15 text-[#FBF6EC]/40 cursor-not-allowed'
                            }`}
                          >
                            <Lock className="h-3 w-3" />
                            {t.cost} Notes
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
