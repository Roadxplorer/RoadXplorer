import { NextResponse } from 'next/server';

export async function GET(
  request: Request,
  context: { params: Promise<{ stijl: string; z: string; x: string; y: string }> }
) {
  try {
    const { stijl, z, x, y } = await context.params;
    const zoom = Number(z);
    const tileX = Number(x);
    const tileY = Number(y);
    if (!['osm', 'esri'].includes(stijl) || !Number.isInteger(zoom) || !Number.isInteger(tileX) || !Number.isInteger(tileY)
      || zoom < 0 || zoom > 19 || tileX < 0 || tileY < 0 || tileX >= 2 ** zoom || tileY >= 2 ** zoom) {
      return new NextResponse('Ongeldige tile', { status: 400 });
    }
    const upstream = stijl === 'esri'
      ? `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${zoom}/${tileY}/${tileX}`
      : `https://tile.openstreetmap.org/${zoom}/${tileX}/${tileY}.png`;
    const res = await fetch(upstream, {
      headers: {
        'User-Agent': 'RoadXplorer/1.0 (https://roadxplorer.com; contact@roadxplorer.com)',
        Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
      },
      next: { revalidate: 604800 },
    });
    if (!res.ok) return new NextResponse('Tile niet beschikbaar', { status: 502 });
    const contentType = res.headers.get('content-type') || 'image/png';
    if (!contentType.startsWith('image/')) return new NextResponse('Ongeldige tile-response', { status: 502 });
    const buffer = await res.arrayBuffer();
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=604800, stale-while-revalidate=86400',
      },
    });
  } catch {
    return new NextResponse('Tile kon niet worden geladen', { status: 502 });
  }
}
