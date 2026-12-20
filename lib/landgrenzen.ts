export type MeerlandenWaarschuwing = {
  id: string;
  titel: string;
  tekst: string;
};

// Statische buurlandrelaties voor de landen in WORLD_DESTINATIONS (Europa).
// Gebruikt voor informatieve waarschuwingen over routevolgorde; harde
// combineerbaarheid loopt via LAND_REISGEBIED hieronder.
const LAND_GRENZEN: Record<string, string[]> = {
  Noorwegen: ['Zweden', 'Finland'],
  Zweden: ['Noorwegen', 'Finland', 'Denemarken'],
  Finland: ['Noorwegen', 'Zweden'],
  Denemarken: ['Duitsland', 'Zweden'],
  Duitsland: ['Denemarken', 'België', 'Frankrijk', 'Zwitserland', 'Oostenrijk', 'Tsjechië', 'Polen'],
  België: ['Frankrijk', 'Duitsland'],
  Frankrijk: ['België', 'Duitsland', 'Zwitserland', 'Italië', 'Spanje'],
  Spanje: ['Frankrijk', 'Portugal'],
  Portugal: ['Spanje'],
  Italië: ['Frankrijk', 'Zwitserland', 'Oostenrijk'],
  Zwitserland: ['Frankrijk', 'Duitsland', 'Oostenrijk', 'Italië'],
  Oostenrijk: ['Duitsland', 'Zwitserland', 'Italië', 'Tsjechië', 'Hongarije'],
  Tsjechië: ['Duitsland', 'Polen', 'Oostenrijk', 'Hongarije'],
  Polen: ['Duitsland', 'Tsjechië'],
  Hongarije: ['Oostenrijk', 'Tsjechië', 'Kroatië'],
  Kroatië: ['Hongarije'],
  Griekenland: ['Turkije'],
  Turkije: ['Griekenland'],
  IJsland: [],
  Ierland: [],
};

const FERRY_LANDEN = new Set(['Ierland', 'IJsland', 'Marokko']);
const LAND_NAMEN = new Set(Object.keys(LAND_GRENZEN));

// Reisgebieden: landen die in één doorlopende autoreis te combineren zijn.
// Transitleden door landen buiten de lijst zijn toegestaan; veerbootverbindingen
// (Ierland, IJsland, Marokko) vallen binnen Europa. Overzeese of niet met de
// auto/veerboot verbonden landen vormen een eigen reisgebied.
export const LAND_REISGEBIED: Record<string, string> = {
  Noorwegen: 'europa',
  Frankrijk: 'europa',
  Italië: 'europa',
  Spanje: 'europa',
  Oostenrijk: 'europa',
  Duitsland: 'europa',
  Zwitserland: 'europa',
  Kroatië: 'europa',
  Zweden: 'europa',
  Denemarken: 'europa',
  Portugal: 'europa',
  België: 'europa',
  Finland: 'europa',
  Ierland: 'europa',
  IJsland: 'europa',
  Polen: 'europa',
  Tsjechië: 'europa',
  Hongarije: 'europa',
  Griekenland: 'europa',
  Turkije: 'europa',
  Marokko: 'europa',
  Canada: 'noord-amerika',
  'Verenigde Staten': 'noord-amerika',
  Brazilië: 'zuid-amerika',
  Argentinië: 'zuid-amerika',
  Chili: 'zuid-amerika',
  Peru: 'zuid-amerika',
  Colombia: 'zuid-amerika',
  Ecuador: 'zuid-amerika',
  Australië: 'australie',
  'Nieuw-Zeeland': 'nieuw-zeeland',
  'Zuid-Afrika': 'zuidelijk-afrika',
  Namibië: 'zuidelijk-afrika',
  Botswana: 'zuidelijk-afrika',
  Egypte: 'egypte',
  Kenia: 'oost-afrika',
  Tanzania: 'oost-afrika',
  Malawi: 'oost-afrika',
  Thailand: 'zuidoost-azie',
  Vietnam: 'zuidoost-azie',
  Maleisië: 'zuidoost-azie',
  Indonesië: 'zuidoost-azie',
  India: 'india-nepal',
  Nepal: 'india-nepal',
  'Sri Lanka': 'sri-lanka',
  Japan: 'japan',
};

export const REISGEBIED_LABELS: Record<string, string> = {
  europa: 'Europa & Marokko',
  'noord-amerika': 'Noord-Amerika',
  'zuid-amerika': 'Zuid-Amerika',
  'zuidelijk-afrika': 'Zuidelijk Afrika',
  'oost-afrika': 'Oost-Afrika',
  egypte: 'Egypte',
  'zuidoost-azie': 'Zuidoost-Azië',
  'india-nepal': 'India & Nepal',
  'sri-lanka': 'Sri Lanka',
  japan: 'Japan',
  australie: 'Australië',
  'nieuw-zeeland': 'Nieuw-Zeeland',
};

// Representatieve coördinaten per landcode als [latitude, longitude], gebruikt
// voor de meerlanden-routepreview in het live reisverslag.
export const LAND_CENTRA: Record<string, [number, number]> = {
  NO: [65.0, 11.0], FR: [46.6, 2.4], IT: [42.8, 12.5], ES: [40.0, -3.7], AT: [47.6, 14.1],
  DE: [51.1, 10.4], CH: [46.8, 8.2], HR: [45.1, 15.5], SE: [62.0, 15.0], DK: [56.0, 10.0],
  PT: [39.5, -8.0], BE: [50.6, 4.6], FI: [64.0, 26.0], IS: [65.0, -19.0], IE: [53.2, -8.0],
  PL: [52.0, 19.4], CZ: [49.8, 15.5], HU: [47.2, 19.5], GR: [39.0, 22.0], TR: [39.0, 35.0],
  CA: [56.0, -106.0], US: [39.0, -98.0], BR: [-14.0, -52.0], AR: [-34.0, -64.0], CL: [-33.0, -71.0],
  PE: [-10.0, -76.0], CO: [4.0, -73.0], EC: [-1.5, -78.0], AU: [-25.0, 134.0], NZ: [-41.0, 174.0],
  ZA: [-29.0, 25.0], NA: [-22.0, 17.0], MA: [32.0, -6.0], EG: [26.0, 30.0], KE: [0.0, 38.0],
  TZ: [-6.0, 35.0], BW: [-22.0, 24.0], MW: [-13.0, 34.0], TH: [15.0, 101.0], JP: [36.0, 138.0],
  IN: [22.0, 79.0], VN: [16.0, 108.0], ID: [-2.0, 118.0], MY: [4.0, 102.0], LK: [7.8, 80.7],
  NP: [28.0, 84.0],
};

export function landReisgebied(naam: string): { id: string; label: string } | null {
  const sleutel = String(naam || '').trim();
  const id = LAND_REISGEBIED[sleutel];
  if (!id) return null;
  return { id, label: REISGEBIED_LABELS[id] || id };
}

export type LandenCombinatie = {
  compatibel: boolean;
  conflicten: string[];
  reisgebiedLabel: string | null;
  melding: string | null;
};

export function controleerLandenCombinatie(landen: string[]): LandenCombinatie {
  const lijst = (landen || []).map((l) => String(l || '').trim()).filter(Boolean);
  const bekend = lijst
    .map((naam) => ({ naam, gebied: landReisgebied(naam) }))
    .filter((item): item is { naam: string; gebied: { id: string; label: string } } => Boolean(item.gebied));
  if (bekend.length <= 1) {
    return {
      compatibel: true,
      conflicten: [],
      reisgebiedLabel: bekend[0]?.gebied.label ?? null,
      melding: null,
    };
  }
  const eerste = bekend[0];
  const conflicten = bekend.filter((item) => item.gebied.id !== eerste.gebied.id);
  if (conflicten.length === 0) {
    return {
      compatibel: true,
      conflicten: [],
      reisgebiedLabel: eerste.gebied.label,
      melding: null,
    };
  }
  const conflictNamen = Array.from(new Set(conflicten.map((item) => item.naam)));
  const andereGebieden = Array.from(new Set(conflicten.map((item) => item.gebied.label)));
  const melding = `${conflictNamen.join(' en ')} ${conflictNamen.length === 1 ? 'ligt' : 'liggen'} niet in hetzelfde reisgebied als ${eerste.naam} (${eerste.gebied.label} t.o.v. ${andereGebieden.join(', ')}). Combineer alleen landen die in één autoreis te bereiken zijn en verwijder ${conflictNamen.join(', ')}.`;
  return {
    compatibel: false,
    conflicten: conflictNamen,
    reisgebiedLabel: eerste.gebied.label,
    melding,
  };
}

export function kanLandToevoegen(
  lijst: string[],
  naam: string,
): { toegestaan: boolean; conflictMet?: string; reisgebiedLabel?: string; melding?: string } {
  const doel = landReisgebied(naam);
  if (!doel) return { toegestaan: true };
  const bestaand = (lijst || [])
    .map((l) => ({ naam: l, gebied: landReisgebied(l) }))
    .filter((item): item is { naam: string; gebied: { id: string; label: string } } => Boolean(item.gebied));
  const eerste = bestaand[0];
  if (!eerste) return { toegestaan: true, reisgebiedLabel: doel.label };
  if (eerste.gebied.id === doel.id) return { toegestaan: true, reisgebiedLabel: doel.label };
  return {
    toegestaan: false,
    conflictMet: eerste.naam,
    reisgebiedLabel: eerste.gebied.label,
    melding: `${naam} (${doel.label}) valt niet in hetzelfde reisgebied als ${eerste.naam} (${eerste.gebied.label}). Combineer alleen landen binnen één reisgebied; verwijder eerst de gekozen landen om een ander reisgebied te kiezen.`,
  };
}

function zijnBuren(a: string, b: string): boolean {
  return Boolean(LAND_GRENZEN[a]?.includes(b) || LAND_GRENZEN[b]?.includes(a));
}

function isVerbondenComponent(landen: string[]): boolean {
  const bekend = landen.filter((l) => LAND_NAMEN.has(l));
  if (bekend.length <= 1) return true;
  const gezien = new Set<string>([bekend[0]]);
  const wachtrij = [bekend[0]];
  while (wachtrij.length > 0) {
    const huidig = wachtrij.shift()!;
    for (const buur of LAND_GRENZEN[huidig] || []) {
      if (bekend.includes(buur) && !gezien.has(buur)) {
        gezien.add(buur);
        wachtrij.push(buur);
      }
    }
  }
  return bekend.every((l) => gezien.has(l));
}

// Echt te kort voor meerdere landen: gemiddeld minder dan 2 nachten per land.
// Alleen dan vraagt de wizard om expliciete bevestiging van weinig nachten;
// een krappe maar werkbare verdeling (2-3 nachten per land) blijft informatief.
export function heeftEchtTeWeinigNachten(landen: string[], nachten?: number | null): boolean {
  const lijst = (landen || []).map((l) => String(l || '').trim()).filter(Boolean);
  const aantal = Number(nachten) || 0;
  return lijst.length >= 2 && aantal > 0 && aantal < lijst.length * 2;
}

export function meerlandenWaarschuwingen(
  landen: string[],
  opties?: { nachten?: number | null; isFlyDrive?: boolean },
): MeerlandenWaarschuwing[] {
  const lijst = (landen || []).map((l) => String(l || '').trim()).filter(Boolean);
  if (lijst.length <= 1) return [];
  const waarschuwingen: MeerlandenWaarschuwing[] = [];

  // Niet-aangrenzende opeenvolgende landen (informatief, geen blokkade)
  const nietAangrenzend: string[] = [];
  for (let i = 0; i < lijst.length - 1; i++) {
    const a = lijst[i];
    const b = lijst[i + 1];
    if (LAND_NAMEN.has(a) && LAND_NAMEN.has(b) && !zijnBuren(a, b)) {
      nietAangrenzend.push(`${a} → ${b}`);
    }
  }
  if (nietAangrenzend.length > 0 || !isVerbondenComponent(lijst)) {
    waarschuwingen.push({
      id: 'niet-aangrenzend',
      titel: 'Extra doorreisdagen',
      tekst: nietAangrenzend.length > 0
        ? `${nietAangrenzend.join(', ')} ligt niet direct aan elkaar. ReX plant extra doorreisdagen of een veerboot in.`
        : 'Niet alle gekozen landen liggen aan elkaar. ReX plant extra doorreisdagen of een veerboot in.',
    });
  }

  // Ferry-hint voor eilanden
  const ferryLanden = lijst.filter((l) => FERRY_LANDEN.has(l));
  if (ferryLanden.length > 0) {
    waarschuwingen.push({
      id: 'ferry',
      titel: 'Veerboot nodig',
      tekst: `Voor ${ferryLanden.join(', ')} is waarschijnlijk een veerboot of vliegverbinding nodig; ReX neemt dit mee in de route.`,
    });
  }

  // Aantal landen vs reisduur (alleen als nachten bekend zijn)
  if (opties?.nachten != null && opties.nachten > 0) {
    const nachten = opties.nachten;
    const maxAdvies = nachten <= 7 ? 2 : nachten <= 13 ? 3 : 4;
    if (lijst.length > maxAdvies) {
      waarschuwingen.push({
        id: 'veel-landen',
        titel: 'Ambitieuze route',
        tekst: `${lijst.length} landen in ${nachten} nachten is ambitieus. ReX plant kortere stops en meer reisdagen.`,
      });
    }
    if (heeftEchtTeWeinigNachten(lijst, nachten)) {
      waarschuwingen.push({
        id: 'weinig-nachten',
        titel: 'Weinig nachten per land',
        tekst: `Er zijn gemiddeld minder dan 2 nachten per land. ReX plant kortere stops; overweeg extra nachten of minder landen.`,
      });
    } else if (nachten < lijst.length * 3) {
      waarschuwingen.push({
        id: 'krappe-verdeling',
        titel: 'Krappe nachtverdeling',
        tekst: `Er zijn ongeveer ${Math.max(2, Math.floor(nachten / lijst.length))} nachten per land. ReX verdeelt de dagen zo evenwichtig mogelijk.`,
      });
    }
  }

  // Tol/vignet-tip (alleen informatief)
  const vignetLanden = lijst.filter((l) => ['Oostenrijk', 'Zwitserland', 'Tsjechië', 'Hongarije'].includes(l));
  if (vignetLanden.length > 0) {
    waarschuwingen.push({
      id: 'vignet',
      titel: 'Tol & vignet',
      tekst: `Voor ${vignetLanden.join(', ')} is mogelijk een vignet of tol nodig; ReX neemt dit mee in de voorzieningen en kostenindicatie.`,
    });
  }

  return waarschuwingen;
}
