export type LandTipCategorie =
  | 'tol'
  | 'milieu'
  | 'overnachten'
  | 'veiligheid'
  | 'brandstof'
  | 'seizoen'
  | 'huisdier'
  | 'uitrusting';

export type LandTip = {
  categorie: LandTipCategorie;
  titel: string;
  tekst: string;
};

export type LandTips = {
  land: string;
  bijgewerkt: string;
  tips: LandTip[];
};

const TIPS: Record<string, LandTips> = {
  Frankrijk: {
    land: 'Frankrijk',
    bijgewerkt: '2026-01',
    tips: [
      { categorie: 'tol', titel: 'Tolwegen', tekst: 'Op veel autoroutes betaal je tol; een tolbadge (télépéage) scheelt wachten bij drukke knooppunten.' },
      { categorie: 'milieu', titel: 'Crit’Air', tekst: 'Grote steden kunnen een milieuzone hebben; controleer vooraf welke Crit’Air-sticker je nodig hebt.' },
      { categorie: 'overnachten', titel: 'Wildkamperen', tekst: 'Wildkamperen met camper of caravan is in principe verboden; gebruik campings of officiële camperplaatsen.' },
      { categorie: 'uitrusting', titel: 'Veiligheidsset', tekst: 'Neem gele hesjes en een gevarendriehoek mee; bij pech buiten de bebouwde kom horen die bij de basisuitrusting.' },
    ],
  },
  Zwitserland: {
    land: 'Zwitserland',
    bijgewerkt: '2026-01',
    tips: [
      { categorie: 'tol', titel: 'Vignet & tunnels', tekst: 'Voor autosnelwegen is een jaarvignet verplicht; sommige bergpassen en tunnels hebben aparte tol.' },
      { categorie: 'milieu', titel: 'Bergpassen', tekst: 'Check hoogte- en lengtebeperkingen en openingsdata van passen; rijd ze bij voorkeur overdag.' },
      { categorie: 'overnachten', titel: 'Overnachten', tekst: 'Wildkamperen is strikt beperkt; blijf op campings of aangewezen camperplaatsen en respecteer lokale borden.' },
      { categorie: 'veiligheid', titel: 'Noodnummer', tekst: 'Algemeen noodnummer 112; op bergwegen kan hulp lang onderweg zijn, dus plan daglicht en weer.' },
    ],
  },
  Duitsland: {
    land: 'Duitsland',
    bijgewerkt: '2026-01',
    tips: [
      { categorie: 'milieu', titel: 'Umweltzone', tekst: 'Veel binnensteden vragen een groene milieusticker; zonder sticker riskeer je een boete.' },
      { categorie: 'tol', titel: 'Tol voor zware voertuigen', tekst: 'Personenauto’s rijden meestal tolvrij; campers boven 3,5 ton vallen onder de vrachtwagentol.' },
      { categorie: 'overnachten', titel: 'Stellplätze', tekst: 'Campings en camperplaatsen zijn goed geregeld; wildkamperen is niet toegestaan.' },
      { categorie: 'veiligheid', titel: 'Noodnummer', tekst: 'Algemeen noodnummer 112; bij pech op de snelweg eerst de reddingsstrook vrijhouden.' },
    ],
  },
  Oostenrijk: {
    land: 'Oostenrijk',
    bijgewerkt: '2026-01',
    tips: [
      { categorie: 'tol', titel: 'Vignet & toltunnels', tekst: 'Een digitaal vignet is verplicht op autosnelwegen; sommige tunnels (zoals Brenner/Tauern) hebben extra tol.' },
      { categorie: 'milieu', titel: 'Milieuzones', tekst: 'Enkele steden hebben lage-emissiezones; controleer de regels vóór je het centrum in rijdt.' },
      { categorie: 'overnachten', titel: 'Wildkamperen', tekst: 'Wildkamperen is verboden; kies een camping of officiële camperplaats, zeker in beschermde natuur.' },
      { categorie: 'uitrusting', titel: 'Winteruitrusting', tekst: 'In winterse omstandigheden zijn winterbanden verplicht; check het weer voor bergpassen.' },
    ],
  },
  Italië: {
    land: 'Italië',
    bijgewerkt: '2026-01',
    tips: [
      { categorie: 'tol', titel: 'Autostrada', tekst: 'Op de meeste autostrada betaal je tol met ticket; bij tolpoorten kun je contactloos of met kaart betalen.' },
      { categorie: 'milieu', titel: 'ZTL-zones', tekst: 'Historische centra hebben vaak een ZTL; rijd er niet in zonder toestemming, camera’s registreren je kenteken.' },
      { categorie: 'overnachten', titel: 'Sosta camper', tekst: 'Gebruik campings of aangewezen camperplaatsen; wildkamperen is op veel plekken verboden.' },
      { categorie: 'veiligheid', titel: 'Noodnummer', tekst: 'Algemeen noodnummer 112; bewaar je campingadres en verzekeringsgegevens offline.' },
    ],
  },
  Spanje: {
    land: 'Spanje',
    bijgewerkt: '2026-01',
    tips: [
      { categorie: 'tol', titel: 'Tolwegen', tekst: 'Sommige autopistas zijn tolwegen, andere zijn juist tolvrij; check je route vooraf.' },
      { categorie: 'milieu', titel: 'Milieuzones', tekst: 'Steden als Madrid en Barcelona hebben lage-emissiezones; registreer je voertuig vooraf.' },
      { categorie: 'overnachten', titel: 'Overnachten', tekst: 'Wildkamperen en vrij staan zijn aan banden gelegd; kies campings of officiële camperplekken.' },
      { categorie: 'seizoen', titel: 'Hitte', tekst: 'In de zomer kan het binnenland erg heet worden; plan lange ritten vroeg in de ochtend.' },
    ],
  },
  Portugal: {
    land: 'Portugal',
    bijgewerkt: '2026-01',
    tips: [
      { categorie: 'tol', titel: 'Tolwegen', tekst: 'Sommige snelwegen hebben elektronische tol (Via Verde); check de regels voor je huur- of eigen voertuig.' },
      { categorie: 'overnachten', titel: 'Overwinteren', tekst: 'In de Algarve en langs de kust zijn veel camperplaatsen; wildkamperen is beperkt en wordt gecontroleerd.' },
      { categorie: 'milieu', titel: 'Milieuzones', tekst: 'Enkele stadscentra hebben milieuzones; controleer lokale borden voor je inrijdt.' },
      { categorie: 'veiligheid', titel: 'Noodnummer', tekst: 'Algemeen noodnummer 112; neem voldoende water mee op afgelegen kustroutes.' },
    ],
  },
  Noorwegen: {
    land: 'Noorwegen',
    bijgewerkt: '2026-01',
    tips: [
      { categorie: 'tol', titel: 'Tol & veerboten', tekst: 'Veel bruggen, tunnels en veerboten zijn tol- of ticketplichtig; registreer je kenteken of autoPas vooraf.' },
      { categorie: 'overnachten', titel: 'Wildkamperen', tekst: 'In de vrije natuur mag je vaak overnachten, maar houd afstand van woningen en respecteer lokale verboden.' },
      { categorie: 'brandstof', titel: 'Brandstof', tekst: 'Buiten de steden zijn tankstations schaars; tank bij voorkeur voordat je afgelegen fjordroutes in gaat.' },
      { categorie: 'seizoen', titel: 'Weer & daglicht', tekst: 'Het weer wisselt snel in de bergen; plan daglicht en houd rekening met koelere nachten.' },
    ],
  },
  Zweden: {
    land: 'Zweden',
    bijgewerkt: '2026-01',
    tips: [
      { categorie: 'tol', titel: 'Tolwegen', tekst: 'Rond Stockholm en Göteborg kunnen tolheffingen gelden; controleer van tevoren welke routes tolplichtig zijn.' },
      { categorie: 'overnachten', titel: 'Allemansrätten', tekst: 'Buiten de bebouwde kom mag je vaak een nacht vrij staan, maar niet op privéterrein of in natuurreservaten met verbod.' },
      { categorie: 'brandstof', titel: 'Afstanden', tekst: 'In het noorden zijn afstanden en tankstations ver uit elkaar; plan brandstof en water tijdig.' },
      { categorie: 'uitrusting', titel: 'Muggen', tekst: 'In de zomer kunnen muggen rond meren en bossen vervelend zijn; neem goede bescherming mee.' },
    ],
  },
  Denemarken: {
    land: 'Denemarken',
    bijgewerkt: '2026-01',
    tips: [
      { categorie: 'overnachten', titel: 'Campings & shelters', tekst: 'Denemarken heeft veel campings en officiële camperplaatsen; wildkamperen is aan regels gebonden.' },
      { categorie: 'tol', titel: 'Bruggen', tekst: 'Grote bruggen zoals de Grote Beltbrug kunnen tol kosten; check tarieven per voertuigtype.' },
      { categorie: 'seizoen', titel: 'Weer', tekst: 'Deense kust wordt vaak beschouwd als winderig; houd rekening met wind bij veerboten en kustritten.' },
      { categorie: 'veiligheid', titel: 'Noodnummer', tekst: 'Algemeen noodnummer 112; op stranden let op stroming en getijden.' },
    ],
  },
  Kroatië: {
    land: 'Kroatië',
    bijgewerkt: '2026-01',
    tips: [
      { categorie: 'tol', titel: 'Autosnelwegen', tekst: 'De meeste autosnelwegen zijn tolwegen; een tolbadge of contactloze betaling maakt het makkelijker.' },
      { categorie: 'overnachten', titel: 'Campings', tekst: 'Campings langs de kust zijn in het hoogseizoen snel vol; reserveer tijdig of kies een binnenlandse stop.' },
      { categorie: 'milieu', titel: 'Kustplaatsen', tekst: 'In oude stadscentra en op eilanden gelden vaak parkeer- en rijbeperkingen; volg lokale borden.' },
      { categorie: 'seizoen', titel: 'Drukte', tekst: 'Juli en augustus zijn druk op de kust; reis buiten de spits en plan veerboten naar eilanden vooraf.' },
    ],
  },
  Griekenland: {
    land: 'Griekenland',
    bijgewerkt: '2026-01',
    tips: [
      { categorie: 'tol', titel: 'Tolwegen', tekst: 'Op grote snelwegen betaal je tol bij tolstations; houd wat contant geld of een kaart bij de hand.' },
      { categorie: 'overnachten', titel: 'Campings', tekst: 'Wildkamperen is verboden; gebruik campings of aangewezen camperplaatsen, zeker op eilanden.' },
      { categorie: 'seizoen', titel: 'Hitte & brandgevaar', tekst: 'In de zomer geldt vaak hoog brandgevaar; rook niet in natuurgebieden en volg lokale waarschuwingen.' },
      { categorie: 'veiligheid', titel: 'Noodnummer', tekst: 'Algemeen noodnummer 112; op bergwegen kan asfalt ontbreken of smal zijn.' },
    ],
  },
  Turkije: {
    land: 'Turkije',
    bijgewerkt: '2026-01',
    tips: [
      { categorie: 'tol', titel: 'Tolwegen', tekst: 'Sommige autosnelwegen en bruggen werken met HGS-kaart of elektronische tol; check de regels vooraf.' },
      { categorie: 'overnachten', titel: 'Overnachten', tekst: 'Gebruik campings of officiële camperplaatsen; wildkamperen is op veel plekken niet toegestaan.' },
      { categorie: 'brandstof', titel: 'Afstanden', tekst: 'Buiten de steden kunnen tankstations dun gezaaid zijn; plan lange etappes met voldoende brandstof.' },
      { categorie: 'seizoen', titel: 'Hitte', tekst: 'In de zomer kan het binnenland zeer heet worden; plan wandelingen en ritten vroeg op de dag.' },
    ],
  },
  België: {
    land: 'België',
    bijgewerkt: '2026-01',
    tips: [
      { categorie: 'milieu', titel: 'LEZ-zones', tekst: 'Antwerpen, Gent en Brussel hebben lage-emissiezones; registreer je voertuig vooraf om boetes te voorkomen.' },
      { categorie: 'tol', titel: 'Tolwegen', tekst: 'België heeft geen algemeen tolvignet voor personenauto’s; let wel op lokale zones en vrachtwagentol.' },
      { categorie: 'overnachten', titel: 'Overnachten', tekst: 'Campings en camperplaatsen zijn beperkt in stadscentra; kies een plek buiten de LEZ of bij een camping.' },
      { categorie: 'seizoen', titel: 'Drukte', tekst: 'Brugge en Gent zijn populair; bezoek ze vroeg in de ochtend of buiten de vakanties.' },
    ],
  },
  Ierland: {
    land: 'Ierland',
    bijgewerkt: '2026-01',
    tips: [
      { categorie: 'tol', titel: 'Tolwegen', tekst: 'Enkele snelwegen en bruggen zijn tolplichtig; check van tevoren de betaalwijze per tolpoort.' },
      { categorie: 'overnachten', titel: 'Campings', tekst: 'Wildkamperen is in de praktijk beperkt; gebruik campings of officiële camperparkeerplaatsen.' },
      { categorie: 'seizoen', titel: 'Weer', tekst: 'Het weer kan snel omslaan; plan korte etappes en houd regenkleding binnen handbereik.' },
      { categorie: 'uitrusting', titel: 'Smalle wegen', tekst: 'Op het platteland zijn wegen smal en kronkelig; rijd rustig en gebruik breedte- en hoogte-informatie van je camper.' },
    ],
  },
  IJsland: {
    land: 'IJsland',
    bijgewerkt: '2026-01',
    tips: [
      { categorie: 'overnachten', titel: 'Wildkamperen', tekst: 'Vrij kamperen langs de ringweg is aan banden gelegd; overnacht op campings of aangewezen plekken.' },
      { categorie: 'brandstof', titel: 'Brandstof', tekst: 'Buiten Reykjavík zijn tankstations schaars; tank voordat je afgelegen binnenlandroutes op gaat.' },
      { categorie: 'seizoen', titel: 'Weer', tekst: 'Wind en weer kunnen extreem wisselen; check road.is en vedur.is voordat je vertrekt.' },
      { categorie: 'veiligheid', titel: 'Binnenland', tekst: 'F-roads zijn alleen toegankelijk voor geschikte 4x4-voertuigen en vaak tijdelijk gesloten.' },
    ],
  },
  Marokko: {
    land: 'Marokko',
    bijgewerkt: '2026-01',
    tips: [
      { categorie: 'tol', titel: 'Tolwegen', tekst: 'Op sommige autosnelwegen (autoroutes) geldt tol; neem contant geld of kaart mee bij tolstations.' },
      { categorie: 'overnachten', titel: 'Overnachten', tekst: 'Gebruik campings of officiële camperplaatsen; overnachten op openbaar terrein is aan regels gebonden.' },
      { categorie: 'seizoen', titel: 'Hitte & woestijn', tekst: 'Plan berg- en woestijnritten buiten de heetste uren en neem extra water en brandstof mee.' },
      { categorie: 'veiligheid', titel: 'Politiecontroles', tekst: 'Houd je papieren en verzekering bij de hand bij controles en rij defensief in drukke steden.' },
    ],
  },
};

const GENERIEK: LandTips = {
  land: 'Algemeen',
  bijgewerkt: '2026-01',
  tips: [
    { categorie: 'tol', titel: 'Tol & vignetten', tekst: 'Check voor vertrek welke tolwegen en vignetten gelden voor jouw voertuig en route.' },
    { categorie: 'overnachten', titel: 'Overnachten', tekst: 'Gebruik campings of officiële camperplaatsen; wildkamperen is niet overal toegestaan.' },
    { categorie: 'veiligheid', titel: 'Noodnummers', tekst: 'Bewaar lokale noodnummers en verzekeringsgegevens offline op je telefoon.' },
    { categorie: 'uitrusting', titel: 'Uitrusting', tekst: 'Controleer verplichte veiligheidsuitrusting en documenten van voertuig en reizigers.' },
  ],
};

export function getLandTips(naam: string): LandTips {
  const key = String(naam || '').trim();
  if (!key) return GENERIEK;
  const direct = Object.keys(TIPS).find((land) => land.toLowerCase() === key.toLowerCase());
  if (direct) return TIPS[direct];
  return { ...GENERIEK, land: key };
}

export function getBeschikbareLandTips(landen: string[]): LandTips[] {
  return (landen || []).map((land) => getLandTips(land));
}
