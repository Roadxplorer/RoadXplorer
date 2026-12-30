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
  compact = false,
  variant = 'dark',
}: {
  icon: LucideIcon;
  label: string;
  value: string | number;
  detail?: string;
  onClick?: () => void;
  accent?: 'cyan' | 'gold';
  ariaLabel?: string;
  compact?: boolean;
  variant?: 'dark' | 'light';
}) {
  const isLight = variant === 'light';
  const interactief = typeof onClick === 'function';
  const inhoud = (
    <>
      <div className={`flex items-center gap-1.5 ${isLight ? 'text-gray-500' : 'text-white/70'}`}>
        <Icon className={`h-4 w-4 shrink-0 ${accent === 'gold' ? 'text-[#E9C16F]' : isLight ? 'text-[#0B7A7B]' : 'text-[#55D8CE]'}`} />
        <span className="truncate text-[10px] font-extrabold uppercase tracking-[0.08em] sm:text-[11px]">{label}</span>
      </div>
      <div aria-live="polite" aria-atomic="true" className={`mt-1 min-w-0 ${isLight ? 'text-[#0B2735]' : 'text-white'}`}>
        <span className={`block truncate font-black leading-tight ${compact ? 'text-sm sm:text-base' : 'text-base sm:text-lg'}`}>{value}</span>
      </div>
      {detail ? (
        <p className={`mt-0.5 truncate text-[10px] font-semibold ${isLight ? 'text-gray-400 group-hover:text-gray-500' : 'text-white/55 group-hover:text-white/75'}`}>{detail}</p>
      ) : null}
    </>
  );
  const classes = `group relative min-w-0 overflow-hidden rounded-2xl border text-left transition ${
    isLight
      ? 'border-gray-200/70 bg-gray-50/40'
      : 'border-white/10 bg-white/[0.07]'
  } ${interactief ? (isLight ? 'hover:border-[#A2D0D8] hover:bg-gray-100/70 cursor-pointer' : 'hover:border-[#55D8CE]/50 hover:bg-white/[0.12] cursor-pointer') : 'cursor-default'} ${compact ? 'min-h-[62px] px-2.5 py-2' : 'min-h-[76px] px-3 py-3'}`;
  if (!interactief) {
    return <div className={classes} aria-label={ariaLabel || label}>{inhoud}</div>;
  }
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel || (detail ? `${detail} aanpassen` : label)}
      className={classes}
    >
      {inhoud}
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
  compact = false,
  variant = 'dark',
  detailOpRechts = false,
}: {
  label?: string;
  detail?: string;
  waarde: number;
  onEdit?: () => void;
  editLabel?: string;
  compact?: boolean;
  variant?: 'dark' | 'light';
  detailOpRechts?: boolean;
}) {
  const pct = Math.max(0, Math.min(100, Number.isFinite(waarde) ? waarde : 0));
  const isLight = variant === 'light';
  return (
    <div className={`flex items-center justify-between gap-3 ${compact ? 'mb-2' : 'mb-3'}`}>
      <div>
        {label ? (
          <p className={`text-[11px] font-extrabold uppercase tracking-[0.14em] sm:text-xs ${isLight ? 'text-[#9C7A1E]' : 'text-[#E9C16F]'}`}>{label}</p>
        ) : null}
        {!isLight && detail && !detailOpRechts ? (
          <p className={`mt-0.5 font-semibold text-white/70 ${compact ? 'text-[11px] sm:text-xs' : 'text-xs sm:text-sm'}`}>{detail}</p>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        {detail && (isLight || detailOpRechts) ? (
          <span className={`whitespace-nowrap font-semibold ${compact ? 'text-[11px] sm:text-xs' : 'text-xs sm:text-sm'} ${isLight ? 'text-gray-500' : 'text-white/70'}`}>{detail}</span>
        ) : null}
        <div className={`overflow-hidden rounded-full ${isLight ? 'bg-gray-200' : 'bg-white/15'} ${compact ? 'h-1.5 w-10 sm:w-16' : 'h-1.5 w-12 sm:w-20'}`}>
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#55D8CE] to-[#D6A637] transition-all duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>
        {onEdit ? (
          <button
            type="button"
            onClick={onEdit}
            className={`inline-flex items-center gap-1.5 rounded-full font-bold transition ${
              isLight ? 'text-gray-600 hover:bg-gray-100 hover:text-[#0B2735]' : 'text-white/80 hover:bg-white/10 hover:text-white'
            } ${compact ? 'min-h-8 px-2.5 text-[11px]' : 'min-h-10 px-3 text-xs'}`}
          >
            {editLabel}
          </button>
        ) : null}
      </div>
    </div>
  );
}