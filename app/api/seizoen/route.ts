import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  const { bestemming, startDatum, eindDatum } = await req.json();
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return NextResponse.json({ advice: null });
  const prompt = `Geef een korte seizoenswaarschuwing (max 2 zinnen) voor een reis naar ${bestemming} van ${startDatum} tot ${eindDatum}.`;
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
    });
    const data = await res.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    return NextResponse.json({ advice: text.trim() });
  } catch {
    return NextResponse.json({ advice: null });
  }
}
