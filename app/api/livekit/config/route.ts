import { NextResponse } from 'next/server';
import { envValue } from '@/lib/cloudflare';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

export async function GET(request: Request) {
  const rate = await checkRateLimit('livekit-config', getClientIp(request), 60, 60_000);
  if (!rate.allowed) {
    return NextResponse.json({ url: '' }, { status: 429 });
  }
  const url = envValue('NEXT_PUBLIC_LIVEKIT_URL') || envValue('LIVEKIT_URL');
  return NextResponse.json(
    { url: url || '' },
    { headers: { 'Cache-Control': 'public, max-age=300' } }
  );
}
