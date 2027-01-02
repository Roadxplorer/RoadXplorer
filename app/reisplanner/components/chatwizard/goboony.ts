export const GOBOONY_HUURCAMPER_LABEL = 'Camper huren via Goboony';
export const GOBOONY_HUURCARAVAN_LABEL = 'Caravan huren via Goboony';
export const GOBOONY_RADIUS_KM = 30;

function bouwGoboonyUrl(vertrekLocatie: string, straalKm: number, voertuigtype?: 'caravan'): string {
  const basis = 'https://www.goboony.nl/campers/';
  const locatie = String(vertrekLocatie || '').trim();
  const params = new URLSearchParams();
  if (locatie) {
    params.set('location', locatie);
    params.set('radius', String(straalKm));
  }
  if (voertuigtype) params.append('motorhome_type[]', voertuigtype);
  const query = params.toString().replace(/\+/g, '%20');
  return query ? `${basis}?${query}` : basis;
}

export function bouwGoboonyHuurcamperUrl(vertrekLocatie: string, straalKm = GOBOONY_RADIUS_KM): string {
  return bouwGoboonyUrl(vertrekLocatie, straalKm);
}

export function bouwGoboonyHuurcaravanUrl(vertrekLocatie: string, straalKm = GOBOONY_RADIUS_KM): string {
  return bouwGoboonyUrl(vertrekLocatie, straalKm, 'caravan');
}
