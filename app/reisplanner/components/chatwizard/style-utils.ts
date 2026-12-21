// Premium styling helpers voor de chatwizard.

function selectieKaartClass(actief: boolean, uitlijning = 'text-left'): string {
  return `rounded-xl border ${uitlijning} transition-all duration-200 cursor-pointer ${
    actief
      ? 'border-[#D6A637] bg-[#0B2735] text-white shadow-[0_10px_24px_-14px_rgba(11,39,53,0.7)]'
      : 'border-gray-200 bg-white text-[#0B2735] hover:border-[#0B7A7B]/50 hover:bg-[#F8FAFB]'
  }`;
}

function selectieIcoonClass(actief: boolean, extra: string): string {
  return `flex shrink-0 items-center justify-center rounded-lg ring-1 transition ${extra} ${
    actief
      ? 'bg-gradient-to-br from-[#F1C96B] to-[#B8862B] text-[#0B2735] ring-white/20 shadow-[0_4px_12px_-4px_rgba(214,166,55,0.8)]'
      : 'bg-gradient-to-br from-[#0B7A7B] to-[#0B4455] text-white ring-black/5 shadow-[0_4px_12px_-6px_rgba(11,122,123,0.7)]'
  }`;
}

function bevestigKnopClass(): string {
  return 'w-full rounded-2xl bg-gradient-to-r from-[#D6A23A] via-[#F1C96B] to-[#D6A23A] px-4 py-3.5 text-xs font-black tracking-wide text-[#0B2735] ring-1 ring-[#B8862B]/30 shadow-[0_14px_30px_-14px_rgba(214,162,58,0.95),inset_0_1px_0_rgba(255,255,255,0.45)] transition-all duration-300 hover:brightness-105 active:scale-[0.99] cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed disabled:active:scale-100';
}

const PREMIUM_SELECT_CLASS = 'chatwizard-select w-full appearance-none rounded-2xl border border-[#0B2735]/10 bg-gradient-to-br from-white via-white to-[#F4FAF9] px-4 py-2.5 pr-10 text-xs font-extrabold text-[#0B2735] shadow-[0_10px_24px_-18px_rgba(11,39,53,0.45)] outline-none transition-colors duration-200 focus:border-[#0B7A7B]/50 cursor-pointer';
const PREMIUM_PANE_CLASS = 'rounded-2xl border border-[#0B7A7B]/15 bg-gradient-to-br from-white via-white to-[#F5FBFA] shadow-[0_14px_36px_-26px_rgba(11,39,53,0.45)]';
const PREMIUM_FIELD_CLASS = 'w-full rounded-2xl border border-[#0B2735]/10 bg-white px-4 py-2.5 text-xs font-bold text-[#0B2735] outline-none transition-colors duration-200 placeholder:text-gray-400 focus:border-[#0B7A7B]/50';
const PREMIUM_LABEL_CLASS = 'mb-1 block text-[10px] font-bold uppercase tracking-wider text-[#0B7A7B]/80';

export { selectieKaartClass, selectieIcoonClass, bevestigKnopClass, PREMIUM_SELECT_CLASS, PREMIUM_PANE_CLASS, PREMIUM_FIELD_CLASS, PREMIUM_LABEL_CLASS };
