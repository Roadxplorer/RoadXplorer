import type { Stat } from '@/app/over-ons/over-ons-data';

export default function StatBlock({ stat }: { stat: Stat }) {  return (
    <div className="text-center">
      <p className="text-2xl sm:text-3xl font-bold text-navy">{stat.value}</p>
      <p className="text-sm text-gray-600">{stat.label}</p>
    </div>
  );
}
