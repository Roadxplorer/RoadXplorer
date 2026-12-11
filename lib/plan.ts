// Gebruikersplannen (tiers): Basis < TripPass < Premium.
// De waarheid leeft in Supabase user_metadata:
//   - premium:  is_premium === true (legacy €10 eenmalig) of plan === 'premium'
//   - trippass: plan === 'trippass' of is_trippass === true
//   - basis:    alles daarbuiten (incl. ontbrekende/onbekende waarden)
// Premium wint altijd van TripPass. Dit is de enige plek met tier-semantiek;
// toekomstige feature-gating hoort ook op getUserPlan te leunen.

export type UserPlan = 'basis' | 'trippass' | 'premium';

type UserLike = {
  user_metadata?: Record<string, unknown> | null;
} | null | undefined;

export function getUserPlan(user: UserLike): UserPlan {
  const meta = user?.user_metadata ?? {};
  if (meta.is_premium === true || meta.plan === 'premium') return 'premium';
  if (meta.plan === 'trippass' || meta.is_trippass === true) return 'trippass';
  return 'basis';
}

export const PLAN_INFO: Record<
  UserPlan,
  { label: string; tooltip: string; pillClass: string; dotClass: string | null }
> = {
  premium: {
    label: 'Premium',
    tooltip: 'Premium — onbeperkt reizen opslaan',
    pillClass:
      'bg-gradient-to-r from-[#E8B84B] to-[#D6A23A] text-navy shadow-sm border border-[#B8860B]/40',
    dotClass: 'bg-[#D6A23A]',
  },
  trippass: {
    label: 'TripPass',
    tooltip: 'TripPass — uitgebreide reisfeatures',
    pillClass: 'bg-[#0B7A7B] text-white border border-[#0B7A7B]/40',
    dotClass: 'bg-[#0B7A7B]',
  },
  basis: {
    label: 'Basis',
    tooltip: 'Basis-account — upgrade voor meer mogelijkheden',
    pillClass: 'bg-gray-100 text-gray-500 border border-gray-200',
    dotClass: null,
  },
};
