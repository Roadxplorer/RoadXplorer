import { NextResponse } from 'next/server';
import { runCleanup } from '@/workers/cleanup';
import { envValue } from '@/lib/cloudflare';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { constanteTijdGelijk } from '@/lib/security';

export async function POST(request: Request) {
  const secret = envValue('CRON_SECRET');
  if (!secret) {
    return NextResponse.json({ success: false, fout: 'Cleanup is niet geconfigureerd.' }, { status: 503 });
  }
  const auth = request.headers.get('authorization') || '';
  if (!constanteTijdGelijk(auth, `Bearer ${secret}`)) {
    return NextResponse.json({ success: false, fout: 'Niet geautoriseerd.' }, { status: 401 });
  }
  const rate = await checkRateLimit('admin-cleanup', getClientIp(request), 5, 60_000);
  if (!rate.allowed) {
    return NextResponse.json({ success: false, fout: 'Te veel verzoeken.' }, { status: 429 });
  }
  try {
    const result = await runCleanup({ DB: (await import('@/lib/cloudflare')).getD1() });
    return NextResponse.json({ success: true, ...result });
  } catch (e) {
    console.error('Cleanup mislukt:', e);
    return NextResponse.json({ success: false, fout: 'Cleanup mislukt.' }, { status: 500 });
  }
}
