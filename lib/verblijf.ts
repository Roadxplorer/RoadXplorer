export type VerblijfType = 'camping' | 'camperplaats' | 'hotel' | 'bnb' | 'vakantiehuis' | 'overig';

export function bepaalVerblijfType(accommodatie: any): VerblijfType {
  if (!accommodatie) return 'camping';
  const expliciet = String(accommodatie?.verblijfType || accommodatie?.verblijftype || '').trim().toLowerCase();
  if (expliciet === 'camping' || expliciet === 'camperplaats' || expliciet === 'hotel' || expliciet === 'bnb' || expliciet === 'vakantiehuis' || expliciet === 'overig') {
    return expliciet;
  }
  const tekst = `${accommodatie?.kenmerk || ''} ${accommodatie?.type || ''} ${accommodatie?.categorie || ''} ${accommodatie?.naam || ''} ${accommodatie?.beschrijving || ''}`.toLowerCase();
  if (/bed\s*&\s*breakfast|\bb\s*&\s*b\b|\bbnb\b|bed and breakfast/.test(tekst)) return 'bnb';
  if (/vakantiehuis|vakantiewoning|chalet|appartement|bungalow|villa|gîte|gite/.test(tekst)) return 'vakantiehuis';
  if (/hotel|hostel|pension/.test(tekst)) return 'hotel';
  if (/camperplaats|camperparking|aire|stellplatz|gratis overnachten|vrije overnachting/.test(tekst)) return 'camperplaats';
  if (/camping|campsite|tent/.test(tekst)) return 'camping';
  return 'camping';
}

export function isHotelVerblijf(type: VerblijfType): boolean {
  return type === 'hotel' || type === 'bnb' || type === 'vakantiehuis';
}

export function verblijfTypeLabel(type: VerblijfType): string {
  switch (type) {
    case 'hotel': return 'Hotel';
    case 'bnb': return 'B&B';
    case 'vakantiehuis': return 'Vakantiehuis';
    case 'camperplaats': return 'Camperplaats';
    case 'camping': return 'Camping';
    default: return 'Overnachting';
  }
}
