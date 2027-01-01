import { ANDERE_ACCOMMODATIE_LABELS } from './constants';
import type { AndereAccommodatieType, CampingStrategie, ReisProfiel } from './types';

interface ReviewSummaryInput {
  profiel: ReisProfiel;
  campingStrategie: CampingStrategie | undefined;
  andereAccommodaties: AndereAccommodatieType[];
  campingSpecifiekeDagen: number[];
  reisStijl: 'rijvakantie' | 'fly_drive' | undefined;
}

export function buildReviewSummary({
  profiel,
  campingStrategie,
  andereAccommodaties,
  campingSpecifiekeDagen,
  reisStijl,
}: ReviewSummaryInput) {
  
    // ----- Review-samenvatting vóór de AI-run (premium check-out) -----
    const formatReviewDatum = (iso?: string) => {
      if (!iso) return '';
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return iso;
      return d.toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' });
    };
    const reviewNachten = (() => {
      if (profiel.datumsFlexibel) return Math.max(0, Number(profiel.totaalNachten) || 0);
      if (profiel.startDatum && profiel.eindDatum) {
        const start = new Date(profiel.startDatum).getTime();
        const eind = new Date(profiel.eindDatum).getTime();
        if (Number.isFinite(start) && Number.isFinite(eind) && eind > start) {
          return Math.round((eind - start) / (1000 * 60 * 60 * 24));
        }
      }
      return Math.max(0, Number(profiel.totaalNachten) || 0);
    })();
    const reviewGezelschap = profiel.gezelschap === 'Stel'
      ? `Stel · ${Number(profiel.aantalPersonen) || 2} volwassenen`
      : profiel.gezelschap === 'Gezin'
        ? `Gezin · ${Number(profiel.aantalPersonen) || 2} volwassenen${Number(profiel.aantalKinderen) ? `, ${profiel.aantalKinderen} kinderen` : ''}`
        : profiel.gezelschap === 'Solo'
          ? 'Solo'
          : profiel.gezelschap === 'Persoonlijk'
            ? `Cadeau-reis${profiel.voorWie ? ` voor ${profiel.voorWie}` : ''}`
            : 'Nog niet gekozen';
    const reviewPeriode = profiel.datumsFlexibel
      ? `Flexibel · circa ${reviewNachten || '?'} nachten`
      : (profiel.startDatum && profiel.eindDatum
        ? `${formatReviewDatum(profiel.startDatum)} – ${formatReviewDatum(profiel.eindDatum)} · ${reviewNachten} nachten`
        : (reviewNachten ? `${reviewNachten} nachten` : 'Nog niet gekozen'));
    const isFlyDriveVoertuig = reisStijl === 'fly_drive';
    const reviewVoertuig = (!isFlyDriveVoertuig ? profiel.gekozenHuurVoertuig?.title : '')
      || (profiel.voertuigType === 'eigen_camper'
        ? `Eigen camper${profiel.camperType ? ` · ${profiel.camperType}` : ''}`
        : profiel.voertuigType === 'eigen_caravan'
          ? `Eigen caravan${profiel.caravanType ? ` · ${profiel.caravanType}` : ''}${profiel.autoMerkModel ? ` · ${profiel.autoMerkModel}` : ''}`
          : profiel.voertuigType === 'huur_camper'
            ? (isFlyDriveVoertuig ? 'Camper' : 'Huurcamper via RoadXplorer')
            : profiel.voertuigType === 'huur_caravan'
              ? (isFlyDriveVoertuig ? 'Caravan' : 'Huurcaravan via RoadXplorer')
              : profiel.voertuigType === 'eigen_auto'
                ? 'Eigen auto'
                : profiel.voertuigType === 'huur_auto'
                  ? 'Auto'
                  : profiel.voertuigType === 'fly_drive'
                  ? 'Vlieg & Drive'
                  : 'Nog niet gekozen');
    const reviewSfeer = Array.isArray(profiel.sfeer) && profiel.sfeer.length > 0 ? profiel.sfeer.join(' & ') : 'Nog niet gekozen';
    const reviewAndereAccommodaties = andereAccommodaties.map((type) => ANDERE_ACCOMMODATIE_LABELS[type]).join(' & ');
    const reviewOvernachting = campingStrategie === 'alles'
      ? `Overnachtingen: alle nachten campings (${profiel.budgetNiveau || 'Comfort'})`
      : campingStrategie === 'mix'
        ? `Overnachtingen: mix campings (${profiel.budgetNiveau || 'Comfort'}) + ${reviewAndereAccommodaties || 'andere accommodaties'} (${profiel.hotelComfortNiveau || 'Comfort'}), ReX verdeelt`
        : campingStrategie === 'afwisselend'
          ? `Overnachtingen: campings op dag ${campingSpecifiekeDagen.length ? campingSpecifiekeDagen.join(', ') : '—'} + ${reviewAndereAccommodaties || 'andere accommodaties'} (${profiel.hotelComfortNiveau || 'Comfort'})`
          : campingStrategie === 'geen'
            ? (andereAccommodaties.length > 0
              ? `Overnachtingen: geen campings, ${reviewAndereAccommodaties} (${profiel.hotelComfortNiveau || 'Comfort'})`
              : 'Geen campings of andere overnachtingen')
            : profiel.campingOvernachtingen === false
              ? 'Geen campingovernachtingen'
              : (profiel.budgetNiveau ? `Campingcomfort/budget: ${profiel.budgetNiveau}` : null);
    const reviewOvernachtingKort = campingStrategie === 'alles'
      ? `Alle nachten campings (${profiel.budgetNiveau || 'Comfort'})`
      : campingStrategie === 'mix'
        ? `Mix campings + ${reviewAndereAccommodaties || 'andere accommodaties'}`
        : campingStrategie === 'afwisselend'
          ? `Afwisselend: camping dag ${campingSpecifiekeDagen.length ? campingSpecifiekeDagen.join(', ') : '—'} + ${reviewAndereAccommodaties || 'andere accommodaties'}`
          : campingStrategie === 'geen'
            ? (andereAccommodaties.length > 0 ? `Geen campings + ${reviewAndereAccommodaties}` : 'Geen overnachtingen')
            : (profiel.budgetNiveau || 'Geen camping');
    const reistempoLabels: Record<string, string> = {
      snel_op_bestemming: 'Snel op bestemming',
      leuke_tussenstops: 'Leuke tussenstops',
      reis_is_de_vakantie: 'De reis is de vakantie',
    };
    const toepassingLabels: Record<string, string> = {
      beide: 'heen- en terugreis',
      heen: 'alleen heenreis',
      terug: 'alleen terugreis',
    };
    const reviewReistempo = reisStijl === 'fly_drive'
      ? ''
      : ([
          profiel.reistempo ? reistempoLabels[String(profiel.reistempo)] || String(profiel.reistempo) : null,
          profiel.reistempo === 'reis_is_de_vakantie'
            ? toepassingLabels[String(profiel.reistempoToepassing || 'beide')]
            : null,
          Number(profiel.maxRijUrenHeenreis) > 0 ? `doorreis max ${profiel.maxRijUrenHeenreis}u/dag` : null,
          Number(profiel.maxRijUrenOpBestemming) > 0 ? `op bestemming max ${profiel.maxRijUrenOpBestemming}u/dag` : null,
          profiel.tolwegenVoorkeur ? `Tol/vignet: ${profiel.tolwegenVoorkeur}` : null,
        ].filter(Boolean).join(' · ') || 'Nog niet gekozen');
    const reviewSfeerOvernachting = [
      profiel.reisritme ? `Reisritme: ${profiel.reisritme}` : null,
      reisStijl === 'fly_drive' && Number(profiel.maxRijUrenOpBestemming) > 0
        ? `max ${profiel.maxRijUrenOpBestemming}u/dag op bestemming`
        : null,
      reviewSfeer !== 'Nog niet gekozen' ? `Sfeer: ${reviewSfeer}` : null,
      reviewOvernachting,
    ].filter(Boolean).join(' · ') || 'Nog niet gekozen';
    const reviewTempoBudget = reviewSfeerOvernachting;
  
    const reviewCampingBand = profiel.campingOvernachtingen !== false && profiel.budgetNiveau === 'Budget'
      ? { min: 20, max: 75 }
      : profiel.campingOvernachtingen !== false && profiel.budgetNiveau === 'Comfort'
        ? { min: 75, max: 150 }
        : null;
    const reviewHotelBand = profiel.hotelOvernachtingen === true && profiel.hotelComfortNiveau === 'Budget'
      ? { min: 45, max: 75 }
      : profiel.hotelOvernachtingen === true && profiel.hotelComfortNiveau === 'Comfort'
        ? { min: 90, max: 150 }
        : profiel.hotelOvernachtingen === true && profiel.hotelComfortNiveau === 'Luxe'
          ? { min: 180, max: null as number | null }
          : null;
    const reviewBudgetBand = reviewCampingBand || reviewHotelBand;
    const reviewBudgetIndicatie = reviewBudgetBand && reviewNachten > 0
      ? reviewBudgetBand.max
        ? `€ ${reviewBudgetBand.min * reviewNachten} – € ${reviewBudgetBand.max * reviewNachten}`
        : `vanaf € ${reviewBudgetBand.min * reviewNachten}`
      : null;
    const reviewBudgetKeuzes = [
      profiel.campingOvernachtingen !== false && profiel.budgetNiveau
        ? `Campings: ${profiel.budgetNiveau} (${profiel.budgetNiveau === 'Budget' ? '€20–€75' : '€75–€150'} p.d.)`
        : null,
      profiel.hotelOvernachtingen === true && profiel.hotelComfortNiveau
        ? `${campingStrategie ? `Overige accommodaties (${reviewAndereAccommodaties || 'hotels'})` : 'Hotels'}: ${profiel.hotelComfortNiveau} (${profiel.hotelComfortNiveau === 'Budget' ? '€45–€75' : profiel.hotelComfortNiveau === 'Comfort' ? '€90–€150' : '€180+'} p.d.)`
        : null,
    ].filter(Boolean) as string[];
  
    // Aandachtspunten op basis van het gekozen voertuigtype; afmetingen alleen
    // als de gebruiker (of het gekozen huurvoertuig) die daadwerkelijk opgaf.
    const reviewVoertuigWaarschuwingen: string[] = [];
    {
      const vt = String(profiel.voertuigType || '');
      const gekozen = profiel.gekozenHuurVoertuig || null;
      const hoogte = Number(profiel.hoogteMeter) || Number(gekozen?.hoogte) || 0;
      const lengte = Number(profiel.lengteMeter) || Number(gekozen?.lengte) || 0;
      const gewicht = Number(profiel.gewichtKg) || 0;
      const maxTrek = Number(profiel.maxTrekgewichtKg) || 0;
      const camperType = String(profiel.camperType || '').toLowerCase();
      const caravanType = String(profiel.caravanType || '').toLowerCase();
  
      if (reisStijl === 'fly_drive') {
        reviewVoertuigWaarschuwingen.push('Fly & drive: check je rijbewijs (soms is een internationaal rijbewijs verplicht), bagageregels van de vlucht en de voertuigvoorwaarden/verzekering (en borg als je ter plekke huurt).');
      } else if (vt === 'eigen_auto' || vt === 'huur_auto') {
        reviewVoertuigWaarschuwingen.push('Auto: let in steden op milieuzones, parkeertarieven en tolwegen; snelheidsregels en alcoholgrenzen verschillen per land.');
        if (vt === 'huur_auto') reviewVoertuigWaarschuwingen.push('Huurauto: controleer verzekering, borg, brandstofregeling en of je het voertuig in een ander land mag gebruiken.');
      } else if (vt === 'eigen_camper' || vt === 'huur_camper') {
        const isBusCamper = camperType.includes('bus');
        if (isBusCamper) {
          reviewVoertuigWaarschuwingen.push('Buscamper: lekker wendbaar en relatief smal, maar let op parkeren in steden en beperkte stahoogte.');
        } else if (camperType.includes('alkoof') || camperType.includes('half') || camperType.includes('integraal')) {
          reviewVoertuigWaarschuwingen.push('Camper: let op doorrijhoogte (tunnels, bruggen, campings), smalle bergwegen en manoeuvreren in oudere stadscentra.');
        } else {
          reviewVoertuigWaarschuwingen.push('Camper: let onderweg op doorrijhoogte, smalle bergwegen en parkeergelegenheid in oude steden.');
        }
        if (vt === 'huur_camper') reviewVoertuigWaarschuwingen.push('Huurcamper: check borg, verzekering, inleverlocatie en de voorwaarden voor campings/veerboten.');
      } else if (vt === 'eigen_caravan' || vt === 'huur_caravan') {
        if (caravanType.includes('vouw')) {
          reviewVoertuigWaarschuwingen.push('Vouwwagen: licht en makkelijk, maar let op stabiliteit bij wind en voldoende trekgewicht van de auto.');
        } else {
          reviewVoertuigWaarschuwingen.push('Caravan: let op trekgewicht, snelheid en hellingen op bergpassen, extra spiegels en ruimte op veerboten/campings.');
        }
        if (gewicht > 0 && maxTrek > 0 && gewicht > maxTrek) {
          reviewVoertuigWaarschuwingen.push(`Caravangewicht (${gewicht} kg) ligt boven het opgegeven max trekgewicht (${maxTrek} kg). Controleer dit voordat je gaat rijden.`);
        }
        reviewVoertuigWaarschuwingen.push('Controleer of je rijbewijs het combinatiegewicht van auto en caravan dekt.');
        if (vt === 'huur_caravan') reviewVoertuigWaarschuwingen.push('Huurcaravan: check borg, verzekering en inleverlocatie.');
      }
  
      if ((vt === 'eigen_camper' || vt === 'huur_camper' || vt === 'eigen_caravan' || vt === 'huur_caravan')) {
        const isCamperVoertuig = vt === 'eigen_camper' || vt === 'huur_camper';
        const isBusCamper = isCamperVoertuig && camperType.includes('bus');
        if (hoogte >= 3 && !isBusCamper) {
          reviewVoertuigWaarschuwingen.push(`Opgegeven hoogte ${hoogte} m: let op lage tunnels, bruggen en hoogteborden.`);
        }
        if (lengte >= 6 && !isBusCamper) {
          if (isCamperVoertuig) {
            reviewVoertuigWaarschuwingen.push(`Camperlengte ${lengte} m: kies campings en parkeerplaatsen met voldoende ruimte en check haarspeldbochten.`);
          } else {
            reviewVoertuigWaarschuwingen.push(`Caravanlengte ${lengte} m: check ruimte op campings, veerboten en bij het manoeuvreren.`);
          }
        } else if (isBusCamper && hoogte >= 3) {
          reviewVoertuigWaarschuwingen.push(`Buscamperhoogte ${hoogte} m: check lage tunnels, bruggen en hoogteborden.`);
        }
      }
    }

  return {
    reviewNachten,
    reviewGezelschap,
    reviewPeriode,
    reviewVoertuig,
    reviewReistempo,
    reviewSfeerOvernachting,
    reviewTempoBudget,
    reviewBudgetBand,
    reviewBudgetIndicatie,
    reviewBudgetKeuzes,
    reviewVoertuigWaarschuwingen,
    reviewOvernachtingKort,
  };
}
