
import React from "react";

export interface DrivingControlsProps {
  onAccelerateChange?: (active: boolean) => void;
  onBrakeChange?: (active: boolean) => void;
  onSteerLeftChange?: (active: boolean) => void;
  onSteerRightChange?: (active: boolean) => void;
  onResetCar?: () => void;
  onToggleCamera?: () => void;
}

export function DrivingControls({
  onAccelerateChange,
  onBrakeChange,
  onSteerLeftChange,
  onSteerRightChange,
  onResetCar,
  onToggleCamera,
}: DrivingControlsProps) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-20 flex items-end justify-between px-4 select-none">
      {/* ጸጋምን የማንን ምዝዋር */}
      <div className="pointer-events-auto flex gap-3">
        <button
          type="button"
          onPointerDown={() => onSteerLeftChange?.(true)}
          onPointerUp={() => onSteerLeftChange?.(false)}
          onPointerLeave={() => onSteerLeftChange?.(false)}
          onPointerCancel={() => onSteerLeftChange?.(false)}
          className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-900/85 text-xl font-bold text-white shadow-lg border border-white/15 active:scale-95"
          aria-label="Steer Left"
        >
          ◀
        </button>
        <button
          type="button"
          onPointerDown={() => onSteerRightChange?.(true)}
          onPointerUp={() => onSteerRightChange?.(false)}
          onPointerLeave={() => onSteerRightChange?.(false)}
          onPointerCancel={() => onSteerRightChange?.(false)}
          className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-900/85 text-xl font-bold text-white shadow-lg border border-white/15 active:scale-95"
          aria-label="Steer Right"
        >
          ▶
        </button>
      </div>

      {/* ናይ ካሜራን ሪሰትን ቁልፍታት */}
      <div className="pointer-events-auto flex flex-col gap-2">
        <button
          type="button"
          onClick={() => onToggleCamera?.()}
          className="rounded-xl bg-slate-800/85 px-3 py-2 text-xs font-semibold text-sky-300 border border-sky-400/25 active:scale-95"
        >
          Camera
        </button>
        <button
          type="button"
          onClick={() => onResetCar?.()}
          className="rounded-xl bg-slate-800/85 px-3 py-2 text-xs font-semibold text-amber-300 border border-amber-400/25 active:scale-95"
        >
          Reset
        </button>
      </div>

      {/* ፍሬንን ጋዝን */}
      <div className="pointer-events-auto flex gap-3">
        <button
          type="button"
          onPointerDown={() => onBrakeChange?.(true)}
          onPointerUp={() => onBrakeChange?.(false)}
          onPointerLeave={() => onBrakeChange?.(false)}
          onPointerCancel={() => onBrakeChange?.(false)}
          className="flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-600/90 text-sm font-bold text-white shadow-lg border border-white/15 active:scale-95"
          aria-label="Brake / Reverse"
        >
          REV
        </button>
        <button
          type="button"
          onPointerDown={() => onAccelerateChange?.(true)}
          onPointerUp={() => onAccelerateChange?.(false)}
          onPointerLeave={() => onAccelerateChange?.(false)}
          onPointerCancel={() => onAccelerateChange?.(false)}
          className="flex h-14 w-16 items-center justify-center rounded-2xl bg-emerald-500/90 text-sm font-bold text-slate-950 shadow-lg border border-white/15 active:scale-95"
          aria-label="Accelerate"
        >
          GAS
        </button>
      </div>
    </div>
  );
}

export default DrivingControls;
