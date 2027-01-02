import type { JourneyData, JourneyStop } from '../rex-live-journey';
import { LAND_CENTRA } from '@/lib/landgrenzen';
import { IMAGE_MAP, fallbackImage } from '../destination-images';
import { WORLD_DESTINATIONS } from './constants';
import { createFlyDriveRoundTripPreview } from './helpers';
import type { PlannedDay, PlannedHighlight, ReisProfiel, RouteCoordinateSource } from './types';

interface JourneyPreviewInput {
  profiel: ReisProfiel;
  bestemmingCoords: any;
  reisStartCoords: any;
  displayBestemming: string;
  displayVertrek: string;
  countryImages: Record<string, string>;
  reisStijl: 'rijvakantie' | 'fly_drive' | undefined;
  bestemmingLabel: string;
  eindpuntQuery: string;
  startpuntQuery: string;
  meerlandenLijst: string[];
}

export function buildJourneyPreview({
  profiel,
  bestemmingCoords,
  reisStartCoords,
  displayVertrek,
  countryImages,
  reisStijl,
  bestemmingLabel,
  eindpuntQuery,
  startpuntQuery,
  meerlandenLijst,
}: JourneyPreviewInput): JourneyData {
      const isFlyDrive = reisStijl === 'fly_drive';
      const startCoords = reisStartCoords;
      const stops: JourneyStop[] = [];
      const lijst: PlannedDay[] = Array.isArray(profiel.dagPlanningsLijst) ? profiel.dagPlanningsLijst : [];
      const highlights: PlannedHighlight[] = Array.isArray(profiel.interessanteBezienswaardighedenKaart)
        ? profiel.interessanteBezienswaardighedenKaart
        : [];
      const selectedDestination = bestemmingLabel || profiel.bestemming || profiel.multiCountryLijst?.join(', ') || '';
      const destination = selectedDestination || (isFlyDrive ? eindpuntQuery : '');
      const routeEndName = isFlyDrive ? eindpuntQuery || destination : destination;
      const imageCountry = WORLD_DESTINATIONS.find((country) => country.naam === selectedDestination)
        || WORLD_DESTINATIONS.find((country) => country.naam === profiel.multiCountryLijst?.[0]);
      const destinationImage = imageCountry ? countryImages[imageCountry.code] || IMAGE_MAP[imageCountry.code] || fallbackImage(imageCountry.naam) : undefined;
      const travelers = profiel.gezelschap === 'Solo'
        ? 1
        : profiel.gezelschap === 'Stel'
          ? 2
          : profiel.gezelschap
            ? (Number(profiel.aantalPersonen) || 2) + (Number(profiel.aantalKinderen) || 0)
            : null;
      const hasTravelDates = Boolean(profiel.startDatum || profiel.eindDatum || profiel.datumsFlexibel);
      const nightsFromDates = profiel.startDatum && profiel.eindDatum
        ? Math.round(
            (Date.parse(`${profiel.eindDatum}T00:00:00Z`) - Date.parse(`${profiel.startDatum}T00:00:00Z`))
            / (1000 * 60 * 60 * 24)
          )
        : null;
      const estimatedNights = Number(profiel.totaalNachten);
      const totalNights = profiel.datumsFlexibel
        ? (estimatedNights > 0 ? estimatedNights : null)
        : hasTravelDates
          ? (nightsFromDates && nightsFromDates > 0 ? nightsFromDates : null)
          : (estimatedNights > 0 ? estimatedNights : null);
      const readCoordinates = (item?: RouteCoordinateSource | null): [number, number] | null => {
        const coords = item?.coords;
        const latValue = item?.lat ?? item?.latitude ?? (Array.isArray(coords) ? coords[1] : coords?.lat);
        const lngValue = item?.lng ?? item?.lon ?? item?.longitude ?? (Array.isArray(coords) ? coords[0] : coords?.lng);
        if (latValue == null || lngValue == null) return null;
        const lat = Number(latValue);
        const lng = Number(lngValue);
        return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
          ? [lng, lat]
          : null;
      };
      const highlightForDay = (dayNumber: number) => highlights.find((highlight) => {
        const recommendedDay = Number(String(highlight?.aanbevolenDag ?? '').match(/\d+/)?.[0]);
        return recommendedDay === dayNumber && readCoordinates(highlight);
      });
  
      lijst.forEach((day, index) => {
        const highlight = highlightForDay(index + 1) || highlights[index];
        const dagHighlights = highlights
          .filter((item) => {
            const recommendedDay = Number(String(item?.aanbevolenDag ?? '').match(/\d+/)?.[0]);
            return recommendedDay === index + 1 && Boolean(readCoordinates(item));
          })
          .slice(0, 3);
        dagHighlights.forEach((item, highlightIndex) => {
          const hlCoords = readCoordinates(item);
          if (!hlCoords) return;
          stops.push({
            id: `day-${index + 1}-highlight-${highlightIndex}`,
            name: item.naam || `Highlight ${index + 1}.${highlightIndex + 1}`,
            coordinates: hlCoords,
            type: 'stop',
            image: item.foto || destinationImage,
            isHighlight: true,
          });
        });
        const coordinates = readCoordinates(day) || readCoordinates(highlight);
        if (!coordinates) return;
        stops.push({
          id: `day-${index + 1}`,
          name: day.eindpunt || highlight?.naam || day.titel || `Dag ${index + 1}`,
          coordinates,
          type: index === lijst.length - 1 ? 'destination' : 'stop',
          nights: 1,
          image: day.foto || highlight?.foto || destinationImage,
        });
      });
  
      // Meerlanden-routepreview: zolang er nog geen dagplanning is, teken een
      // route door alle gekozen landen in routevolgorde (met bewegende camper).
      let landenPreviewActief = false;
      if (stops.length === 0 && lijst.length === 0 && meerlandenLijst.length >= 2) {
        const landStops: JourneyStop[] = [];
        meerlandenLijst.forEach((naam: string, index: number) => {
          const land = WORLD_DESTINATIONS.find((item) => item.naam === naam);
          const centrum = land ? LAND_CENTRA[land.code] : undefined;
          if (!centrum) return;
          landStops.push({
            id: `land-${index}-${land?.code ?? naam}`,
            name: naam,
            coordinates: [centrum[1], centrum[0]],
            type: index === meerlandenLijst.length - 1 ? 'destination' : 'stop',
            image: land
              ? countryImages[land.code] || IMAGE_MAP[land.code] || fallbackImage(naam)
              : fallbackImage(naam),
          });
        });
        if (landStops.length >= 2) {
          stops.push(...landStops);
          landenPreviewActief = true;
        }
      }
  
      if (stops.length === 0 && lijst.length === 0) {
        highlights.forEach((highlight, index) => {
          const coordinates = readCoordinates(highlight);
          if (!coordinates) return;
          stops.push({
            id: highlight.id || `highlight-${index}`,
            name: highlight.naam || `Stop ${index + 1}`,
            coordinates,
            type: 'stop',
            image: highlight.foto || destinationImage,
            isHighlight: true,
          });
        });
      }
  
      const lastStop = stops[stops.length - 1];
      const bestemmingIsLaatsteStop = Boolean(
        lastStop &&
        bestemmingCoords &&
        Math.abs(lastStop.coordinates[0] - bestemmingCoords[0]) < 0.01 &&
        Math.abs(lastStop.coordinates[1] - bestemmingCoords[1]) < 0.01
      );
      if (bestemmingCoords && !landenPreviewActief && (isFlyDrive || stops.length === 0) && !bestemmingIsLaatsteStop) {
        stops.push({
          id: 'destination-endpoint',
          name: routeEndName || 'Bestemming',
          coordinates: bestemmingCoords,
          type: 'destination',
          nights: profiel.totaalNachten || undefined,
          image: destinationImage,
        });
      }
  
      const hasOnlyEndpointStop = stops.length === 0 || (stops.length === 1 && stops[0].id === 'destination-endpoint');
      const sameFlyDriveEndpoint = profiel.locatiesZelfde
        || (startpuntQuery !== '' && startpuntQuery.toLowerCase() === eindpuntQuery.toLowerCase());
      const previewRouteCoordinates = isFlyDrive
        && sameFlyDriveEndpoint
        && startCoords
        && bestemmingCoords
        && lijst.length === 0
        && hasOnlyEndpointStop
        ? createFlyDriveRoundTripPreview(startCoords, totalNights)
        : undefined;
  
      const originName = isFlyDrive
        ? startpuntQuery || selectedDestination
        : profiel.vertrekLocatie || (displayVertrek === 'Nog te kiezen' ? '' : displayVertrek) || '';
      const dagTotaalKm = lijst.reduce((som, dag) => som + (Number(dag.rijAfstandKm) || 0), 0);
      const dagTotaalUren = lijst.reduce((som, dag) => som + (Number(dag.rijUren) || 0), 0);
      const vehicleLabels: Record<string, string> = isFlyDrive
        ? {
            huur_camper: 'Camper ter plekke',
            huur_caravan: 'Caravan ter plekke',
            huur_auto: 'Auto ter plekke',
            eigen_camper: 'Eigen camper',
            eigen_caravan: 'Eigen caravan',
            eigen_auto: 'Eigen auto',
          }
        : {
            huur_camper: 'Camper huren',
            huur_caravan: 'Caravan huren',
            huur_auto: 'Auto huren',
            eigen_camper: 'Eigen camper',
            eigen_caravan: 'Eigen caravan',
            eigen_auto: 'Eigen auto',
          };
      return {
        trip: {
          origin: {
            name: originName,
            coordinates: startCoords || undefined,
          },
          destination,
          routeEndName,
          travelers,
          totalNights,
          travelPace: profiel.reisritme || null,
          reistempo: profiel.reistempo || null,
          reistempoToepassing: profiel.reistempoToepassing || null,
          budgetLevel: profiel.budgetNiveau || null,
          startDate: profiel.startDatum || null,
          endDate: profiel.eindDatum || null,
          datesFlexible: Boolean(profiel.datumsFlexibel),
          vehicleLabel: (!isFlyDrive ? profiel.gekozenHuurVoertuig?.title : '')
            || (profiel.voertuigType === 'eigen_camper' ? `Eigen camper - ${profiel.camperType || 'camper'}` : profiel.voertuigType === 'eigen_caravan' ? `Eigen caravan - ${profiel.caravanType || profiel.autoMerkModel || 'caravan'}` : vehicleLabels[profiel.voertuigType])
            || null,
          comfortLevel: profiel.verwachtLuxeNiveau || null,
          vehiclePreferences: profiel.voertuigEigenVoorkeuren?.trim() || null,
          campingIncluded: typeof profiel.campingOvernachtingen === 'boolean' ? profiel.campingOvernachtingen : null,
          hotelIncluded: typeof profiel.hotelOvernachtingen === 'boolean' ? profiel.hotelOvernachtingen : null,
          hotelComfortLevel: profiel.hotelComfortNiveau || null,
          andereAccommodaties: Array.isArray(profiel.andereAccommodaties)
            ? profiel.andereAccommodaties.filter((t: any) => t === 'hotel' || t === 'bnb' || t === 'vakantiehuis')
            : [],
          mustHaves: Array.isArray(profiel.specifiekeInteresses) ? profiel.specifiekeInteresses : [],
          specificWishes: profiel.specifiekeWensen?.trim() || null,
          routeStyle: profiel.gekozenRouteOptie || null,
        },
        stops,
        reisStijl,
        previewRouteCoordinates,
        multiCountryPreview: landenPreviewActief,
        nextStop: previewRouteCoordinates ? undefined : stops[0]?.name,
        routeDistanceKm: dagTotaalKm > 0 ? Math.round(dagTotaalKm) : undefined,
        routeDurationMin: dagTotaalUren > 0 ? Math.round(dagTotaalUren * 60) : undefined,
      };
}
