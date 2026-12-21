import { Minus, Plus } from 'lucide-react';
import { PREMIUM_LABEL_CLASS, PREMIUM_PANE_CLASS } from './style-utils';

export default function AantalStapper({
  label,
  value,
  min,
  max,
  step = 1,
  suffix,
  onChange,
  beschrijving,
  verplichtPositief = false,
  compact = false,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  onChange: (next: number) => void;
  beschrijving?: string;
  /** Alleen voor velden zoals max rij-uren waar 0 niet geldig is. */
  verplichtPositief?: boolean;
  /** Compactere variant voor de tellers in de gezelschapstap. */
  compact?: boolean;
}) {
  const ruwe = Number(value);
  const geldig = Number.isFinite(ruwe) && (verplichtPositief ? ruwe > 0 : ruwe >= min);
  const basis = Number.isFinite(ruwe) ? ruwe : min;
  const veilig = Math.min(max, Math.max(min, basis));
  const dec = () => {
    const start = geldig ? veilig : min;
    onChange(Math.min(max, Math.max(min, Number((start - step).toFixed(2)))));
  };
  const inc = () => {
    if (!geldig) {
      onChange(verplichtPositief ? Math.max(min, step) : Math.min(max, Math.max(min, 0)));
      return;
    }
    onChange(Math.min(max, Number((veilig + step).toFixed(2))));
  };
  const procent = max > min ? ((geldig ? veilig : min) - min) / (max - min) * 100 : 0;
  const weergave = !Number.isFinite(ruwe)
    ? '0'
    : (Number.isInteger(basis) ? String(basis) : basis.toFixed(1).replace('.', ','));
  return (
    <div className={`${compact ? 'px-3 py-2.5' : 'p-3.5'} ${PREMIUM_PANE_CLASS}`}>
      <label className={compact ? 'mb-0.5 block text-[9px] font-bold uppercase tracking-wider text-[#0B7A7B]/80' : PREMIUM_LABEL_CLASS}>{label}</label>
      <div className={`flex items-center ${compact ? 'gap-1.5' : 'gap-2'}`}>
        <button
          type="button"
          aria-label={`${label} verlagen`}
          disabled={!geldig || veilig <= min}
          onClick={dec}
          className={`${compact ? 'h-7 w-7 rounded-lg' : 'w-9 h-9 sm:w-10 sm:h-10 rounded-xl'} shrink-0 bg-white border border-gray-200 text-[#0B2735] shadow-sm active:scale-95 transition flex items-center justify-center disabled:opacity-35 disabled:cursor-default cursor-pointer touch-manipulation`}
        >
          <Minus className={compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
        </button>
        <div className="flex-1 min-w-0 text-center">
          <span className={`${compact ? 'text-base' : 'text-lg sm:text-xl'} font-black leading-none text-[#0B2735]`}>{weergave}</span>
          {suffix && <span className={`ml-1 ${compact ? 'text-[9px]' : 'text-[10px]'} font-bold text-gray-500`}>{suffix}</span>}
        </div>
        <button
          type="button"
          aria-label={`${label} verhogen`}
          disabled={geldig && veilig >= max}
          onClick={inc}
          className={`${compact ? 'h-7 w-7 rounded-lg' : 'w-9 h-9 sm:w-10 sm:h-10 rounded-xl'} shrink-0 bg-[#0B2735] border border-[#0B2735] text-[#E9C16F] shadow-[0_8px_18px_-10px_rgba(11,39,53,0.8)] active:scale-95 transition flex items-center justify-center disabled:opacity-35 disabled:cursor-default cursor-pointer touch-manipulation`}
        >
          <Plus className={compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
        </button>
      </div>
      <div className={`${compact ? 'mt-1.5 h-1' : 'mt-2.5 h-1.5'} w-full rounded-full bg-gray-200 overflow-hidden`}>
        <div className="h-full rounded-full bg-gradient-to-r from-[#0B7A7B] to-[#D6A23A] transition-all duration-200" style={{ width: `${procent}%` }} />
      </div>
      {beschrijving && <p className="mt-1.5 text-[10px] font-semibold text-[#0B7A7B]">{beschrijving}</p>}
    </div>
  );
}
