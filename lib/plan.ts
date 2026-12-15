// Gebruikersplannen (tiers): Xplorer < Xplorer Journey < Xplorer pro.
// De waarheid leeft in Supabase user_metadata:
//   - xplorer-pro:  plan === 'xplorer-pro' of is_premium === true (legacy)
//   - xplorer-journey: plan === 'xplorer-journey' of is_trippass === true
//   - xplorer:     alles daarbuiten (incl. ontbrekende/onbekende waarden)
// Xplorer pro wint altijd van Journey. Dit is de enige plek met tier-semantiek;
// toekomstige feature-gating hoort ook op getUserPlan te leunen.

export type UserPlan = 'xplorer' | 'xplorer-journey' | 'xplorer-pro';

type UserLike = {
  user_metadata?: Record<string, unknown> | null;
} | null | undefined;

export function getUserPlan(user: UserLike): UserPlan {
  const meta = user?.user_metadata ?? {};
  if (meta.is_premium === true || meta.plan === 'xplorer-pro' || meta.plan === 'premium') return 'xplorer-pro';
  if (meta.plan === 'xplorer-journey' || meta.plan === 'trippass' || meta.is_trippass === true) return 'xplorer-journey';
  return 'xplorer';
}

export const PLAN_INFO: Record<
  UserPlan,
  { label: string; tooltip: string; pillClass: string; dotClass: string | null }
> = {
  'xplorer-pro': {
    label: 'Xplorer pro',
    tooltip: 'Xplorer pro — onbeperkt reizen opslaan en delen',
    pillClass:
      'bg-gradient-to-r from-[#E8B84B] to-[#D6A23A] text-navy shadow-sm border border-[#B8860B]/40',
    dotClass: 'bg-[#D6A23A]',
  },
  'xplorer-journey': {
    label: 'Xplorer Journey',
    tooltip: 'Xplorer Journey — uitgebreide reisfeatures',
    pillClass: 'bg-[#0B7A7B] text-white border border-[#0B7A7B]/40',
    dotClass: 'bg-[#0B7A7B]',
  },
  xplorer: {
    label: 'Xplorer',
    tooltip: 'Xplorer — basis-account, delen beperkt tot 2 personen',
    pillClass: 'bg-gray-100 text-gray-500 border border-gray-200',
    dotClass: null,
  },
};
