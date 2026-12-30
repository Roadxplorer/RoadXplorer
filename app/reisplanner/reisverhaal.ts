type Loose = Record<string, unknown>;

export interface DagChip {
  id: string;
  label: string;
}

export interface DagStatistieken {
  km: number | null;
  uren: number | null;
  campingKosten: number | null;
  brandstofKosten: number | null;
}

export interface RouteCoord {
  lat: number;
  lng: number;
}

export interface DagRouteStop {
  label: string;
  coord: RouteCoord;
  soort: 'highlight' | 'overnachting';
}

export interface DagRouteData {
  startLabel: string;
  eindLabel: string;
  startCoord: RouteCoord | null;
  eindCoord: RouteCoord | null;
  stops: DagRouteStop[];
  pad: RouteCoord[];
}

export interface BekendePlaats {
  naam: string;
  lat: number;
  lng: number;
  dagIdx: number;
  soort: 'vertrek' | 'start' | 'eind' | 'highlight' | 'camping';
}

export interface FotoFeit {
  genomenOp: string;
  datum: string;
  tijd: string;
  locatieNaam?: string;
  locatieDagIdx?: number | null;
}

export interface FotoMatch {
  heeftFotogegevens: boolean;
  verwachteDatum: string | null;
  fotoDatums: string[];
  fotoTijden: string[];
  fotoLocaties: string[];
  datumMismatch: boolean;
  locatieMismatch: boolean;
  voorgesteldeDagIdx: number | null;
  voorgesteldeDagLabel: string | null;
}

export type VerhaalBronType = 'fotos' | 'fotos+planning' | 'planning';

function isObject(waarde: unknown): waarde is Loose {
  return Boolean(waarde) && typeof waarde === 'object' && !Array.isArray(waarde);
}

function objectVan(waarde: unknown): Loose {
  return isObject(waarde) ? waarde : {};
}

function tekstVan(waarde: unknown): string {
  return typeof waarde === 'string' ? waarde.trim() : '';
}

function getalVan(waarde: unknown): number | null {
  if (typeof waarde === 'number' && Number.isFinite(waarde)) return waarde;
  if (typeof waarde === 'string' && waarde.trim()) {
    const parsed = Number(waarde.replace(',', '.'));
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function geldigeCoord(latWaarde: unknown, lngWaarde: unknown): RouteCoord | null {
  const lat = getalVan(latWaarde);
  const lng = getalVan(lngWaarde);
  if (lat === null || lng === null) return null;
  if (lat === 0 && lng === 0) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat, lng };
}

function coordVanObject(waarde: unknown): RouteCoord | null {
  const obj = objectVan(waarde);
  return geldigeCoord(obj.lat ?? obj.latitude, obj.lng ?? obj.lon ?? obj.longitude);
}

function dagEindCoord(dag: unknown): RouteCoord | null {
  const obj = objectVan(dag);
  const direct = geldigeCoord(obj.eindpuntLat, obj.eindpuntLng);
  if (direct) return direct;
  const viaCoords = coordVanObject(obj.eindpuntCoords);
  if (viaCoords) return viaCoords;
  if (tekstVan(obj.eindpunt)) return null;
  const camping = coordVanObject(obj.acsiCamping);
  if (camping) return camping;
  const highlights = Array.isArray(obj.extraHighlights) ? obj.extraHighlights : [];
  for (const highlight of highlights) {
    const coord = coordVanObject(highlight);
    if (coord) return coord;
  }
  return null;
}

function begincoord(dag: unknown, dagIndex: number, dagen: unknown[], profiel: unknown): RouteCoord | null {
  const obj = objectVan(dag);
  const direct = geldigeCoord(obj.startpuntLat, obj.startpuntLng);
  if (direct) return direct;
  if (Array.isArray(dagen) && dagIndex > 0) {
    const vorige = dagEindCoord(dagen[dagIndex - 1]);
    if (vorige) return vorige;
  }
  const prof = objectVan(profiel);
  return geldigeCoord(prof.vertrekLat, prof.vertrekLng);
}

function formatGetal(waarde: number, decimalen = 0): string {
  return new Intl.NumberFormat('nl-NL', {
    minimumFractionDigits: decimalen,
    maximumFractionDigits: decimalen,
  }).format(waarde);
}

export function formatKm(waarde: number | null | undefined): string {
  if (waarde === null || waarde === undefined || !Number.isFinite(waarde)) return '—';
  const decimalen = Number.isInteger(waarde) ? 0 : 1;
  return `${formatGetal(waarde, decimalen)} km`;
}

export function formatUren(waarde: number | null | undefined): string {
  if (waarde === null || waarde === undefined || !Number.isFinite(waarde)) return '—';
  const decimalen = Number.isInteger(waarde) ? 0 : 1;
  return `${formatGetal(waarde, decimalen)} uur`;
}

export function formatEuro(waarde: number | null | undefined): string {
  if (waarde === null || waarde === undefined || !Number.isFinite(waarde)) return '—';
  return `€ ${formatGetal(waarde, 2)}`;
}

function zinVan(tekst: string): string {
  const schoon = tekst.trim();
  if (!schoon) return '';
  return /[.!?]$/.test(schoon) ? schoon : `${schoon}.`;
}

function opsomming(items: string[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} en ${items[1]}`;
  return `${items.slice(0, -1).join(', ')} en ${items[items.length - 1]}`;
}

export function bouwDagVerhaal(input: {
  dag: unknown;
  dagIndex: number;
  dagen?: unknown[];
  profiel?: unknown;
  fotos?: unknown[];
}): string {
  const dag = objectVan(input.dag);
  const profiel = objectVan(input.profiel);
  const dagen = Array.isArray(input.dagen) ? input.dagen : [];
  const dagNr = tekstVan(dag.dagNr) || `Dag ${input.dagIndex + 1}`;
  const vorigeDag = input.dagIndex > 0 ? objectVan(dagen[input.dagIndex - 1]) : {};
  const start = tekstVan(dag.startpunt) || tekstVan(vorigeDag.eindpunt) || tekstVan(profiel.vertrekLocatie) || 'het vertrekpunt';
  const eind = tekstVan(dag.eindpunt) || tekstVan(profiel.bestemming) || 'de volgende stop';
  const km = getalVan(dag.rijAfstandKm);
  const uren = getalVan(dag.rijUren);
  const titel = tekstVan(dag.titel);

  // Foto's leidend: gebruik alleen aantoonbare EXIF-feiten en vul ontbrekende
  // onderdelen aan met de dagplanning. Zonder fotogegevens blijft de bestaande
  // planningstekst hieronder ongewijzigd als fallback gelden.
  const fotoFeiten = maakFotoFeiten(input.fotos);
  if (fotoFeiten.length > 0) {
    const fotoDatums = uniekeWaarden(fotoFeiten.map((feit) => feit.datum));
    const fotoTijden = uniekeWaarden(fotoFeiten.map((feit) => feit.tijd)).sort();
    const fotoLocaties = uniekeWaarden(fotoFeiten.map((feit) => feit.locatieNaam || ''));
    const verwachteDatum = dagDatumVan(dag, input.dagIndex, profiel);
    const fotoZinnen: string[] = [];

    if (fotoDatums.length > 0) {
      const datumDeel = opsomming(fotoDatums.map(formatDatumNl));
      let zin = `Volgens de fotogegevens zijn de foto's van ${dagNr} gemaakt op ${datumDeel}`;
      if (fotoTijden.length === 1) zin += ` rond ${fotoTijden[0]}`;
      else if (fotoTijden.length > 1) zin += ` tussen ${fotoTijden[0]} en ${fotoTijden[fotoTijden.length - 1]}`;
      fotoZinnen.push(`${zin}.`);
    } else if (verwachteDatum) {
      fotoZinnen.push(`De foto's van ${dagNr} bevatten geen opnamedatum; de dagplanning dateert deze dag op ${formatDatumNl(verwachteDatum)}.`);
    }

    if (fotoLocaties.length > 0) {
      fotoZinnen.push(`De foto's zijn volgens de fotogegevens gemaakt in de buurt van ${opsomming(fotoLocaties)}.`);
    } else if (start && eind) {
      fotoZinnen.push(`De dagplanning plaatst deze dag van ${start} naar ${eind}.`);
    } else if (eind) {
      fotoZinnen.push(`De dagplanning plaatst deze dag richting ${eind}.`);
    }

    if (fotoZinnen.length === 0) {
      fotoZinnen.push(`De fotogegevens van ${dagNr} vormen het uitgangspunt voor dit reisverhaal.`);
    }
    return fotoZinnen.join(' ').replace(/\s+/g, ' ').trim().slice(0, 1400);
  }

  const zinnen: string[] = [];
  let openingszin = `${dagNr} brengt jullie van ${start} naar ${eind}`;
  if (km !== null && km > 0 && uren !== null && uren > 0) {
    openingszin += `, een rit van ongeveer ${formatGetal(km, Number.isInteger(km) ? 0 : 1)} km en ${formatGetal(uren, Number.isInteger(uren) ? 0 : 1)} uur.`;
  } else if (km !== null && km > 0) {
    openingszin += `, ongeveer ${formatGetal(km, Number.isInteger(km) ? 0 : 1)} km rijden.`;
  } else if (uren !== null && uren > 0) {
    openingszin += `, ongeveer ${formatGetal(uren, Number.isInteger(uren) ? 0 : 1)} uur onderweg.`;
  } else {
    openingszin += '.';
  }
  if (titel && !openingszin.toLowerCase().includes(titel.toLowerCase())) {
    openingszin += ` Het thema van de dag is ${titel}.`;
  }
  zinnen.push(openingszin);

  const beschrijving = tekstVan(dag.beschrijving);
  if (beschrijving) zinnen.push(zinVan(beschrijving));

  const ochtend = tekstVan(dag.ochtendActiviteit);
  if (ochtend) zinnen.push(`In de ochtend: ${zinVan(ochtend)}`);
  const middag = tekstVan(dag.middagActiviteit);
  if (middag) zinnen.push(`In de middag en avond: ${zinVan(middag)}`);

  const highlights = (Array.isArray(dag.extraHighlights) ? dag.extraHighlights : [])
    .map((highlight) => {
      const obj = objectVan(highlight);
      return tekstVan(obj.naam) || tekstVan(obj.titel);
    })
    .filter(Boolean)
    .slice(0, 4);
  if (highlights.length === 1) {
    zinnen.push(`Onderweg staat ${highlights[0]} op de planning.`);
  } else if (highlights.length > 1) {
    zinnen.push(`Onderweg staan ${opsomming(highlights)} op de planning.`);
  }

  const camping = objectVan(dag.acsiCamping && typeof dag.acsiCamping === 'object' ? dag.acsiCamping : dag.overnachting);
  const campingNaam = tekstVan(camping.naam) || tekstVan(camping.name) || (typeof dag.overnachting === 'string' ? tekstVan(dag.overnachting) : '');
  if (campingNaam) {
    const plaats = tekstVan(camping.plaats);
    const prijs = getalVan(camping.prijs);
    zinnen.push(
      `Je overnacht bij ${campingNaam}${plaats ? ` in ${plaats}` : ''}${
        prijs !== null && prijs > 0 ? ` (geschat ${formatEuro(prijs)} per nacht)` : ''
      }.`
    );
  }

  return zinnen.join(' ').replace(/\s+/g, ' ').trim().slice(0, 1400);
}

export function bouwDagChips(input: {
  dag: unknown;
  dagIndex: number;
  profiel?: unknown;
}): DagChip[] {
  const dag = objectVan(input.dag);
  const profiel = objectVan(input.profiel);
  const chips: DagChip[] = [];
  const dagNr = tekstVan(dag.dagNr) || `Dag ${input.dagIndex + 1}`;
  chips.push({ id: 'dag', label: dagNr });

  const stijl = tekstVan(profiel.reisStijl) || tekstVan(profiel.seizoen);
  if (stijl && stijl.toLowerCase() !== dagNr.toLowerCase()) chips.push({ id: 'stijl', label: stijl });

  const km = getalVan(dag.rijAfstandKm);
  if (km !== null && km > 0) chips.push({ id: 'km', label: formatKm(km) });
  const uren = getalVan(dag.rijUren);
  if (uren !== null && uren > 0) chips.push({ id: 'uren', label: `${formatUren(uren)} rijtijd` });

  const categorieen = new Set<string>();
  for (const highlight of Array.isArray(dag.extraHighlights) ? dag.extraHighlights : []) {
    const categorie = tekstVan(objectVan(highlight).categorie);
    if (categorie) categorieen.add(categorie);
    if (categorieen.size >= 2) break;
  }
  categorieen.forEach((categorie, index) => chips.push({ id: `categorie-${index}`, label: categorie }));
  return chips;
}

export function bouwDagStatistieken(input: {
  dag: unknown;
  effectiefVerbruik: number;
  brandstofPrijs: number;
}): DagStatistieken {
  const dag = objectVan(input.dag);
  const km = getalVan(dag.rijAfstandKm);
  const uren = getalVan(dag.rijUren);
  const camping = objectVan(dag.acsiCamping && typeof dag.acsiCamping === 'object' ? dag.acsiCamping : dag.overnachting);
  const campingPrijs = getalVan(camping.prijs);
  const verbruik = Number.isFinite(input.effectiefVerbruik) && input.effectiefVerbruik > 0 ? input.effectiefVerbruik : 0;
  const prijs = Number.isFinite(input.brandstofPrijs) && input.brandstofPrijs > 0 ? input.brandstofPrijs : 0;
  const brandstofKosten = km !== null && km > 0 && verbruik > 0 && prijs > 0
    ? (km / 100) * verbruik * prijs
    : null;
  return {
    km: km !== null && km > 0 ? km : null,
    uren: uren !== null && uren > 0 ? uren : null,
    campingKosten: campingPrijs !== null && campingPrijs > 0 ? campingPrijs : null,
    brandstofKosten,
  };
}

function afstandCoord(a: RouteCoord, b: RouteCoord): number {
  const dx = a.lat - b.lat;
  const dy = (a.lng - b.lng) * Math.cos((a.lat * Math.PI) / 180);
  return Math.sqrt(dx * dx + dy * dy);
}

function haversineKm(a: RouteCoord, b: RouteCoord): number {
  const rad = (graden: number) => (graden * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2
    + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function bouwBekendePlaatsen(dagen: unknown[], profiel?: unknown): BekendePlaats[] {
  const plaatsen: BekendePlaats[] = [];
  const gezien = new Set<string>();
  const voegToe = (naam: string, coord: RouteCoord | null, dagIdx: number, soort: BekendePlaats['soort']) => {
    if (!coord || !naam) return;
    const sleutel = `${dagIdx}|${soort}|${naam.toLowerCase()}|${coord.lat.toFixed(2)}|${coord.lng.toFixed(2)}`;
    if (gezien.has(sleutel)) return;
    gezien.add(sleutel);
    plaatsen.push({ naam, lat: coord.lat, lng: coord.lng, dagIdx, soort });
  };
  const prof = objectVan(profiel);
  const vertrek = geldigeCoord(prof.vertrekLat, prof.vertrekLng);
  if (vertrek) voegToe(tekstVan(prof.vertrekLocatie) || 'Vertrek', vertrek, 0, 'vertrek');
  const lijst = Array.isArray(dagen) ? dagen : [];
  lijst.forEach((dagRuw, dagIdx) => {
    const dag = objectVan(dagRuw);
    const startCoord = geldigeCoord(dag.startpuntLat, dag.startpuntLng);
    if (startCoord) voegToe(tekstVan(dag.startpunt) || 'Start', startCoord, dagIdx, 'start');
    const eindCoord = coordVanObject(dag.eindpuntCoords) || geldigeCoord(dag.eindpuntLat, dag.eindpuntLng);
    if (eindCoord) voegToe(tekstVan(dag.eindpunt) || tekstVan(dag.titel) || `Dag ${dagIdx + 1}`, eindCoord, dagIdx, 'eind');
    for (const highlightRuw of Array.isArray(dag.extraHighlights) ? dag.extraHighlights : []) {
      const highlight = objectVan(highlightRuw);
      const coord = coordVanObject(highlight);
      if (coord) voegToe(tekstVan(highlight.naam) || tekstVan(highlight.titel) || 'Highlight', coord, dagIdx, 'highlight');
    }
    for (const campingRuw of [dag.acsiCamping, dag.camping, dag.overnachting]) {
      const camping = objectVan(campingRuw);
      const coord = coordVanObject(camping);
      const naam = tekstVan(camping.naam) || tekstVan(camping.name);
      if (coord && naam) voegToe(naam, coord, dagIdx, 'camping');
    }
  });
  return plaatsen;
}

export function vindDichtstbijzijndePlaats(
  coord: RouteCoord,
  plaatsen: BekendePlaats[],
  maxKm = 30,
  voorkeurDagIdx?: number
): { plaats: BekendePlaats; afstandKm: number } | null {
  const kandidaten = plaatsen
    .map((plaats) => ({ plaats, afstandKm: haversineKm(coord, { lat: plaats.lat, lng: plaats.lng }) }))
    .filter((kandidaat) => kandidaat.afstandKm <= maxKm)
    .sort((a, b) => a.afstandKm - b.afstandKm);
  if (kandidaten.length === 0) return null;
  const beste = kandidaten[0];
  if (voorkeurDagIdx !== undefined) {
    const voorkeur = kandidaten.find((kandidaat) => (
      kandidaat.plaats.dagIdx === voorkeurDagIdx && kandidaat.afstandKm <= beste.afstandKm + 1
    ));
    if (voorkeur) return voorkeur;
  }
  return beste;
}

export function dagDatumVan(dag: unknown, dagIndex: number, profiel?: unknown): string | null {
  const obj = objectVan(dag);
  const eigenDatum = tekstVan(obj.datum);
  const match = eigenDatum.match(/\d{4}-\d{2}-\d{2}/);
  if (match) return match[0];
  const startDatum = tekstVan(objectVan(profiel).startDatum);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDatum)) return null;
  const datum = new Date(`${startDatum}T00:00:00Z`);
  if (Number.isNaN(datum.getTime())) return null;
  datum.setUTCDate(datum.getUTCDate() + dagIndex);
  return datum.toISOString().slice(0, 10);
}

const MAANDEN_NL = [
  'januari', 'februari', 'maart', 'april', 'mei', 'juni',
  'juli', 'augustus', 'september', 'oktober', 'november', 'december',
];

export function formatDatumNl(datum: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datum);
  if (!match) return datum;
  const maandIndex = Number(match[2]) - 1;
  if (maandIndex < 0 || maandIndex > 11) return datum;
  return `${Number(match[3])} ${MAANDEN_NL[maandIndex]} ${match[1]}`;
}

export function maakFotoFeiten(fotos: unknown): FotoFeit[] {
  if (!Array.isArray(fotos)) return [];
  const feiten: FotoFeit[] = [];
  for (const fotoRuw of fotos) {
    const foto = objectVan(fotoRuw);
    const genomenOp = tekstVan(foto.genomenOp);
    const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})$/.exec(genomenOp);
    const locatieNaam = tekstVan(foto.locatieNaam);
    if (!match && !locatieNaam) continue;
    const locatieDagIdx = getalVan(foto.locatieDagIdx);
    feiten.push({
      genomenOp: match ? genomenOp : '',
      datum: match ? match[1] : '',
      tijd: match ? match[2] : '',
      ...(locatieNaam ? { locatieNaam } : {}),
      ...(locatieDagIdx !== null ? { locatieDagIdx } : {}),
    });
  }
  return feiten.sort((a, b) => {
    if (a.genomenOp && b.genomenOp) return a.genomenOp.localeCompare(b.genomenOp);
    if (a.genomenOp) return -1;
    if (b.genomenOp) return 1;
    return 0;
  });
}

function uniekeWaarden(waarden: string[]): string[] {
  return [...new Set(waarden.map((waarde) => waarde.trim()).filter(Boolean))];
}

export function bouwFotoMatch(input: {
  fotos?: unknown;
  dag: unknown;
  dagIndex: number;
  dagen?: unknown[];
  profiel?: unknown;
}): FotoMatch {
  const feiten = maakFotoFeiten(input.fotos);
  const verwachteDatum = dagDatumVan(input.dag, input.dagIndex, input.profiel);
  const fotoDatums = uniekeWaarden(feiten.map((feit) => feit.datum));
  const fotoTijden = uniekeWaarden(feiten.map((feit) => feit.tijd)).sort();
  const fotoLocaties = uniekeWaarden(feiten.map((feit) => feit.locatieNaam || ''));
  const locatieDagIds = feiten
    .map((feit) => feit.locatieDagIdx)
    .filter((waarde): waarde is number => typeof waarde === 'number' && Number.isFinite(waarde));
  const datumMismatch = Boolean(verwachteDatum && fotoDatums.length > 0 && fotoDatums.some((datum) => datum !== verwachteDatum));
  const locatieMismatch = locatieDagIds.some((dagIdx) => dagIdx !== input.dagIndex);
  let voorgesteldeDagIdx: number | null = null;
  const dagen = Array.isArray(input.dagen) ? input.dagen : [];
  if (datumMismatch && fotoDatums.length > 0) {
    const matchIdx = dagen.findIndex((dag, idx) => (
      idx !== input.dagIndex
      && Boolean(fotoDatums.find((datum) => datum === dagDatumVan(dag, idx, input.profiel)))
    ));
    if (matchIdx >= 0) voorgesteldeDagIdx = matchIdx;
  }
  if (voorgesteldeDagIdx === null && locatieMismatch) {
    const locatieIdx = locatieDagIds.find((dagIdx) => dagIdx !== input.dagIndex && dagIdx >= 0 && dagIdx < dagen.length);
    if (locatieIdx !== undefined) voorgesteldeDagIdx = locatieIdx;
  }
  let voorgesteldeDagLabel: string | null = null;
  if (voorgesteldeDagIdx !== null) {
    const doelDag = objectVan(dagen[voorgesteldeDagIdx]);
    voorgesteldeDagLabel = tekstVan(doelDag.dagNr) || `Dag ${voorgesteldeDagIdx + 1}`;
    const doelTitel = tekstVan(doelDag.titel);
    if (doelTitel) voorgesteldeDagLabel += ` - ${doelTitel}`;
  }
  return {
    heeftFotogegevens: feiten.length > 0,
    verwachteDatum,
    fotoDatums,
    fotoTijden,
    fotoLocaties,
    datumMismatch,
    locatieMismatch,
    voorgesteldeDagIdx,
    voorgesteldeDagLabel,
  };
}

export function bepaalVerhaalBron(fotos: unknown): VerhaalBronType {
  const feiten = maakFotoFeiten(fotos);
  if (feiten.length === 0) return 'planning';
  const heeftDatum = feiten.some((feit) => Boolean(feit.datum));
  const heeftLocatie = feiten.some((feit) => Boolean(feit.locatieNaam));
  if (!heeftDatum || !heeftLocatie) return 'fotos+planning';
  return 'fotos';
}

function decimeerPad(pad: RouteCoord[], maxPunten = 90): RouteCoord[] {
  if (pad.length <= maxPunten) return pad;
  const stap = (pad.length - 1) / (maxPunten - 1);
  const uit: RouteCoord[] = [];
  for (let i = 0; i < maxPunten; i += 1) uit.push(pad[Math.round(i * stap)]);
  return uit;
}

export function bouwDagRouteData(input: {
  dag: unknown;
  dagIndex: number;
  dagen?: unknown[];
  profiel?: unknown;
  routeGeometry?: Array<[number, number]> | null;
}): DagRouteData {
  const dag = objectVan(input.dag);
  const profiel = objectVan(input.profiel);
  const dagen = Array.isArray(input.dagen) ? input.dagen : [];
  const vorigeDag = input.dagIndex > 0 ? objectVan(dagen[input.dagIndex - 1]) : {};
  const startLabel = tekstVan(dag.startpunt) || tekstVan(vorigeDag.eindpunt) || tekstVan(profiel.vertrekLocatie) || 'Vertrek';
  const eindLabel = tekstVan(dag.eindpunt) || tekstVan(profiel.bestemming) || 'Aankomst';
  const startCoord = begincoord(dag, input.dagIndex, dagen, profiel);
  const eindCoord = dagEindCoord(dag);

  const stops: DagRouteStop[] = [];
  const seen = new Set<string>();
  for (const highlight of Array.isArray(dag.extraHighlights) ? dag.extraHighlights : []) {
    const obj = objectVan(highlight);
    const coord = coordVanObject(obj);
    const label = tekstVan(obj.naam) || tekstVan(obj.titel);
    if (!coord || !label) continue;
    const key = `${label.toLowerCase()}|${coord.lat.toFixed(2)}|${coord.lng.toFixed(2)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    stops.push({ label, coord, soort: 'highlight' });
    if (stops.length >= 3) break;
  }
  const camping = objectVan(dag.acsiCamping && typeof dag.acsiCamping === 'object' ? dag.acsiCamping : dag.overnachting);
  const campingCoord = coordVanObject(camping);
  const campingNaam = tekstVan(camping.naam) || tekstVan(camping.name);
  if (campingCoord && campingNaam) {
    const key = `${campingNaam.toLowerCase()}|${campingCoord.lat.toFixed(2)}|${campingCoord.lng.toFixed(2)}`;
    if (!seen.has(key)) stops.push({ label: campingNaam, coord: campingCoord, soort: 'overnachting' });
  }

  let pad: RouteCoord[] = [];
  const geometrie = Array.isArray(input.routeGeometry) ? input.routeGeometry : [];
  if (startCoord && eindCoord && geometrie.length > 2) {
    let startIdx = 0;
    let eindIdx = geometrie.length - 1;
    let startAfstand = Infinity;
    let eindAfstand = Infinity;
    for (let i = 0; i < geometrie.length; i += 1) {
      const punt = geometrie[i];
      if (!Array.isArray(punt) || punt.length < 2) continue;
      const coord = geldigeCoord(punt[0], punt[1]);
      if (!coord) continue;
      const ds = afstandCoord(coord, startCoord);
      const de = afstandCoord(coord, eindCoord);
      if (ds < startAfstand) { startAfstand = ds; startIdx = i; }
      if (de < eindAfstand) { eindAfstand = de; eindIdx = i; }
    }
    if (Number.isFinite(startAfstand) && Number.isFinite(eindAfstand) && Math.abs(eindIdx - startIdx) > 1) {
      const van = Math.min(startIdx, eindIdx);
      const tot = Math.max(startIdx, eindIdx);
      const stuk = geometrie.slice(van, tot + 1);
      const coords = stuk
        .map((punt) => (Array.isArray(punt) && punt.length >= 2 ? geldigeCoord(punt[0], punt[1]) : null))
        .filter((coord): coord is RouteCoord => Boolean(coord));
      if (coords.length > 1) {
        pad = eindIdx >= startIdx ? coords : coords.reverse();
      }
    }
  }
  if (pad.length === 0) {
    const basis = [startCoord, ...stops.map((stop) => stop.coord), eindCoord]
      .filter((coord): coord is RouteCoord => Boolean(coord));
    pad = basis;
  }

  return {
    startLabel,
    eindLabel,
    startCoord,
    eindCoord,
    stops,
    pad: decimeerPad(pad),
  };
}
