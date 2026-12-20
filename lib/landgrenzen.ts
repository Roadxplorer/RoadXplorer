export type MeerlandenWaarschuwing = {
  id: string;
  titel: string;
  tekst: string;
};

// Statische buurlandrelaties voor de landen in WORLD_DESTINATIONS (Europa).
// Alleen gebruikt voor informatieve waarschuwingen; landen worden nooit geblokkeerd.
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

const FERRY_LANDEN = new Set(['Ierland', 'IJsland']);
const LAND_NAMEN = new Set(Object.keys(LAND_GRENZEN));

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
    if (nachten < lijst.length * 2) {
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
