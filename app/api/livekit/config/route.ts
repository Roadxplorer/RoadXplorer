import { NextResponse } from 'next/server';
import { envValue } from '@/lib/cloudflare';

export async function GET() {
  const url = envValue('NEXT_PUBLIC_LIVEKIT_URL') || envValue('LIVEKIT_URL');
  return NextResponse.json(
    { url: url || '' },
    { headers: { 'Cache-Control': 'public, max-age=300' } }
  );
}
