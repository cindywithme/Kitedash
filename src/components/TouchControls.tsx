import { Anchor, ArrowDown, Wind } from 'lucide-react';

interface TouchControlsProps {
  dashCharges: number;
  tethered: boolean;
  onDiveStart: () => void;
  onDiveEnd: () => void;
  onTetherStart: () => void;
  onTetherEnd: () => void;
  onDash: () => void;
}

export function TouchControls({
  dashCharges,
  tethered,
  onDiveStart,
  onDiveEnd,
  onTetherStart,
  onTetherEnd,
  onDash,
}: TouchControlsProps) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between p-4 pb-6 sm:p-6">
      <button
        type="button"
        aria-label="Dive"
        onPointerDown={(e) => {
          e.stopPropagation();
          e.currentTarget.setPointerCapture?.(e.pointerId);
          onDiveStart();
        }}
        onPointerUp={(e) => {
          e.stopPropagation();
          onDiveEnd();
        }}
        onPointerCancel={onDiveEnd}
        className="pointer-events-auto inline-flex h-16 w-16 flex-col items-center justify-center rounded-full border border-[#FBF6EC]/35 bg-[#0F1B2B]/60 text-[#FBF6EC] active:bg-[#FBF6EC]/25 active:scale-95 transition-all select-none"
      >
        <ArrowDown className="h-5 w-5" />
        <span className="text-[10px] font-medium mt-0.5">Dive</span>
      </button>

      <div className="pointer-events-auto flex items-end gap-3">
        <button
          type="button"
          aria-label="Dash"
          disabled={dashCharges <= 0}
          onPointerDown={(e) => {
            e.stopPropagation();
            onDash();
          }}
          className={`inline-flex h-14 w-14 flex-col items-center justify-center rounded-full border transition-all active:scale-95 select-none ${
            dashCharges > 0
              ? 'border-[#9EE6EC]/60 bg-[#0F1B2B]/65 text-[#9EE6EC]'
              : 'border-[#FBF6EC]/15 bg-[#0F1B2B]/35 text-[#FBF6EC]/35'
          }`}
        >
          <Wind className="h-5 w-5" />
          <span className="text-[10px] font-medium">Dash</span>
        </button>

        <button
          type="button"
          aria-label="Tether swing"
          onPointerDown={(e) => {
            e.stopPropagation();
            e.currentTarget.setPointerCapture?.(e.pointerId);
            onTetherStart();
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            onTetherEnd();
          }}
          onPointerCancel={onTetherEnd}
          className={`inline-flex h-20 w-20 flex-col items-center justify-center rounded-full border-2 transition-all active:scale-95 select-none ${
            tethered
              ? 'border-[#FFE066] bg-[#E8B954]/30 text-[#FFE066]'
              : 'border-[#FFD166]/70 bg-[#DF4B3E]/75 text-[#FBF6EC]'
          }`}
        >
          <Anchor className="h-6 w-6" />
          <span className="text-[11px] font-semibold mt-0.5">Swing</span>
        </button>
      </div>
    </div>
  );
}
