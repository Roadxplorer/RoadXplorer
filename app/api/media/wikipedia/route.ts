import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  try {
    const doel = new URL(request.url).searchParams.get('url') || '';
    let parsed: URL;
    try {
      parsed = new URL(doel);
    } catch {
      return NextResponse.json({ error: true }, { status: 400 });
    }
    const host = parsed.hostname.toLowerCase();
    const toegestaan = host === 'wikipedia.org' || host.endsWith('.wikipedia.org');
    const padToegestaan = parsed.pathname.startsWith('/api/rest_v1/') || parsed.pathname === '/w/api.php';
    if (parsed.protocol !== 'https:' || !toegestaan || !padToegestaan) {
      return NextResponse.json({ error: true }, { status: 400 });
    }
    const res = await fetch(parsed.toString(), {
      headers: {
        'User-Agent': 'RoadXplorer/1.0 (https://roadxplorer.com; contact@roadxplorer.com)',
        Accept: 'application/json',
      },
      next: { revalidate: 604800 },
    });
    const text = await res.text();
    return new NextResponse(text, {
      status: res.ok ? 200 : res.status,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': res.ok ? 'public, max-age=604800, stale-while-revalidate=86400' : 'no-store',
      },
    });
  } catch {
    return NextResponse.json({ error: true }, { status: 502 });
  }
}
