import { NextResponse } from 'next/server';
import { runCleanup } from '@/workers/cleanup';
import { envValue } from '@/lib/cloudflare';

export async function POST(request: Request) {
  const secret = envValue('CRON_SECRET');
  if (secret) {
    const auth = request.headers.get('authorization') || '';
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ success: false, fout: 'Niet geautoriseerd.' }, { status: 401 });
    }
  }
  try {
    const result = await runCleanup({ DB: (await import('@/lib/cloudflare')).getD1() });
    return NextResponse.json({ success: true, ...result });
  } catch (e: any) {
    return NextResponse.json({ success: false, fout: e?.message || 'Cleanup mislukt.' }, { status: 500 });
  }
}
