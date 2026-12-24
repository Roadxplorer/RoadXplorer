import { redirect } from 'next/navigation';

export const instant = false;

export default async function MijnAccountCatchAll({ params }: { params: Promise<{ slug?: string[] }> }) {
  await params;
  redirect('/reisplanner?start=1');
}
