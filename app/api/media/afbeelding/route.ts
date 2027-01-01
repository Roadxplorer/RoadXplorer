import { NextResponse } from 'next/server';
import { isVeiligeFotoUrl } from '@/lib/veilige-media';

export async function GET(request: Request) {
  try {
    const doel = new URL(request.url).searchParams.get('url') || '';
    if (!isVeiligeFotoUrl(doel) || doel.startsWith('/') || doel.startsWith('data:') || doel.startsWith('blob:')) {
      return new NextResponse('Ongeldige afbeeldings-URL', { status: 400 });
    }
    const parsed = new URL(doel);
    if (parsed.protocol !== 'https:') return new NextResponse('Alleen HTTPS toegestaan', { status: 400 });
    const res = await fetch(parsed.toString(), {
      headers: {
        'User-Agent': 'RoadXplorer/1.0 (https://roadxplorer.com; contact@roadxplorer.com)',
        Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
      },
      next: { revalidate: 604800 },
    });
    if (!res.ok) return new NextResponse('Afbeelding niet beschikbaar', { status: 502 });
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.startsWith('image/')) return new NextResponse('Ongeldige afbeelding', { status: 502 });
    const lengte = Number(res.headers.get('content-length') || 0);
    if (lengte > 8 * 1024 * 1024) return new NextResponse('Afbeelding te groot', { status: 413 });
    const buffer = await res.arrayBuffer();
    if (buffer.byteLength > 8 * 1024 * 1024) return new NextResponse('Afbeelding te groot', { status: 413 });
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=604800, stale-while-revalidate=86400',
      },
    });
  } catch {
    return new NextResponse('Afbeelding kon niet worden geladen', { status: 502 });
  }
}
