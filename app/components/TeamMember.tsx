import Image from 'next/image';
import type { TeamMember } from '@/app/over-ons/over-ons-data';

export default function TeamMember({ member }: { member: TeamMember }) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm flex flex-col items-center text-center">
      <Image src={member.image} alt={member.alt} width={96} height={96} className="w-24 h-24 rounded-full mb-4 object-cover" />
      <h3 className="text-lg font-bold text-navy mb-1">{member.name}</h3>
      <p className="text-sm text-teal font-medium mb-2">{member.role}</p>
      {member.bio && <p className="text-xs text-gray-500 leading-relaxed">{member.bio}</p>}
      {member.linkedin && (
        <a href={member.linkedin} target="_blank" rel="noopener noreferrer" className="text-xs text-navy underline underline-offset-4 hover:text-teal transition">
          LinkedIn
        </a>
      )}
    </div>
  );
}
