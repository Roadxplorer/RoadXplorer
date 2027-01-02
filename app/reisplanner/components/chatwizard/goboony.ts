export const GOBOONY_HUURCAMPER_LABEL = 'Camper huren via Goboony';
export const GOBOONY_RADIUS_KM = 30;

export function bouwGoboonyHuurcamperUrl(vertrekLocatie: string, straalKm = GOBOONY_RADIUS_KM): string {
  const basis = 'https://www.goboony.nl/campers/';
  const locatie = String(vertrekLocatie || '').trim();
  if (!locatie) return basis;
  const params = new URLSearchParams();
  params.set('location', locatie);
  params.set('radius', String(straalKm));
  return `${basis}?${params.toString().replace(/\+/g, '%20')}`;
}
