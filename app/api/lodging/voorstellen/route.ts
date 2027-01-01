import { NextResponse } from 'next/server';
import { envValue } from '@/lib/cloudflare';
import {
  haalLodgingKandidaten,
  OSM_ATTRIBUTION,
  type LodgingCandidate,
  type LodgingType,
} from '@/lib/lodging-candidates';
import { kiesOvernachtingenUitKandidaten } from '@/lib/gemini';
import { verrijkCoordinaten } from '@/lib/rex-media';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { leesJsonObject } from '@/lib/security';

const TYPES = ['camping', 'camperplaats', 'hotel', 'bnb', 'vakantiehuis'] as const;

function dagNummerVan(dag: any, index: number): number {
  const m = String(dag?.dagNr || '').match(/\d+/);
  return m ? Number(m[0]) : index + 1;
}

function directCoord(dag: any): { lat: number; lng: number } | null {
  const lat = Number(dag?.eindpuntLat ?? dag?.eindpuntCoords?.lat ?? dag?.eindpunt_coords?.lat);
  const lng = Number(dag?.eindpuntLng ?? dag?.eindpuntCoords?.lng ?? dag?.eindpunt_coords?.lng);
  if (Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
    return { lat, lng };
  }
  return null;
}

function typesVoorDag(dagNr: number, profiel: any): LodgingType[] {
  const strategie = String(profiel?.campingStrategie || '');
  const andere = (Array.isArray(profiel?.andereAccommodaties) ? profiel.andereAccommodaties : [])
    .filter((t: any) => t === 'hotel' || t === 'bnb' || t === 'vakantiehuis') as LodgingType[];
  const campingTypes: LodgingType[] = ['camping', 'camperplaats'];
  const anderTypes: LodgingType[] = andere.length > 0 ? andere : ['hotel', 'bnb', 'vakantiehuis'];

  if (strategie === 'alles') return campingTypes;
  if (strategie === 'mix') {
    // Laatste dag / oneven dagen camping, even dagen andere accommodaties.
    return dagNr % 2 === 1 ? campingTypes : anderTypes;
  }
  if (strategie === 'afwisselend') {
    const campingDagen = (Array.isArray(profiel?.campingSpecifiekeDagen) ? profiel.campingSpecifiekeDagen : []).map(Number);
    return campingDagen.includes(dagNr) ? campingTypes : anderTypes;
  }
  if (strategie === 'geen') {
    if (andere.length > 0) return anderTypes;
    if (profiel?.hotelOvernachtingen === false && profiel?.campingOvernachtingen === false) return [];
    return anderTypes;
  }
  if (profiel?.campingOvernachtingen === false) {
    if (profiel?.hotelOvernachtingen === true || andere.length > 0) return anderTypes;
    return [];
  }
  return campingTypes;
}

function maakOptie(k: LodgingCandidate, reden: string, primair: boolean): LodgingCandidate {
  return {
    ...k,
    reden: reden.slice(0, 180),
    primair,
  };
}

function maakAcsiCamping(k: LodgingCandidate, dag: any) {
  const prijs = k.offer?.price != null
    ? `€${k.offer.price}${k.offer.currency ? ` ${k.offer.currency}` : ''}`
    : '';
  const bronLabel = k.bron === 'tradetracker'
    ? `TradeTracker${prijs ? ` • ${prijs}` : ''}`
    : 'OpenStreetMap • zoek & boek';
  return {
    naam: k.naam,
    plaats: k.plaats || k.regio || dag?.eindpunt || '',
    lat: k.lat,
    lng: k.lon,
    verblijfType: k.type,
    kenmerk: bronLabel,
    bron: k.bron,
    campsiteId: k.id,
    offerId: k.offer?.id || null,
    affiliateUrl: k.bron === 'tradetracker' ? (k.directUrl || k.offer?.affiliateUrl || null) : null,
    zoekUrl: k.zoekUrl,
    mapsUrl: k.mapsUrl,
    attribution: k.attribution,
    beschrijving: k.reden || undefined,
  };
}

export async function POST(request: Request) {
  try {
    const rate = await checkRateLimit('lodging-voorstellen', getClientIp(request), 60, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, fout: 'Te veel verzoeken.' },
        { status: 429, headers: { 'Retry-After': String(Math.max(1, Math.ceil((rate.resetAt - Date.now()) / 1000))) } }
      );
    }

    const body = await leesJsonObject<any>(request, 500_000);
    if (!body) return NextResponse.json({ success: false, fout: 'Ongeldige of te grote aanvraag.' }, { status: 400 });
    const profiel = body?.profiel && typeof body.profiel === 'object' ? body.profiel : {};
    const dagen: any[] = Array.isArray(body?.dagen) ? body.dagen.slice(0, 8) : [];
    if (dagen.length === 0) {
      return NextResponse.json({ success: false, fout: 'dagen is verplicht.' }, { status: 400 });
    }

    const land = Array.isArray(profiel?.multiCountryLijst) && profiel.multiCountryLijst.length > 0
      ? String(profiel.multiCountryLijst[0])
      : String(profiel?.bestemming || '');

    // Eindpuntcoördinaten: gebruik echte coördinaten uit het dag-skelet; anders
    // geocoden via de bestaande D1/Osm-cache (max 5 per batch).
    const coordPerDag = new Map<number, { lat: number; lng: number }>();
    const missend: Array<{ dagNr: number; query: string }> = [];
    dagen.forEach((dag, idx) => {
      const nr = dagNummerVan(dag, idx);
      const direct = directCoord(dag);
      if (direct) coordPerDag.set(nr, direct);
      else {
        const eindpunt = String(dag?.eindpunt || '').trim();
        if (eindpunt) missend.push({ dagNr: nr, query: [eindpunt, land].filter(Boolean).join(', ') });
      }
    });
    for (let i = 0; i < missend.length; i += 5) {
      const chunk = missend.slice(i, i + 5);
      try {
        const coords = await verrijkCoordinaten(chunk.map((m) => ({ key: `dag-${m.dagNr}`, query: m.query })));
        for (const m of chunk) {
          const c = coords[`dag-${m.dagNr}`];
          if (c) coordPerDag.set(m.dagNr, c);
        }
      } catch {
        /* geen coördinaten; dag krijgt geen verzonnen overnachting */
      }
    }

    const routePuntenInput = Array.isArray(body?.routePunten)
      ? body.routePunten
          .map((p: any) => ({ lat: Number(p?.lat), lng: Number(p?.lng ?? p?.lon) }))
          .filter((p: any) => Number.isFinite(p.lat) && Number.isFinite(p.lng))
      : [];
    const routePunten = routePuntenInput.length > 1
      ? routePuntenInput
      : [...coordPerDag.values()];

    const dagInputs: Array<{ dag: any; dagNr: number; types: LodgingType[]; coord: { lat: number; lng: number } | null }> = [];
    const resultaten = new Map<number, any>();
    for (let idx = 0; idx < dagen.length; idx += 1) {
      const dag = dagen[idx];
      const dagNr = dagNummerVan(dag, idx);
      if (dag?.isLaatsteDag === true) {
        resultaten.set(dagNr, { dagNr, acsiCamping: null, overnachtingOpties: [] });
        continue;
      }
      const types = typesVoorDag(dagNr, profiel);
      const coord = coordPerDag.get(dagNr) || null;
      if (types.length === 0 || !coord) {
        resultaten.set(dagNr, { dagNr, acsiCamping: null, overnachtingOpties: [], melding: types.length === 0 ? 'Geen overnachting gewenst.' : 'Dag-eindpunt niet geocood.' });
        continue;
      }
      dagInputs.push({ dag, dagNr, types, coord });
    }

    // Haal echte kandidaten op (D1 bbox + exacte afstand + OSM-fallback).
    const kandidatenPerDag = await Promise.all(
      dagInputs.map(async (item) => {
        const kandidaten = await haalLodgingKandidaten({
          routePunten,
          dagEindpunten: [item.coord!],
          dagNr: item.dagNr,
          types: item.types,
          maxAfstandDagKm: 20,
          maxAfstandRouteKm: 25,
          maxKandidaten: 8,
          minKandidaten: 2,
        }).catch(() => [] as LodgingCandidate[]);
        return { ...item, kandidaten };
      })
    );

    const isFlyDriveLodging = String(profiel?.reisStijl || '') === 'fly_drive' || String(profiel?.voertuigType || '') === 'fly_drive';
    const teSelecteren = kandidatenPerDag.filter((d) => d.kandidaten.length > 0);
    let aiKeuzes: Array<{ dagNr: string; keuzes: Array<{ kandidaat: LodgingCandidate; reden: string; primair: boolean }> }> = [];
    // Fly & Drive: direct de dichtstbijzijnde geverifieerde D1/OSM-optie nemen.
    // Dat scheelt een trage extra Gemini-rondgang per batch.
    if (teSelecteren.length > 0 && !isFlyDriveLodging) {
      const apiKey = envValue('GEMINI_API_KEY');
      if (apiKey) {
        aiKeuzes = await kiesOvernachtingenUitKandidaten(
          apiKey,
          teSelecteren.map((d) => ({
            dagNr: String(d.dag.dagNr || `Dag ${d.dagNr}`),
            startpunt: d.dag.startpunt,
            eindpunt: d.dag.eindpunt,
            titel: d.dag.titel,
            context: `Type: ${d.types.join('/')}; afstand tot dag-eindpunt leidend.`,
            kandidaten: d.kandidaten,
          }))
        ).catch(() => []);
      }
    }
    const keuzePerDag = new Map<number, Array<{ kandidaat: LodgingCandidate; reden: string; primair: boolean }>>();
    for (const aiDag of aiKeuzes) {
      const nr = Number(String(aiDag.dagNr).match(/\d+/)?.[0]);
      if (Number.isInteger(nr)) keuzePerDag.set(nr, aiDag.keuzes);
    }

    for (const item of kandidatenPerDag) {
      const keuzes = keuzePerDag.get(item.dagNr)?.length
        ? keuzePerDag.get(item.dagNr)!
        : item.kandidaten.slice(0, 2).map((k, i) => ({
            kandidaat: k,
            reden: i === 0 ? 'Dichtstbijzijnde geverifieerde optie bij het dag-eindpunt.' : 'Geverifieerd alternatief dicht bij het dag-eindpunt.',
            primair: i === 0,
          }));
      const opties = keuzes.slice(0, 2).map((k, i) => maakOptie(k.kandidaat, k.reden, i === 0));
      const primair = opties[0];
      resultaten.set(item.dagNr, {
        dagNr: item.dagNr,
        acsiCamping: primair ? maakAcsiCamping(primair, item.dag) : null,
        overnachtingOpties: opties,
        ...(opties.length === 0 ? { melding: 'Geen geverifieerde overnachting gevonden in deze regio.' } : {}),
      });
    }

    const uitvoer = dagen.map((dag, idx) => {
      const dagNr = dagNummerVan(dag, idx);
      return resultaten.get(dagNr) || { dagNr, acsiCamping: null, overnachtingOpties: [], melding: 'Geen overnachting gevonden.' };
    });

    return NextResponse.json(
      { success: true, dagen: uitvoer, attribution: OSM_ATTRIBUTION },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (e: any) {
    console.error('Lodging voorstellen fout:', e?.message || e);
    return NextResponse.json({ success: false, fout: 'Overnachtingen voorstellen mislukt.' }, { status: 500 });
  }
}

export { TYPES };
