'use client';

import type { LucideIcon } from 'lucide-react';

/** Donkere "glas" stat-kaart uit het reisverslag — gedeeld door chatwizard & dashboard. */
export function ReisbriefStatKaart({
  icon: Icon,
  label,
  value,
  detail,
  onClick,
  accent = 'cyan',
  ariaLabel,
}: {
  icon: LucideIcon;
  label: string;
  value: string | number;
  detail?: string;
  onClick?: () => void;
  accent?: 'cyan' | 'gold';
  ariaLabel?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel || (detail ? `${detail} aanpassen` : label)}
      className="group relative min-h-[76px] min-w-0 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.07] px-3 py-3 text-left transition hover:border-[#55D8CE]/50 hover:bg-white/[0.12]"
    >
      <div className="flex items-center gap-1.5 text-white/70">
        <Icon className={`h-4 w-4 shrink-0 ${accent === 'gold' ? 'text-[#E9C16F]' : 'text-[#55D8CE]'}`} />
        <span className="truncate text-[10px] font-extrabold uppercase tracking-[0.08em] sm:text-[11px]">{label}</span>
      </div>
      <div aria-live="polite" aria-atomic="true" className="mt-1 min-w-0 text-white">
        <span className="block truncate text-base font-black leading-tight sm:text-lg">{value}</span>
      </div>
      {detail ? (
        <p className="mt-0.5 truncate text-[10px] font-semibold text-white/55 group-hover:text-white/75">{detail}</p>
      ) : null}
    </button>
  );
}

/** Kop met gouden micro-label + gradient-voortgangsbalk uit het reisverslag. */
export function ReisbriefVoortgang({
  label,
  detail,
  waarde,
  onEdit,
  editLabel = 'Bewerken',
}: {
  label: string;
  detail?: string;
  waarde: number;
  onEdit?: () => void;
  editLabel?: string;
}) {
  const pct = Math.max(0, Math.min(100, Number.isFinite(waarde) ? waarde : 0));
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <div>
        <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#E9C16F] sm:text-xs">{label}</p>
        {detail ? <p className="mt-0.5 text-xs font-semibold text-white/70 sm:text-sm">{detail}</p> : null}
      </div>
      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <div className="h-1.5 w-12 overflow-hidden rounded-full bg-white/15 sm:w-20">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#55D8CE] to-[#D6A637] transition-all duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>
        {onEdit ? (
          <button
            type="button"
            onClick={onEdit}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-xs font-bold text-white/80 transition hover:bg-white/10 hover:text-white"
          >
            {editLabel}
          </button>
        ) : null}
      </div>
    </div>
  );
}
