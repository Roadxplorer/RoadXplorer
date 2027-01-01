import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    const type = params.get('type') || 'forecast';
    if (type === 'geocode') {
      const naam = (params.get('name') || '').trim().slice(0, 160);
      if (naam.length < 2) return NextResponse.json({ error: true, reason: 'Invalid name' }, { status: 400 });
      const res = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(naam)}&count=1&language=nl&format=json`,
        { next: { revalidate: 2592000 } }
      );
      const data = await res.json();
      return NextResponse.json(data, {
        status: res.ok ? 200 : 502,
        headers: { 'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800' },
      });
    }
    const lat = Number(params.get('lat'));
    const lng = Number(params.get('lng'));
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return NextResponse.json({ error: true, reason: 'Invalid coordinates' }, { status: 400 });
    }
    const res = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current_weather=true&daily=temperature_2m_max,temperature_2m_min,weathercode,precipitation_probability_max&timezone=auto&forecast_days=16`,
      { next: { revalidate: 1800 } }
    );
    const data = await res.json();
    return NextResponse.json(data, {
      status: res.ok ? 200 : 502,
      headers: { 'Cache-Control': 'public, max-age=900, stale-while-revalidate=1800' },
    });
  } catch {
    return NextResponse.json({ error: true, reason: 'Weerproxy mislukt' }, { status: 502 });
  }
}
