import type { LucideIcon } from 'lucide-react';

type IconTone = 'teal' | 'gold' | 'ink' | 'emerald' | 'rose' | 'glass';
type IconSize = '2xs' | 'xs' | 'sm' | 'md';

interface PremiumDashboardIconProps {
  icon: LucideIcon;
  tone?: IconTone;
  size?: IconSize;
}

const toneClasses: Record<IconTone, string> = {
  teal: 'bg-[#E8F4F3] text-[#0B7A7B] ring-[#0B7A7B]/10',
  gold: 'bg-[#FBF4E4] text-[#A87412] ring-[#D6A23A]/20',
  ink: 'bg-[#EEF1F2] text-[#0B2735] ring-[#0B2735]/10',
  emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-600/10',
  rose: 'bg-rose-50 text-rose-600 ring-rose-600/10',
  glass: 'bg-white/15 text-white ring-white/25 backdrop-blur-sm',
};

const sizeClasses: Record<IconSize, { badge: string; icon: string }> = {
  '2xs': { badge: 'h-5 w-5 rounded-md', icon: 'h-3 w-3' },
  xs: { badge: 'h-7 w-7 rounded-lg', icon: 'h-3.5 w-3.5' },
  sm: { badge: 'h-9 w-9 rounded-xl', icon: 'h-4 w-4' },
  md: { badge: 'h-11 w-11 rounded-2xl', icon: 'h-5 w-5' },
};

export default function PremiumDashboardIcon({
  icon: Icon,
  tone = 'teal',
  size = 'sm',
}: PremiumDashboardIconProps) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center ring-1 ring-inset ${toneClasses[tone]} ${sizeClasses[size].badge}`}
    >
      <Icon className={sizeClasses[size].icon} strokeWidth={1.8} />
    </span>
  );
}
