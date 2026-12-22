import Image from 'next/image';
import type { TeamMember } from '@/app/over-ons/over-ons-data';

export default function TeamMember({ member }: { member: TeamMember }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm flex flex-col items-center text-center">
      <Image src={member.image} alt={member.alt} width={72} height={72} className="w-20 h-20 rounded-full mb-3 object-cover" />
      <h3 className="text-base font-bold text-navy mb-1">{member.name}</h3>
      <p className="text-xs text-teal font-medium mb-2">{member.role}</p>
      {member.bio && <p className="text-[10px] text-gray-500 leading-relaxed">{member.bio}</p>}
      {member.linkedin && (
        <a href={member.linkedin} target="_blank" rel="noopener noreferrer" className="text-[10px] text-navy underline underline-offset-4 hover:text-teal transition">
          LinkedIn
        </a>
      )}
    </div>
  );
}
