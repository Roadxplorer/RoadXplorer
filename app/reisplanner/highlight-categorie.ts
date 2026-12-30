export const HIGHLIGHT_CATEGORIEEN = ['Natuur', 'Waterval', 'Uitzicht', 'Wandeling', 'Cultuur'] as const;

export type HighlightCategorie = (typeof HIGHLIGHT_CATEGORIEEN)[number];
export type GenormaliseerdeHighlightCategorie = HighlightCategorie | 'Overig';

export const HIGHLIGHT_CATEGORIE_FILTERS = ['Alle', ...HIGHLIGHT_CATEGORIEEN] as const;

function normaliseer(value: unknown): string {
  return typeof value === 'string'
    ? value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()
    : '';
}

const WATERVAL_RE = /(waterval|waterfall|foss|fosse|fossen)/;
const WANDEL_RE = /(wandel|hike|hiking|trail|walking|trektocht|wandelpad|wandelroute)/;
const CULTUUR_RE = /(cultuur|culture|historie|history|museum|monument|kasteel|castle|kerk|church|architectuur|architecture|stad|dorp|fort|burcht)/;
const CULTUUR_NAAM_RE = /(museum|kasteel|slot|kerk|kathedraal|cathedral|domkerk|fort|burcht|monument|stadhuis|theater|paleis|archief)/;
const UITZICHT_RE = /(uitzicht|uitkijk|panorama|viewpoint|view point|observatie|bergpas|mountain pass|pass|kloof|canyon|rots|rotspartij)/;
const UITZICHT_NAAM_RE = /(uitzicht|uitkijk|panorama|viewpoint|view point|toren|bergpas|kloof|canyon)/;
const FJORD_RE = /(fjord|kust|coast|zeekust)/;
const NATUUR_RE = /(natuur|nature|nationaal park|national park|park|berg|gebergte|bergketen|fjord|kust|coast|meer|lake|rivier|river|bos|forest|vallei|valley|gletsjer|glacier|strand|beach|eiland|island|wildlife|dieren|woestijn|desert|grot|cave)/;
const NATUUR_TOKEN_RE = /\b(nationaal|park|meer|lake|berg|gebergte|fjord|kust|coast|bos|forest|vallei|valley|gletsjer|strand|beach|rivier|river|wildlife|natuur|nature|grot|cave|woestijn|desert|eiland|island)\b/;

function categorieUitContext(context: string): HighlightCategorie | null {
  const heeftWaterval = WATERVAL_RE.test(context);
  const heeftWandel = WANDEL_RE.test(context);
  if (heeftWaterval && heeftWandel) return 'Wandeling';
  if (heeftWaterval) return 'Waterval';
  if (heeftWandel) return 'Wandeling';
  if (CULTUUR_RE.test(context)) return 'Cultuur';
  if (UITZICHT_RE.test(context)) return 'Uitzicht';
  if (NATUUR_RE.test(context)) return 'Natuur';
  return null;
}

export function normaliseerHighlightCategorie(
  waarde: unknown,
  context?: { naam?: unknown; beschrijving?: unknown }
): GenormaliseerdeHighlightCategorie {
  const cat = normaliseer(waarde);
  const naam = normaliseer(context?.naam);
  const beschrijving = normaliseer(context?.beschrijving);

  const naamWaterval = WATERVAL_RE.test(naam);
  const naamWandel = WANDEL_RE.test(naam);
  if (naamWaterval) {
    if (naamWandel || (WANDEL_RE.test(cat) && WANDEL_RE.test(beschrijving))) return 'Wandeling';
    return 'Waterval';
  }
  if (CULTUUR_NAAM_RE.test(naam)) return 'Cultuur';
  if (UITZICHT_NAAM_RE.test(naam)) return 'Uitzicht';
  if (naamWandel) return 'Wandeling';
  if (FJORD_RE.test(naam)) {
    if (UITZICHT_RE.test(beschrijving) || UITZICHT_RE.test(cat)) return 'Uitzicht';
    return 'Natuur';
  }
  if (NATUUR_TOKEN_RE.test(naam)) {
    if (WATERVAL_RE.test(cat) || WATERVAL_RE.test(beschrijving)) return 'Waterval';
    if (WANDEL_RE.test(cat)) return 'Wandeling';
    return 'Natuur';
  }

  if (UITZICHT_RE.test(cat)) return 'Uitzicht';
  if (WATERVAL_RE.test(cat)) return 'Waterval';
  if (WANDEL_RE.test(cat)) return 'Wandeling';
  if (CULTUUR_RE.test(cat)) return 'Cultuur';
  if (FJORD_RE.test(cat)) {
    if (WANDEL_RE.test(beschrijving)) return 'Wandeling';
    if (UITZICHT_RE.test(beschrijving)) return 'Uitzicht';
    return 'Natuur';
  }
  if (NATUUR_RE.test(cat)) return 'Natuur';

  const uitContext = categorieUitContext(`${naam} ${beschrijving}`);
  if (uitContext) return uitContext;
  return 'Overig';
}

export function isCanoniekeHighlightCategorie(waarde: unknown): waarde is HighlightCategorie {
  return typeof waarde === 'string' && (HIGHLIGHT_CATEGORIEEN as readonly string[]).includes(waarde);
}

/**
 * Leidt af welke highlightcategorieën passen bij de gekozen interesses en sfeer.
 * Alleen concrete inhoudelijke interesses tellen mee; generieke interesses zoals
 * "Fotogenieke plekken" beperken de categorieën niet. Null = geen beperking.
 */
export function bepaalToegestaneHighlightCategorieen(profiel: {
  specifiekeInteresses?: unknown;
  sfeer?: unknown;
} | null | undefined): HighlightCategorie[] | null {
  const interesses = (Array.isArray(profiel?.specifiekeInteresses) ? profiel.specifiekeInteresses : [])
    .map((v) => normaliseer(v))
    .filter(Boolean);
  const sfeer = (Array.isArray(profiel?.sfeer) ? profiel.sfeer : [])
    .map((v) => normaliseer(v))
    .filter(Boolean);
  if (interesses.length === 0 && sfeer.length === 0) return null;

  const toegestaan = new Set<HighlightCategorie>();
  for (const interesse of interesses) {
    if (/(waterval|waterfall|foss)/.test(interesse)) toegestaan.add('Waterval');
    if (/(uitzicht|panorama|viewpoint)/.test(interesse)) toegestaan.add('Uitzicht');
    if (/(meren|fjorden|fjord|lake|meer)/.test(interesse)) {
      toegestaan.add('Natuur');
      toegestaan.add('Uitzicht');
    }
    if (/(wandel|hike|trail|trek)/.test(interesse)) toegestaan.add('Wandeling');
    if (/(wildlife|natuur|dieren)/.test(interesse)) toegestaan.add('Natuur');
    if (/(strand|kust|zonsondergang|haven)/.test(interesse)) {
      toegestaan.add('Natuur');
      toegestaan.add('Uitzicht');
      toegestaan.add('Wandeling');
    }
    if (/(historische|musea|museum|cultuur|steden|stad)/.test(interesse)) toegestaan.add('Cultuur');
  }
  for (const s of sfeer) {
    if (s.includes('natuur')) {
      toegestaan.add('Natuur');
      toegestaan.add('Waterval');
      toegestaan.add('Uitzicht');
    }
    if (s.includes('steden') || s.includes('cultuur')) toegestaan.add('Cultuur');
    if (s.includes('kust') || s.includes('strand')) {
      toegestaan.add('Natuur');
      toegestaan.add('Uitzicht');
      toegestaan.add('Wandeling');
    }
    if (s.includes('avontuur') || s.includes('hike')) {
      toegestaan.add('Wandeling');
      toegestaan.add('Waterval');
      toegestaan.add('Uitzicht');
      toegestaan.add('Natuur');
    }
  }
  return toegestaan.size > 0 ? [...toegestaan] : null;
}
