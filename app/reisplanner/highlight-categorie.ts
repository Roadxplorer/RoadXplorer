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
const UITZICHT_RE = /(uitzicht|uitkijk|panorama|viewpoint|view point|observatie|bergpas|mountain pass|pass|kloof|canyon|rots|rotspartij)/;
const FJORD_RE = /(fjord|kust|coast|zeekust)/;
const NATUUR_RE = /(natuur|nature|nationaal park|national park|park|berg|gebergte|bergketen|fjord|kust|coast|meer|lake|rivier|river|bos|forest|vallei|valley|gletsjer|glacier|strand|beach|eiland|island|wildlife|dieren|woestijn|desert|grot|cave)/;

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
  if (naamWaterval && (naamWandel || (WANDEL_RE.test(cat) && WANDEL_RE.test(beschrijving)))) return 'Wandeling';
  if (naamWaterval) return 'Waterval';
  if (naamWandel) return 'Wandeling';
  if (FJORD_RE.test(naam)) {
    if (UITZICHT_RE.test(beschrijving) || UITZICHT_RE.test(cat)) return 'Uitzicht';
    return 'Natuur';
  }

  if (WATERVAL_RE.test(cat)) return 'Waterval';
  if (WANDEL_RE.test(cat)) return 'Wandeling';
  if (CULTUUR_RE.test(cat)) return 'Cultuur';
  if (UITZICHT_RE.test(cat)) return 'Uitzicht';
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
