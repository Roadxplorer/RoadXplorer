export type OrsProfiel = 'driving-car' | 'driving-hgv';

export interface RouteVoertuigContext {
  voertuigType?: string;
  camperType?: string;
  caravanType?: string;
  lengteMeter?: number;
  hoogteMeter?: number;
  breedteMeter?: number;
  gewichtKg?: number;
  maxTrekgewichtKg?: number;
  tolwegenVoorkeur?: string;
}

const num = (value: unknown): number | undefined => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : undefined;
};

export function maakRouteVoertuigContext(profiel: any): RouteVoertuigContext {
  return {
    voertuigType: typeof profiel?.voertuigType === 'string' ? profiel.voertuigType : undefined,
    camperType: typeof profiel?.camperType === 'string' ? profiel.camperType : undefined,
    caravanType: typeof profiel?.caravanType === 'string' ? profiel.caravanType : undefined,
    lengteMeter: num(profiel?.lengteMeter),
    hoogteMeter: num(profiel?.hoogteMeter),
    breedteMeter: num(profiel?.breedteMeter),
    gewichtKg: num(profiel?.gewichtKg),
    maxTrekgewichtKg: num(profiel?.maxTrekgewichtKg),
    tolwegenVoorkeur: typeof profiel?.tolwegenVoorkeur === 'string' ? profiel.tolwegenVoorkeur : undefined,
  };
}

/**
 * Buscampers rijden met het gewone car-profiel; alkoof, half integraal,
 * integraal en caravans gebruiken het HGV-profiel met afmetingsrestricties.
 */
export function bepaalOrsProfiel(voertuig?: RouteVoertuigContext | null): OrsProfiel {
  const type = String(voertuig?.voertuigType || '').toLowerCase();
  const camperType = String(voertuig?.camperType || '').toLowerCase();

  if (type === 'eigen_camper' || type === 'huur_camper') {
    if (camperType.includes('bus')) {
      const hoogte = num(voertuig?.hoogteMeter);
      const lengte = num(voertuig?.lengteMeter);
      const gewicht = num(voertuig?.gewichtKg);
      const bovenAutoDrempel = Boolean(
        (hoogte && hoogte > 2.8)
        || (lengte && lengte > 6.0)
        || (gewicht && gewicht > 3500)
      );
      return bovenAutoDrempel ? 'driving-hgv' : 'driving-car';
    }
    return 'driving-hgv';
  }
  if (type === 'eigen_caravan' || type === 'huur_caravan') {
    return 'driving-hgv';
  }
  return 'driving-car';
}

export function bouwOrsRestricties(voertuig?: RouteVoertuigContext | null): Record<string, number> | undefined {
  if (!voertuig) return undefined;
  const restricties: Record<string, number> = {};

  const hoogte = num(voertuig.hoogteMeter);
  if (hoogte && hoogte >= 1.5 && hoogte <= 5) restricties.height = Number(hoogte.toFixed(2));

  const breedte = num(voertuig.breedteMeter);
  if (breedte && breedte >= 1.5 && breedte <= 3.5) restricties.width = Number(breedte.toFixed(2));

  const lengte = num(voertuig.lengteMeter);
  if (lengte && lengte >= 3 && lengte <= 25) restricties.length = Number(lengte.toFixed(2));

  const type = String(voertuig.voertuigType || '').toLowerCase();
  const isCaravan = type.includes('caravan');
  const gewicht = num(voertuig.gewichtKg) || (isCaravan ? num(voertuig.maxTrekgewichtKg) : undefined);
  if (gewicht && gewicht >= 500 && gewicht <= 60000) restricties.weight = Math.round(gewicht);

  return Object.keys(restricties).length > 0 ? restricties : undefined;
}

export type AnimatieVoertuig = 'camper' | 'auto' | 'caravan';

export function bepaalAnimatieVoertuig(voertuig?: RouteVoertuigContext | null): AnimatieVoertuig {
  const type = String(voertuig?.voertuigType || '').toLowerCase();
  if (type.includes('caravan')) return 'caravan';
  if (type.includes('auto')) return 'auto';
  if (type.includes('camper')) return 'camper';
  return 'camper';
}

export function vermijdTolwegen(voertuig?: RouteVoertuigContext | null): boolean {
  const voorkeur = String(voertuig?.tolwegenVoorkeur || '').toLowerCase();
  return voorkeur.includes('vermijden') || voorkeur.includes('avoid');
}
