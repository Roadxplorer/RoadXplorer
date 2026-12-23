const FOTO_FALLBACK = 'https://images.unsplash.com/photo-1523987355523-c7b5b0dd90a7?auto=format&fit=crop&w=600&q=80';

export const VOERTUIG_FOTOS: Record<string, string> = {
  buscamper: FOTO_FALLBACK,
  alkoof: 'https://images.unsplash.com/photo-1533873984035-25970ab07461?auto=format&fit=crop&w=600&q=80',
  half_integraal: 'https://images.unsplash.com/photo-1517824806704-9040b037703b?auto=format&fit=crop&w=600&q=80',
  integraal: 'https://images.unsplash.com/photo-1543362906-acfc16c67564?auto=format&fit=crop&w=600&q=80',
  camper: 'https://images.unsplash.com/photo-1527786356703-4b100091cd2c?auto=format&fit=crop&w=600&q=80',
  caravan: 'https://images.unsplash.com/photo-1516939884455-1445c8652f83?auto=format&fit=crop&w=600&q=80',
  mini_caravan: 'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=600&q=80',
  vouwwagen: 'https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?auto=format&fit=crop&w=600&q=80',
  auto: 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=600&q=80',
};

export const VOERTUIG_FOTO_FALLBACK = FOTO_FALLBACK;

export function kiesVoertuigFoto(profiel: any): string {
  const type = String(profiel?.voertuigType || '').toLowerCase();
  const camperType = String(profiel?.camperType || '').toLowerCase();
  const caravanType = String(profiel?.caravanType || '').toLowerCase();

  if (type === 'eigen_camper') {
    if (camperType.includes('bus')) return VOERTUIG_FOTOS.buscamper;
    if (camperType.includes('alkoof')) return VOERTUIG_FOTOS.alkoof;
    if (camperType.includes('half')) return VOERTUIG_FOTOS.half_integraal;
    if (camperType.includes('integraal')) return VOERTUIG_FOTOS.integraal;
    return VOERTUIG_FOTOS.camper;
  }
  if (type === 'eigen_caravan') {
    if (caravanType.includes('vouw')) return VOERTUIG_FOTOS.vouwwagen;
    if (caravanType.includes('mini') || caravanType.includes('compact')) return VOERTUIG_FOTOS.mini_caravan;
    return VOERTUIG_FOTOS.caravan;
  }
  if (type === 'eigen_auto') return VOERTUIG_FOTOS.auto;

  // Huurvoertuigen: gebruik de echte listingfoto als die er is, anders het typebeeld.
  if (profiel?.gekozenHuurVoertuig?.foto) return String(profiel.gekozenHuurVoertuig.foto);
  if (type === 'huur_caravan') {
    if (caravanType.includes('vouw')) return VOERTUIG_FOTOS.vouwwagen;
    if (caravanType.includes('mini') || caravanType.includes('compact')) return VOERTUIG_FOTOS.mini_caravan;
    return VOERTUIG_FOTOS.caravan;
  }
  if (type === 'huur_auto' || type === 'fly_drive') return VOERTUIG_FOTOS.auto;
  if (type === 'huur_camper') {
    if (camperType.includes('bus')) return VOERTUIG_FOTOS.buscamper;
    if (camperType.includes('alkoof')) return VOERTUIG_FOTOS.alkoof;
    if (camperType.includes('half')) return VOERTUIG_FOTOS.half_integraal;
    if (camperType.includes('integraal')) return VOERTUIG_FOTOS.integraal;
    return VOERTUIG_FOTOS.camper;
  }
  return VOERTUIG_FOTOS.buscamper;
}
