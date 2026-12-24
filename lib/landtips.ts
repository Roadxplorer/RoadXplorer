export type LandTipCategorie =
  | 'tol'
  | 'milieu'
  | 'overnachten'
  | 'veiligheid'
  | 'brandstof'
  | 'seizoen'
  | 'huisdier'
  | 'uitrusting'
  | 'winteruitrusting'
  | 'rijbewijs'
  | 'geld'
  | 'verkeersregels'
  | 'documenten'
  | 'gezondheid'
  | 'noodnummer'
  | 'stroom'
  | 'internet'
  | 'taal';

export type LandTip = {
  categorie: LandTipCategorie;
  titel: string;
  tekst: string;
  /** Alleen tonen als de reismaanden (1-12) overlappen met deze maanden. */
  maanden?: number[];
};

export type LandTips = {
  land: string;
  bijgewerkt: string;
  tips: LandTip[];
};

const TIPS: Record<string, LandTips> = {
  Frankrijk: {
    land: 'Frankrijk',
    bijgewerkt: '2026-12',
    tips: [
      { categorie: 'tol', titel: 'Tolwegen', tekst: 'Op veel autoroutes betaal je tol; een tolbadge (télépéage) scheelt wachten bij drukke knooppunten.' },
      { categorie: 'milieu', titel: 'Crit’Air', tekst: 'Grote steden als Parijs en Lyon hebben milieuzones; een Crit’Air-sticker is daar verplicht.' },
      { categorie: 'overnachten', titel: 'Wildkamperen', tekst: 'Wildkamperen met camper of caravan is in principe verboden; gebruik campings of officiële camperplaatsen.' },
      { categorie: 'uitrusting', titel: 'Veiligheidsset', tekst: 'Neem gele hesjes en een gevarendriehoek mee; bij pech buiten de bebouwde kom horen die bij de basisuitrusting.' },
    ],
  },
  Zwitserland: {
    land: 'Zwitserland',
    bijgewerkt: '2026-12',
    tips: [
      { categorie: 'tol', titel: 'Vignet & tunnels', tekst: 'Voor autosnelwegen is een jaarvignet verplicht; sommige bergpassen en tunnels hebben aparte tol.' },
      { categorie: 'milieu', titel: 'Bergpassen', tekst: 'Bergpassen zijn vaak gesloten van november tot mei en hebben hoogte- en lengtebeperkingen; rijd ze overdag.' },
      { categorie: 'overnachten', titel: 'Overnachten', tekst: 'Wildkamperen is strikt beperkt; blijf op campings of aangewezen camperplaatsen en respecteer lokale borden.' },
      { categorie: 'veiligheid', titel: 'Noodnummer', tekst: 'Algemeen noodnummer 112; op bergwegen kan hulp lang onderweg zijn, dus plan daglicht en weer.' },
    ],
  },
  Duitsland: {
    land: 'Duitsland',
    bijgewerkt: '2026-12',
    tips: [
      { categorie: 'milieu', titel: 'Umweltzone', tekst: 'Veel binnensteden vragen een groene milieusticker; zonder sticker riskeer je een boete.' },
      { categorie: 'tol', titel: 'Tol voor zware voertuigen', tekst: 'Personenauto’s rijden meestal tolvrij; campers boven 3,5 ton vallen onder de vrachtwagentol.' },
      { categorie: 'overnachten', titel: 'Stellplätze', tekst: 'Campings en camperplaatsen zijn goed geregeld; wildkamperen is niet toegestaan.' },
      { categorie: 'veiligheid', titel: 'Noodnummer', tekst: 'Algemeen noodnummer 112; bij pech op de snelweg eerst de reddingsstrook vrijhouden.' },
    ],
  },
  Oostenrijk: {
    land: 'Oostenrijk',
    bijgewerkt: '2026-12',
    tips: [
      { categorie: 'tol', titel: 'Vignet & toltunnels', tekst: 'Een digitaal vignet is verplicht op autosnelwegen; sommige tunnels (zoals Brenner/Tauern) hebben extra tol.' },
      { categorie: 'milieu', titel: 'Milieuzones', tekst: 'Wenen en enkele andere steden hebben lage-emissiezones; milieustickers zijn lokaal verplicht.' },
      { categorie: 'overnachten', titel: 'Wildkamperen', tekst: 'Wildkamperen is verboden; kies een camping of officiële camperplaats, zeker in beschermde natuur.' },
      { categorie: 'uitrusting', titel: 'Winteruitrusting', tekst: 'Bij winterse omstandigheden zijn winterbanden verplicht; in de Alpen zijn sneeuwkettingen bij borden vaak verplicht.' },
    ],
  },
  Italië: {
    land: 'Italië',
    bijgewerkt: '2026-12',
    tips: [
      { categorie: 'tol', titel: 'Autostrada', tekst: 'Op de meeste autostrada betaal je tol met ticket; bij tolpoorten kun je contactloos of met kaart betalen.' },
      { categorie: 'milieu', titel: 'ZTL-zones', tekst: 'Historische centra hebben vaak een ZTL; rijd er niet in zonder toestemming, camera’s registreren je kenteken.' },
      { categorie: 'overnachten', titel: 'Sosta camper', tekst: 'Gebruik campings of aangewezen camperplaatsen; wildkamperen is op veel plekken verboden.' },
      { categorie: 'veiligheid', titel: 'Noodnummer', tekst: 'Algemeen noodnummer 112; bewaar je campingadres en verzekeringsgegevens offline.' },
    ],
  },
  Spanje: {
    land: 'Spanje',
    bijgewerkt: '2026-12',
    tips: [
      { categorie: 'tol', titel: 'Tolwegen', tekst: 'Sommige autopistas zijn tolwegen, andere tolvrij; AP-7 en AP-2 zijn bijvoorbeeld tolplichtig.' },
      { categorie: 'milieu', titel: 'Milieuzones', tekst: 'Steden als Madrid en Barcelona hebben lage-emissiezones; registreer je voertuig vooraf.' },
      { categorie: 'overnachten', titel: 'Overnachten', tekst: 'Wildkamperen en vrij staan zijn aan banden gelegd; kies campings of officiële camperplekken.' },
      { categorie: 'seizoen', titel: 'Hitte', tekst: 'In de zomer kan het binnenland erg heet worden; plan lange ritten vroeg in de ochtend.' },
    ],
  },
  Portugal: {
    land: 'Portugal',
    bijgewerkt: '2026-12',
    tips: [
      { categorie: 'tol', titel: 'Tolwegen', tekst: 'Sommige snelwegen hebben elektronische tol (Via Verde); een transponder of geactiveerde tolkaart voorkomt boetes.' },
      { categorie: 'overnachten', titel: 'Overwinteren', tekst: 'In de Algarve en langs de kust zijn veel camperplaatsen; wildkamperen is beperkt en wordt gecontroleerd.' },
      { categorie: 'milieu', titel: 'Milieuzones', tekst: 'Lissabon en Porto hebben milieuzones; oudere voertuigen hebben een lokale sticker of registratie nodig.' },
      { categorie: 'veiligheid', titel: 'Noodnummer', tekst: 'Algemeen noodnummer 112; neem voldoende water mee op afgelegen kustroutes.' },
    ],
  },
  Noorwegen: {
    land: 'Noorwegen',
    bijgewerkt: '2026-12',
    tips: [
      { categorie: 'tol', titel: 'Tol & veerboten', tekst: 'Veel bruggen, tunnels en veerboten zijn tol- of ticketplichtig; registreer je kenteken of autoPas vooraf.' },
      { categorie: 'overnachten', titel: 'Wildkamperen', tekst: 'In de vrije natuur mag je vaak overnachten, maar houd afstand van woningen en respecteer lokale verboden.' },
      { categorie: 'brandstof', titel: 'Brandstof', tekst: 'Buiten de steden zijn tankstations schaars; tank bij voorkeur voordat je afgelegen fjordroutes in gaat.' },
      { categorie: 'seizoen', titel: 'Weer & daglicht', tekst: 'Het weer wisselt snel in de bergen; plan daglicht en houd rekening met koelere nachten.' },
    ],
  },
  Zweden: {
    land: 'Zweden',
    bijgewerkt: '2026-12',
    tips: [
      { categorie: 'tol', titel: 'Tolwegen', tekst: 'Stockholm en Göteborg hebben tolheffingen bij bepaalde bruggen en stadsringen; betaling gaat automatisch per kenteken.' },
      { categorie: 'overnachten', titel: 'Allemansrätten', tekst: 'Buiten de bebouwde kom mag je vaak een nacht vrij staan, maar niet op privéterrein of in natuurreservaten met verbod.' },
      { categorie: 'brandstof', titel: 'Afstanden', tekst: 'In het noorden zijn afstanden en tankstations ver uit elkaar; plan brandstof en water tijdig.' },
      { categorie: 'uitrusting', titel: 'Muggen', tekst: 'In de zomer kunnen muggen rond meren en bossen vervelend zijn; neem goede bescherming mee.' },
    ],
  },
  Denemarken: {
    land: 'Denemarken',
    bijgewerkt: '2026-12',
    tips: [
      { categorie: 'overnachten', titel: 'Campings & shelters', tekst: 'Denemarken heeft veel campings en officiële camperplaatsen; wildkamperen is aan regels gebonden.' },
      { categorie: 'tol', titel: 'Bruggen', tekst: 'De Grote Beltbrug kost tol (circa € 36 voor auto’s); de Sontbrug tussen Denemarken en Zweden is ook tolplichtig.' },
      { categorie: 'seizoen', titel: 'Weer', tekst: 'Deense kust wordt vaak beschouwd als winderig; houd rekening met wind bij veerboten en kustritten.' },
      { categorie: 'veiligheid', titel: 'Noodnummer', tekst: 'Algemeen noodnummer 112; op stranden let op stroming en getijden.' },
    ],
  },
  Kroatië: {
    land: 'Kroatië',
    bijgewerkt: '2026-12',
    tips: [
      { categorie: 'tol', titel: 'Autosnelwegen', tekst: 'De meeste autosnelwegen zijn tolwegen; een tolbadge of contactloze betaling maakt het makkelijker.' },
      { categorie: 'overnachten', titel: 'Campings', tekst: 'Campings langs de kust zijn in het hoogseizoen snel vol; reserveer tijdig of kies een binnenlandse stop.' },
      { categorie: 'milieu', titel: 'Kustplaatsen', tekst: 'In oude stadscentra en op eilanden gelden vaak parkeer- en rijbeperkingen; volg lokale borden.' },
      { categorie: 'seizoen', titel: 'Drukte', tekst: 'Juli en augustus zijn druk op de kust; reis buiten de spits en plan veerboten naar eilanden vooraf.' },
    ],
  },
  Griekenland: {
    land: 'Griekenland',
    bijgewerkt: '2026-12',
    tips: [
      { categorie: 'tol', titel: 'Tolwegen', tekst: 'Op grote snelwegen betaal je tol bij tolstations; houd wat contant geld of een kaart bij de hand.' },
      { categorie: 'overnachten', titel: 'Campings', tekst: 'Wildkamperen is verboden; gebruik campings of aangewezen camperplaatsen, zeker op eilanden.' },
      { categorie: 'seizoen', titel: 'Hitte & brandgevaar', tekst: 'In de zomer geldt vaak hoog brandgevaar; rook niet in natuurgebieden en volg lokale waarschuwingen.' },
      { categorie: 'veiligheid', titel: 'Noodnummer', tekst: 'Algemeen noodnummer 112; op bergwegen kan asfalt ontbreken of smal zijn.' },
    ],
  },
  Turkije: {
    land: 'Turkije',
    bijgewerkt: '2026-12',
    tips: [
      { categorie: 'tol', titel: 'Tolwegen', tekst: 'Sommige autosnelwegen en bruggen gebruiken HGS-kaart of elektronische tol; een HGS-kaart is bij tolstations verkrijgbaar.' },
      { categorie: 'overnachten', titel: 'Overnachten', tekst: 'Gebruik campings of officiële camperplaatsen; wildkamperen is op veel plekken niet toegestaan.' },
      { categorie: 'brandstof', titel: 'Afstanden', tekst: 'Buiten de steden kunnen tankstations dun gezaaid zijn; plan lange etappes met voldoende brandstof.' },
      { categorie: 'seizoen', titel: 'Hitte', tekst: 'In de zomer kan het binnenland zeer heet worden; plan wandelingen en ritten vroeg op de dag.' },
    ],
  },
  België: {
    land: 'België',
    bijgewerkt: '2026-12',
    tips: [
      { categorie: 'milieu', titel: 'LEZ-zones', tekst: 'Antwerpen, Gent en Brussel hebben lage-emissiezones; registreer je voertuig vooraf om boetes te voorkomen.' },
      { categorie: 'tol', titel: 'Tolwegen', tekst: 'België heeft geen algemeen tolvignet voor personenauto’s; let wel op lokale zones en vrachtwagentol.' },
      { categorie: 'overnachten', titel: 'Overnachten', tekst: 'Campings en camperplaatsen zijn beperkt in stadscentra; kies een plek buiten de LEZ of bij een camping.' },
      { categorie: 'seizoen', titel: 'Drukte', tekst: 'Brugge en Gent zijn populair; bezoek ze vroeg in de ochtend of buiten de vakanties.' },
    ],
  },
  Ierland: {
    land: 'Ierland',
    bijgewerkt: '2026-12',
    tips: [
      { categorie: 'tol', titel: 'Tolwegen', tekst: 'Enkele snelwegen en bruggen zijn tolplichtig; op de M50 rond Dublin geldt elektronische tol per kenteken.' },
      { categorie: 'overnachten', titel: 'Campings', tekst: 'Wildkamperen is in de praktijk beperkt; gebruik campings of officiële camperparkeerplaatsen.' },
      { categorie: 'seizoen', titel: 'Weer', tekst: 'Het weer kan snel omslaan; plan korte etappes en houd regenkleding binnen handbereik.' },
      { categorie: 'uitrusting', titel: 'Smalle wegen', tekst: 'Op het platteland zijn wegen smal en kronkelig; rijd rustig en gebruik breedte- en hoogte-informatie van je camper.' },
    ],
  },
  IJsland: {
    land: 'IJsland',
    bijgewerkt: '2026-12',
    tips: [
      { categorie: 'overnachten', titel: 'Wildkamperen', tekst: 'Vrij kamperen langs de ringweg is aan banden gelegd; overnacht op campings of aangewezen plekken.' },
      { categorie: 'brandstof', titel: 'Brandstof', tekst: 'Buiten Reykjavík zijn tankstations schaars; tank voordat je afgelegen binnenlandroutes op gaat.' },
      { categorie: 'seizoen', titel: 'Weer', tekst: 'Wind en weer kunnen extreem wisselen; actuele wegstatus en waarschuwingen staan op road.is en vedur.is.' },
      { categorie: 'veiligheid', titel: 'Binnenland', tekst: 'F-roads zijn alleen toegankelijk voor geschikte 4x4-voertuigen en vaak tijdelijk gesloten.' },
    ],
  },
  Marokko: {
    land: 'Marokko',
    bijgewerkt: '2026-12',
    tips: [
      { categorie: 'tol', titel: 'Tolwegen', tekst: 'Op sommige autosnelwegen (autoroutes) geldt tol; neem contant geld of kaart mee bij tolstations.' },
      { categorie: 'overnachten', titel: 'Overnachten', tekst: 'Gebruik campings of officiële camperplaatsen; overnachten op openbaar terrein is aan regels gebonden.' },
      { categorie: 'seizoen', titel: 'Hitte & woestijn', tekst: 'Plan berg- en woestijnritten buiten de heetste uren en neem extra water en brandstof mee.' },
      { categorie: 'veiligheid', titel: 'Politiecontroles', tekst: 'Houd je papieren en verzekering bij de hand bij controles en rij defensief in drukke steden.' },
    ],
  },
};

type FeitCategorie = 'documenten' | 'rijbewijs' | 'stroom' | 'noodnummer' | 'gezondheid' | 'winteruitrusting' | 'seizoen';

const EU_EN_SCHENGEN = new Set([
  'Frankrijk', 'Zwitserland', 'Duitsland', 'Oostenrijk', 'Italië', 'Spanje', 'Portugal', 'Noorwegen',
  'Zweden', 'Denemarken', 'Finland', 'België', 'Kroatië', 'Griekenland', 'Ierland', 'IJsland', 'Polen',
  'Tsjechië', 'Hongarije',
]);
const EU_ROAMING = new Set([
  'Frankrijk', 'Duitsland', 'Oostenrijk', 'Italië', 'Spanje', 'Portugal', 'Noorwegen', 'Zweden',
  'Denemarken', 'Finland', 'België', 'Kroatië', 'Griekenland', 'Ierland', 'IJsland', 'Polen', 'Tsjechië', 'Hongarije',
]);

const DOCUMENTEN: Record<string, string> = {
  Turkije: 'Nederlandse ID-kaart of paspoort; visumvrij tot 90 dagen per 180 dagen.',
  Marokko: 'Paspoort geldig ≥ 6 maanden na aankomst; visumvrij tot 90 dagen.',
  Canada: 'Paspoort + eTA (Electronic Travel Authorization) verplicht voor vliegreizen.',
  'Verenigde Staten': 'Paspoort + ESTA verplicht voor toerisme tot 90 dagen.',
  'Zuid-Afrika': 'Paspoort geldig ≥ 30 dagen na vertrek + 2 lege pagina\'s; visumvrij tot 90 dagen.',
  Namibië: 'Paspoort geldig ≥ 6 maanden + 2 lege pagina\'s; visumvrij tot 90 dagen.',
  Botswana: 'Paspoort geldig ≥ 6 maanden; visumvrij tot 90 dagen.',
  Malawi: 'Paspoort geldig ≥ 6 maanden; visumvrij tot 30 dagen.',
  Egypte: 'Paspoort ≥ 6 maanden geldig; visum nodig (e-visum of bij aankomst).',
  Kenia: 'Paspoort ≥ 6 maanden + 2 lege pagina\'s; eTA vooraf verplicht.',
  Tanzania: 'Paspoort ≥ 6 maanden; visum vooraf (e-visum) of bij aankomst.',
  Indonesië: 'Paspoort ≥ 6 maanden + 2 lege pagina\'s; visumvrij 30 dagen of e-VOA 60 dagen.',
  Nepal: 'Paspoort ≥ 6 maanden; visum bij aankomst (15/30/90 dagen).',
  India: 'Paspoort ≥ 6 maanden; e-visum vooraf verplicht.',
  'Sri Lanka': 'Paspoort ≥ 6 maanden; ETA/e-visum vooraf regelen.',
  Thailand: 'Paspoort ≥ 6 maanden; visumvrij tot 60 dagen.',
  Vietnam: 'Paspoort ≥ 6 maanden; e-visum vooraf (tot 90 dagen).',
  Maleisië: 'Paspoort ≥ 6 maanden; visumvrij tot 90 dagen.',
  Japan: 'Paspoort; visumvrij tot 90 dagen.',
  Australië: 'Paspoort + ETA vooraf verplicht.',
  'Nieuw-Zeeland': 'Paspoort ≥ 3 maanden na vertrek; NZeTA vooraf verplicht.',
  Brazilië: 'Paspoort ≥ 6 maanden; visumvrij tot 90 dagen.',
  Argentinië: 'Paspoort ≥ 6 maanden; visumvrij tot 90 dagen.',
  Chili: 'Paspoort ≥ 6 maanden; visumvrij tot 90 dagen.',
  Peru: 'Paspoort ≥ 6 maanden; visumvrij tot 90 dagen.',
  Colombia: 'Paspoort ≥ 6 maanden; visumvrij tot 90 dagen.',
  Ecuador: 'Paspoort ≥ 6 maanden; visumvrij tot 90 dagen.',
};

const RIJBEWIJS_NON_EU: Record<string, string> = {
  Turkije: 'Nederlands rijbewijs geldig; internationaal rijbewijs aanbevolen bij huur.',
  Marokko: 'Nederlands rijbewijs + internationaal rijbewijs meenemen.',
  Canada: 'Nederlands rijbewijs geldig; internationaal rijbewijs aanbevolen bij verhuur.',
  'Verenigde Staten': 'Nederlands rijbewijs geldig; internationaal rijbewijs aanbevolen bij verhuur.',
  Japan: 'Internationaal rijbewijs volgens 1949-verdrag + Nederlands rijbewijs verplicht.',
};

const STEEKERS: Record<string, string> = {
  Ierland: 'Type G, 230V — reisadapter nodig.',
  Zwitserland: 'Type C/J, 230V — Nederlandse C past meestal; J-adapter voor sommige stopcontacten.',
  Italië: 'Type C/F/L, 230V — Nederlandse F past; L-adapter voor oudere stopcontacten.',
  Marokko: 'Type C/E, 220V — Nederlandse stekker past, geen adapter nodig.',
  Canada: 'Type A/B, 120V — reisadapter + omvormer voor 230V-apparaten.',
  'Verenigde Staten': 'Type A/B, 120V — reisadapter + omvormer voor 230V-apparaten.',
  'Zuid-Afrika': 'Type M/D/N, 230V — reisadapter nodig.',
  Namibië: 'Type M/D, 230V — reisadapter nodig.',
  Botswana: 'Type M/G, 230V — reisadapter nodig.',
  Malawi: 'Type G, 230V — reisadapter nodig.',
  Egypte: 'Type C/F, 220V — Nederlandse stekker past, geen adapter nodig.',
  Kenia: 'Type G, 240V — reisadapter nodig.',
  Tanzania: 'Type D/G, 230V — reisadapter nodig.',
  Indonesië: 'Type C/F, 230V — Nederlandse stekker past, geen adapter nodig.',
  Nepal: 'Type C/D/M, 230V — universele adapter aanbevolen.',
  India: 'Type C/D/M, 230V — universele adapter aanbevolen.',
  'Sri Lanka': 'Type D/G, 230V — reisadapter nodig.',
  Thailand: 'Type A/B/C, 230V — Nederlandse C past; adapter voor A/B.',
  Vietnam: 'Type A/C/F, 220V — Nederlandse C past, geen adapter nodig.',
  Maleisië: 'Type G, 240V — reisadapter nodig.',
  Japan: 'Type A/B, 100V — reisadapter + omvormer voor 230V-apparaten.',
  Australië: 'Type I, 230V — reisadapter nodig.',
  'Nieuw-Zeeland': 'Type I, 230V — reisadapter nodig.',
  Brazilië: 'Type C/F/N, 127/220V — Nederlandse C past; let op 127V in veel regio\'s.',
  Argentinië: 'Type C/I, 220V — Nederlandse C past; I-adapter voor sommige stopcontacten.',
  Chili: 'Type C/L, 220V — Nederlandse C past; L-adapter voor sommige stopcontacten.',
  Peru: 'Type A/C, 220V — Nederlandse C past; adapter voor A.',
  Colombia: 'Type A/B, 110V — reisadapter + omvormer voor 230V-apparaten.',
  Ecuador: 'Type A/B, 120V — reisadapter + omvormer voor 230V-apparaten.',
};

const NOODNUMMERS: Record<string, string> = {
  Frankrijk: '112 · ambulance 15 · politie 17 · brandweer 18',
  Zwitserland: '112 · ambulance 144 · politie 117 · brandweer 118',
  Duitsland: '112 · politie 110',
  Oostenrijk: '112 · politie 133 · ambulance 144 · brandweer 122',
  Italië: '112 · ambulance 118 · politie 113 · brandweer 115',
  Spanje: '112',
  Portugal: '112',
  Noorwegen: '112 politie · 113 ambulance · 110 brandweer',
  Zweden: '112',
  Denemarken: '112',
  Finland: '112',
  België: '112 · politie 101 · brandweer 100',
  Kroatië: '112 · politie 192 · ambulance 194 · brandweer 193',
  Griekenland: '112 · politie 100 · ambulance 166 · brandweer 199',
  Turkije: '112 · politie 155 · ambulance 112',
  Ierland: '112 of 999',
  IJsland: '112',
  Polen: '112 · politie 997 · ambulance 999',
  Tsjechië: '112 · politie 158 · ambulance 155',
  Hongarije: '112 · politie 107 · ambulance 104',
  Marokko: '112 · politie 19 · ambulance 15',
  Canada: '911',
  'Verenigde Staten': '911',
  'Zuid-Afrika': '112 · politie 10111 · ambulance 10177',
  Namibië: '112 · politie 10111',
  Botswana: '112 of 999',
  Malawi: '112 · politie 997 · ambulance 998',
  Egypte: '122 politie · 123 ambulance · 180 brandweer',
  Kenia: '112 of 999',
  Tanzania: '112 · politie 111 · ambulance 114',
  Indonesië: '112 · politie 110 · ambulance 119',
  Nepal: '112 · politie 100 · ambulance 102',
  India: '112 · politie 100 · ambulance 108',
  'Sri Lanka': '119 politie · 110 brandweer · 1990 ambulance',
  Thailand: '112 · politie 191 · ambulance 1669',
  Vietnam: '113 politie · 115 ambulance · 114 brandweer',
  Maleisië: '999 · ambulance 999',
  Japan: '110 politie · 119 ambulance/brandweer',
  Australië: '000 · 112 vanaf mobiel',
  'Nieuw-Zeeland': '111',
  Brazilië: '190 politie · 192 ambulance · 193 brandweer',
  Argentinië: '911',
  Chili: '131 ambulance · 132 brandweer · 133 politie',
  Peru: '105 politie · 106 ambulance · 116 brandweer',
  Colombia: '123',
  Ecuador: '911',
};

const GEZONDHEID_NON_EU: Record<string, string> = {
  Turkije: 'Geen verplichte vaccinaties; hepatitis A en buiktyfus aanbevolen.',
  Marokko: 'Hepatitis A en buiktyfus aanbevolen; rabiës overwegen bij diercontact.',
  Canada: 'Geen verplicht; hepatitis A/B en tetanus aanbevolen.',
  'Verenigde Staten': 'Geen verplicht; hepatitis A/B en tetanus aanbevolen.',
  'Zuid-Afrika': 'Hepatitis A en buiktyfus aanbevolen; malariapreventie voor Kruger/laagveld (nov–apr); rabiës bij diercontact.',
  Namibië: 'Hepatitis A en buiktyfus aanbevolen; malariapreventie voor het noorden (nov–apr).',
  Botswana: 'Hepatitis A en buiktyfus aanbevolen; malariapreventie voor Okavango/Chobe (nov–apr).',
  Malawi: 'Hepatitis A, buiktyfus en gele koorts (bij aankomst uit risicoland) aanbevolen; malariapreventie voor heel Malawi.',
  Egypte: 'Hepatitis A en buiktyfus aanbevolen; geen malariapreventie in toeristische gebieden.',
  Kenia: 'Hepatitis A en buiktyfus aanbevolen; gele koorts bij aankomst uit risicoland; malariapreventie voor kust en parks.',
  Tanzania: 'Hepatitis A en buiktyfus aanbevolen; malariapreventie voor kust, Zanzibar en national parks.',
  Indonesië: 'Hepatitis A en buiktyfus aanbevolen; malariapreventie voor Papoea/afgelegen eilanden; rabiës bij diercontact.',
  Nepal: 'Hepatitis A/B en buiktyfus aanbevolen; malaria in laagland/Terai; Japanse encefalitis en rabiës overwegen.',
  India: 'Hepatitis A, buiktyfus en tetanus aanbevolen; malaria/dengue in bepaalde regio\'s; Japanse encefalitis overwegen.',
  'Sri Lanka': 'Hepatitis A en buiktyfus aanbevolen; dengue-preventie; malaria komt nauwelijks meer voor.',
  Thailand: 'Hepatitis A en buiktyfus aanbevolen; dengue-preventie; malaria in grensgebieden.',
  Vietnam: 'Hepatitis A en buiktyfus aanbevolen; dengue-preventie; Japanse encefalitis in het noorden overwegen.',
  Maleisië: 'Hepatitis A en buiktyfus aanbevolen; dengue-preventie; malaria in binnenland.',
  Japan: 'Geen verplichte vaccinaties; hepatitis A en tetanus aanbevolen.',
  Australië: 'Geen verplichte vaccinaties; hepatitis A/B en tetanus aanbevolen.',
  'Nieuw-Zeeland': 'Geen verplichte vaccinaties; hepatitis A/B en tetanus aanbevolen.',
  Brazilië: 'Hepatitis A/B, buiktyfus en gele koorts (Amazone) aanbevolen; malaria in Amazone; dengue-preventie.',
  Argentinië: 'Hepatitis A en buiktyfus aanbevolen; gele koorts overwegen voor noordoost-Argentinië (Iguazú).',
  Chili: 'Hepatitis A en buiktyfus aanbevolen; dengue-preventie in centrale regio\'s.',
  Peru: 'Hepatitis A, buiktyfus en gele koorts (Amazone) aanbevolen; malaria in Amazone; hoogteziekte boven 2.500 m.',
  Colombia: 'Hepatitis A, buiktyfus en gele koorts (bepaalde regio\'s) aanbevolen; malaria in laagland; dengue-preventie.',
  Ecuador: 'Hepatitis A en buiktyfus aanbevolen; gele koorts in Amazone; malaria in laagland; hoogteziekte bij Quito.',
};

const WINTER_REGELS: Record<string, { maanden: number[]; tekst: string }> = {
  Frankrijk: { maanden: [11, 12, 1, 2, 3], tekst: 'In berggebieden (o.a. Alpen) van 1 nov–31 mrt winterbanden of sneeuwkettingen verplicht op aangewezen routes.' },
  Zwitserland: { maanden: [11, 12, 1, 2, 3, 4], tekst: 'Winterbanden aanbevolen bij winterse omstandigheden; in berggebieden sneeuwkettingen verplicht bij sneeuwborden.' },
  Duitsland: { maanden: [11, 12, 1, 2, 3], tekst: 'Bij ijs, sneeuw of gladheid zijn winterbanden met M+S/3PMSF verplicht.' },
  Oostenrijk: { maanden: [11, 12, 1, 2, 3, 4], tekst: 'Winterbanden verplicht van 1 nov–15 apr; sneeuwkettingen in berggebieden bij borden.' },
  Italië: { maanden: [11, 12, 1, 2, 3, 4], tekst: 'In veel regio\'s winterbanden of sneeuwkettingen verplicht van 15 nov–15 apr (lokale borden).' },
  Noorwegen: { maanden: [11, 12, 1, 2, 3, 4], tekst: 'Winterbanden verplicht bij winterse omstandigheden; in Noord-Noorwegen van 1 nov tot eerste maandag na Pasen.' },
  Zweden: { maanden: [12, 1, 2, 3], tekst: 'Winterbanden verplicht van 1 dec–31 mrt; eerder bij winterse omstandigheden.' },
  Finland: { maanden: [12, 1, 2], tekst: 'Winterbanden verplicht van 1 dec–28/29 feb; sneeuwkettingen bij bergwegen indien aangegeven.' },
  IJsland: { maanden: [11, 12, 1, 2, 3, 4], tekst: 'Winterbanden sterk aanbevolen en verplicht bij winterse omstandigheden; veel wegen tijdelijk gesloten.' },
  Polen: { maanden: [11, 12, 1, 2, 3], tekst: 'Winterbanden aanbevolen; bij sneeuw/ijs verplicht gesteld in sommige regio\'s.' },
  Tsjechië: { maanden: [11, 12, 1, 2, 3], tekst: 'Winterbanden verplicht op aangewezen bergwegen (sneeuwbord) van 1 nov–31 mrt en bij winterse omstandigheden.' },
  Hongarije: { maanden: [11, 12, 1, 2, 3], tekst: 'Winterbanden aanbevolen; bij sneeuw/ijs zijn passende banden verplicht.' },
  Canada: { maanden: [11, 12, 1, 2, 3, 4], tekst: 'Winterbanden aanbevolen in sneeuw-/berggebieden; in Quebec verplicht van 1 dec–15 mrt.' },
  'Verenigde Staten': { maanden: [11, 12, 1, 2, 3, 4], tekst: 'Winterbanden aanbevolen in sneeuw-/berggebieden; lokale verplichtingen per staat.' },
  Japan: { maanden: [12, 1, 2], tekst: 'In Noord-Japan/Hokkaido en berggebieden zijn winterbanden of sneeuwkettingen bij winterse omstandigheden verplicht.' },
  Turkije: { maanden: [12, 1, 2, 3], tekst: 'In Oost-Turkije zijn winterbanden en sneeuwkettingen op bergwegen verplicht bij winterse omstandigheden.' },
  Marokko: { maanden: [12, 1, 2], tekst: 'In de Hoge Atlas valt in de winter sneeuw; winterbanden en sneeuwkettingen zijn daar nodig.' },
  // Zuidelijk halfrond: winter valt in juni–augustus.
  Australië: { maanden: [6, 7, 8], tekst: 'Australische winter (juni–aug): in alpiene gebieden (Snowy Mountains, Tasmanië) kunnen winterbanden of kettingen nodig zijn.' },
  'Nieuw-Zeeland': { maanden: [6, 7, 8], tekst: 'Nieuw-Zeelandse winter (juni–aug): sneeuwkettingen op alpine passes (o.a. Milford Road, Crown Range) bij winterse omstandigheden; winterbanden aanbevolen op het Zuidereiland.' },
  Argentinië: { maanden: [6, 7, 8], tekst: 'Andes/Patagonië winter (juni–aug): sneeuwkettingen verplicht op bergpassen (o.a. Paso Cristo Redentor) bij winterse omstandigheden.' },
  Chili: { maanden: [6, 7, 8], tekst: 'Andes-winter (juni–aug): sneeuwkettingen verplicht op bergpassen richting Argentinië; winterbanden aanbevolen in Patagonië.' },
};

// Seizoensgebonden weer/omstandigheden die per klimaatzone verschillen (los van winterbanden).
const SEIZOEN_REGELS: Record<string, { maanden: number[]; titel: string; tekst: string }> = {
  'Zuid-Afrika': { maanden: [6, 7, 8], titel: 'Winter op het zuidelijk halfrond', tekst: 'Zuid-Afrikaanse winter (juni–aug): koude nachten (0–8 °C), overdag zonnig; in de Drakensbergen kans op sneeuw.' },
  Namibië: { maanden: [6, 7, 8], titel: 'Winter op het zuidelijk halfrond', tekst: 'Namibische winter (juni–aug): koude woestijnnachten richting 0 °C, overdag aangenaam; neem warme kleding mee.' },
  Botswana: { maanden: [6, 7, 8], titel: 'Winter op het zuidelijk halfrond', tekst: 'Botswaanse winter (juni–aug): droog en koel ’s nachts (5–10 °C), overdag zonnig; uitstekend voor wildlife.' },
  Brazilië: { maanden: [6, 7, 8], titel: 'Winter in het zuiden', tekst: 'Zuid-Brazilië winter (juni–aug): 5–18 °C en kans op regen; de Amazone blijft warm en vochtig.' },
  Peru: { maanden: [5, 6, 7, 8, 9], titel: 'Droog seizoen Andes', tekst: 'Droog seizoen in Andes/Amazone (mei–sep): koude nachten boven 2.500 m (onder 0 °C), overdag zonnig.' },
  India: { maanden: [6, 7, 8, 9], titel: 'Moessonseizoen', tekst: 'Moesson (juni–sep): zware regenbuien, kans op overstromingen en beperkte bergtoegang; plan flexibel.' },
  Nepal: { maanden: [6, 7, 8, 9], titel: 'Moessonseizoen', tekst: 'Moesson (juni–sep): veel regen, modderige trails en aardverschuivingen; wandelroutes kunnen sluiten.' },
  Thailand: { maanden: [6, 7, 8, 9, 10], titel: 'Regenseizoen', tekst: 'Regenseizoen (juni–okt): korte hevige buien en hoge luchtvochtigheid; ochtendritten zijn het droogst.' },
  Vietnam: { maanden: [6, 7, 8, 9], titel: 'Regenseizoen', tekst: 'Regenseizoen in Noord-Vietnam (juni–sep): zware buien en kans op overstromingen; Zuid-Vietnam kent juist droog weer.' },
};

const HITTE_REGELS: Record<string, { maanden: number[]; tekst: string }> = {
  Spanje: { maanden: [6, 7, 8, 9], tekst: 'Binnenland kan boven 40 °C komen; plan ritten vroeg en neem extra water mee.' },
  Portugal: { maanden: [6, 7, 8, 9], tekst: 'In het binnenland kan het zeer heet en brandgevaarlijk zijn; plan ritten vroeg.' },
  Italië: { maanden: [6, 7, 8, 9], tekst: 'In het zuiden en op eilanden kan het boven 35 °C worden; mijdt de middaghitte.' },
  Kroatië: { maanden: [6, 7, 8, 9], tekst: 'Kust en eilanden zijn heet en druk; plan veerboten en ritten vroeg in de ochtend.' },
  Griekenland: { maanden: [6, 7, 8, 9], tekst: 'Hoge temperaturen en brandgevaar; rook niet in natuurgebieden en volg lokale waarschuwingen.' },
  Turkije: { maanden: [6, 7, 8, 9], tekst: 'In het binnenland kan het boven 38 °C worden; plan wandelingen en ritten vroeg.' },
  Marokko: { maanden: [6, 7, 8, 9], tekst: 'Woestijn en binnenland zijn zeer heet; plan ritten buiten de middag en neem extra water mee.' },
  Egypte: { maanden: [6, 7, 8, 9], tekst: 'Zomerhitte boven 40 °C mogelijk; plan bezienswaardigheden vroeg in de ochtend.' },
  Thailand: { maanden: [3, 4, 5], tekst: 'Maart–mei is het heetst (35–40 °C); plan activiteiten vroeg en drink veel water.' },
  Vietnam: { maanden: [6, 7, 8], tekst: 'Zomerhitte en regenseizoen; plan ritten buiten de heetste uren.' },
  Indonesië: { maanden: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], tekst: 'Tropisch warm (30–34 °C) met hoge luchtvochtigheid het hele jaar; voldoende water en zonnebescherming.' },
  Australië: { maanden: [12, 1, 2], tekst: 'Australische zomer: hitte en bosbrandrisico; check brandwaarschuwingen en plan vroeg.' },
};

function feitTipsVoorLand(land: string, reisMaanden: number[] | null): LandTip[] {
  const inEu = EU_EN_SCHENGEN.has(land);
  const documenten = DOCUMENTEN[land]
    || (inEu
      ? 'Geldige Nederlandse ID-kaart of paspoort (EU/Schengen); geen visum nodig.'
      : 'Paspoort (minimaal 6 maanden geldig) en visumstatus vooraf regelen.');
  const rijbewijs = RIJBEWIJS_NON_EU[land]
    || (inEu
      ? 'Categorie B geldig tot 3.500 kg; C1 voor campers zwaarder dan 3.500 kg; E bij B voor zware caravancombinaties.'
      : 'Nederlands rijbewijs + internationaal rijbewijs meenemen.');
  const stroom = STEEKERS[land]
    || (/Ierland/i.test(land) ? 'Type G, 230V — reisadapter nodig.' : 'Type C/F, 230V — Nederlandse stekker past, geen adapter nodig.');
  const nood = NOODNUMMERS[land] || '112 (algemeen Europees noodnummer).';
  const gezondheid = GEZONDHEID_NON_EU[land]
    || (inEu
      ? 'Geen verplichte vaccinaties; hepatitis A en tetanus zijn standaardaanbevelingen.'
      : 'Standaardaanbeveling: hepatitis A en tetanus; controleer landspecifieke vaccinaties via officieel reisadvies.');

  const tips: LandTip[] = [
    { categorie: 'documenten', titel: 'Reisdocumenten', tekst: documenten },
    { categorie: 'rijbewijs', titel: 'Rijbewijs', tekst: rijbewijs },
    { categorie: 'stroom', titel: 'Reistekker & stroom', tekst: stroom },
    { categorie: 'noodnummer', titel: 'Noodnummers', tekst: nood },
    { categorie: 'gezondheid', titel: 'Vaccinaties & gezondheid', tekst: gezondheid },
  ];

  const winter = WINTER_REGELS[land];
  if (winter && reisMaanden && winter.maanden.some((m) => reisMaanden.includes(m))) {
    tips.push({ categorie: 'winteruitrusting', titel: 'Winterbanden & kettingen', tekst: winter.tekst, maanden: winter.maanden });
  }
  const hitte = HITTE_REGELS[land];
  if (hitte && reisMaanden && hitte.maanden.some((m) => reisMaanden.includes(m))) {
    tips.push({ categorie: 'seizoen', titel: 'Hitte & weer', tekst: hitte.tekst, maanden: hitte.maanden });
  }
  const seizoen = SEIZOEN_REGELS[land];
  if (seizoen && reisMaanden && seizoen.maanden.some((m) => reisMaanden.includes(m))) {
    tips.push({ categorie: 'seizoen', titel: seizoen.titel, tekst: seizoen.tekst, maanden: seizoen.maanden });
  }
  return tips;
}

function geldFooienTip(land: string): LandTip | null {
  const waarden: Record<string, string> = {
    Frankrijk: 'Euro (EUR) · pinkaarten en contactloos breed geaccepteerd · fooi: service inbegrepen, rond af of 5–10%.',
    Zwitserland: 'Zwitserse frank (CHF) · kaart en contactloos gangbaar · fooi: service inbegrepen, 5–10% bij goede service.',
    Duitsland: 'Euro (EUR) · contant geld nog handig op sommige plekken · fooi: 5–10% bij restaurants.',
    Oostenrijk: 'Euro (EUR) · fooi: rond af of 5–10%.',
    Italië: 'Euro (EUR) · klein contant handig voor bars/parkeren · fooi: coperto staat vaak op de rekening, extra is optioneel.',
    Spanje: 'Euro (EUR) · fooi: rond af of 5–10% bij goede service.',
    Portugal: 'Euro (EUR) · fooi: rond af of 5–10%.',
    Noorwegen: 'Noorse kroon (NOK) · bijna alles contactloos · fooi: niet verwacht, service is inbegrepen.',
    Zweden: 'Zweedse kroon (SEK) · vrijwel volledig cashless · fooi: meestal niet nodig.',
    Denemarken: 'Deense kroon (DKK) · kaart wordt bijna overal geaccepteerd · fooi: optioneel.',
    Finland: 'Euro (EUR) · fooi: niet gebruikelijk.',
    België: 'Euro (EUR) · fooi: rond af of 5–10%.',
    Kroatië: 'Euro (EUR) · fooi: rond af of 5–10%.',
    Griekenland: 'Euro (EUR) · fooi: rond af of 5–10%.',
    Turkije: 'Turkse lira (TRY) · kaart en contant · fooi: 5–10%.',
    Ierland: 'Euro (EUR) · fooi: rond af of 5–10%.',
    IJsland: 'IJslandse kroon (ISK) · contactloos is de norm · fooi: optioneel.',
    Marokko: 'Marokkaanse dirham (MAD) · contant geld belangrijk · fooi: kleine fooien gebruikelijk.',
    Canada: 'Canadese dollar (CAD) · fooi: 15–20% in restaurants.',
    'Verenigde Staten': 'Amerikaanse dollar (USD) · fooi: 15–20% in restaurants.',
    'Zuid-Afrika': 'Zuid-Afrikaanse rand (ZAR) · fooi: 10–15%.',
    Indonesië: 'Indonesische roepia (IDR) · contant geld nodig buiten steden · fooi: 5–10%.',
    Nepal: 'Nepalese roepie (NPR) · contant geld essentieel buiten steden · fooi: 10%.',
    Japan: 'Japanse yen (JPY) · contant geld blijft belangrijk · fooi: niet gebruikelijk.',
    Thailand: 'Thaise baht (THB) · fooi: kleine fooien gebruikelijk.',
    Australië: 'Australische dollar (AUD) · fooi: niet verplicht, 5–10% bij goede service.',
    'Nieuw-Zeeland': 'Nieuw-Zeelandse dollar (NZD) · fooi: niet gebruikelijk.',
  };
  const tekst = waarden[land];
  return tekst ? { categorie: 'geld', titel: 'Geld & fooien', tekst } : null;
}

function internetTip(land: string): LandTip | null {
  if (EU_ROAMING.has(land)) return { categorie: 'internet', titel: 'Mobiel internet', tekst: 'EU/EEA-roaming: je Nederlandse bundel werkt, met fair-use-limiet.' };
  if (!land) return null;
  return { categorie: 'internet', titel: 'Mobiel internet', tekst: 'Geen EU-roaming: regel vooraf een eSIM of lokale simkaart.' };
}

function taalTip(land: string): LandTip | null {
  const talen: Record<string, string> = {
    Frankrijk: 'Frans · “bonjour” en “merci” worden zeer gewaardeerd.',
    Zwitserland: 'Duits/Frans/Italiaans per regio · begroet altijd vriendelijk.',
    Duitsland: 'Duits · “hallo” en “danke” helpen.',
    Oostenrijk: 'Duits · vriendelijke begroeting wordt gewaardeerd.',
    Italië: 'Italiaans · “ciao” en “grazie”.',
    Spanje: 'Spaans · “hola” en “gracias”.',
    Portugal: 'Portugees · “olá” en “obrigado/a”.',
    Noorwegen: 'Noors · Engels wordt breed gesproken.',
    Zweden: 'Zweeds · Engels is gangbaar.',
    Denemarken: 'Deens · Engels is gangbaar.',
    Finland: 'Fins/Zweeds · Engels is gangbaar.',
    België: 'Nederlands/Frans per regio · begroet in de taal van de regio.',
    Kroatië: 'Kroatisch · “dobar dan” en “hvala”.',
    Griekenland: 'Grieks · Engels in toeristische gebieden.',
    Turkije: 'Turks · “merhaba” en “teşekkürler”.',
    Ierland: 'Engels/Iers.',
    IJsland: 'IJslands · Engels is gangbaar.',
    Marokko: 'Arabisch/Frans · “salam” en “shukran”.',
    Canada: 'Engels/Frans.',
    'Verenigde Staten': 'Engels.',
    'Zuid-Afrika': 'Engels/Afrikaans · “hallo” werkt.',
    Indonesië: 'Bahasa Indonesia · “terima kasih”.',
    Nepal: 'Nepali · “namaste”.',
    Japan: 'Japans · “konnichiwa” en “arigatou”.',
    Thailand: 'Thai · “sawadee” en “khop khun”.',
    Australië: 'Engels.',
    'Nieuw-Zeeland': 'Engels/Maori.',
  };
  return talen[land] ? { categorie: 'taal', titel: 'Taal & beleefdheid', tekst: talen[land].replace(/\.+$/, '') + '.' } : null;
}

export function getLandTips(naam: string, opties?: { maanden?: number[] | null }): LandTips {
  const key = String(naam || '').trim();
  const reisMaanden = opties?.maanden && opties.maanden.length > 0 ? opties.maanden : null;
  const directKey = Object.keys(TIPS).find((land) => land.toLowerCase() === key.toLowerCase()) || key;
  const basis = TIPS[directKey] || { land: key || 'Algemeen', bijgewerkt: '2026-12', tips: [] };
  const landNaam = basis.land;

  const feiten = feitTipsVoorLand(landNaam, reisMaanden);
  const extra = (basis.tips || []).map((tip) => {
    const titel = tip.titel.toLowerCase();
    const categorie = titel.includes('noodnummer') ? 'noodnummer' : titel.includes('fooien') ? 'geld' : tip.categorie;
    return { ...tip, categorie };
  }).filter((tip) => !tip.maanden || !reisMaanden || tip.maanden.some((m) => reisMaanden.includes(m)));
  const aanvullend = [geldFooienTip(landNaam), internetTip(landNaam), taalTip(landNaam)].filter(Boolean) as LandTip[];

  const gezien = new Set<string>();
  const gezienCategorie = new Set<string>();
  const alleTips: LandTip[] = [];
  [...feiten, ...extra, ...aanvullend].forEach((tip) => {
    const sleutel = tip.titel.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
    if (gezien.has(sleutel) || gezienCategorie.has(tip.categorie)) return;
    gezien.add(sleutel);
    gezienCategorie.add(tip.categorie);
    alleTips.push(tip);
  });
  return { ...basis, tips: alleTips };
}

export function getBeschikbareLandTips(landen: string[]): LandTips[] {
  return (landen || []).map((land) => getLandTips(land));
}

const HUISDIER_LAND_TIPS: Record<string, string> = {
  Frankrijk: 'Op stranden en in campings gelden lokale hondenregels; voor gevaarlijke hondenrassen kunnen aanlijn- en muilkorfplicht gelden. Houd rekening met teken en hitte.',
  Zwitserland: 'In de Alpen zijn veel wandelpaden en natuurgebieden aanlijnplichtig. Voor sommige herkomstlanden kan een aanvullende ontwormingsbehandeling verplicht zijn; controleer de actuele invoereisen.',
  Duitsland: 'In veel steden en openbare gebieden geldt aanlijnplicht; sommige deelstaten hebben extra regels en muilkorfplicht voor aangewezen hondenrassen. Campings vragen vaak een korte lijn.',
  Oostenrijk: 'In de natuur, op bergpaden en rond campings geldt vaak aanlijnplicht. Bescherm je hond tegen teken en check lokale regels voor bergbanen en openbaar vervoer.',
  Italië: 'Honden zijn niet overal welkom op stranden en in historische centra; check lokale borden. Bij warmte zijn vroege wandelingen en voldoende water belangrijk.',
  Spanje: 'Veel stranden hebben seizoensgebonden hondenverboden; check lokale regels per gemeente. In de zomer is hittegevaar groot: wandel vroeg en vermijd heet asfalt.',
  Portugal: 'Honden zijn lang niet overal op stranden welkom; check borden per strand en gemeente. Bescherm tegen teken, hitte en zeespieeling, en neem voldoende water mee.',
  Noorwegen: 'In nationale parken en sommige natuurgebieden geldt een verbod of aanlijnplicht voor honden. Voor Noorwegen kan een ontwormingsbehandeling verplicht zijn; controleer de actuele eisen.',
  Zweden: 'Tussen maart en augustus geldt in de natuur vaak aanlijnplicht; ook op veel strandjes zijn honden beperkt welkom. Check lokale regels per camping.',
  Denemarken: 'Op veel stranden geldt tussen mei en september een hondenverbod; daarbuiten vaak aanlijnplicht. Houd rekening met de Deense regels voor honden in openbare ruimtes.',
  Finland: 'In natuurgebieden geldt vaak aanlijnplicht en sommige stranden zijn hondvrij. Voor Finland kan een ontwormingsbehandeling verplicht zijn; controleer de actuele eisen.',
  België: 'In veel kustgemeenten en openbare zones gelden aanlijn- en opruimplicht; op stranden zijn honden vaak beperkt of verboden. Check de regels van de specifieke kustgemeente.',
  Kroatië: 'Honden zijn niet op alle stranden welkom; borden per baai of camping geven de lokale regels aan. Bescherm tegen teken en hitte langs de kust.',
  Griekenland: 'Op stranden en in drukke dorpen gelden lokale hondenregels; neem een korte lijn mee. In de zomer is hittegevaar groot, zeker op hete stenen en asfalt.',
  Turkije: 'Buiten de EU kunnen extra invoer- en gezondheidseisen gelden; controleer vooraf de actuele voorwaarden en rabiësvaccinatie-eisen. Houd rekening met hitte en lokale regels op stranden.',
  Ierland: 'Op stranden en in natuurgebieden kunnen lokale hondenverboden of aanlijnplicht gelden. Voor Ierland kan een ontwormingsbehandeling verplicht zijn; controleer de actuele eisen.',
  IJsland: 'IJsland heeft zeer strenge regels voor het binnenbrengen van huisdieren; controleer vooraf de actuele invoer- en quarantainevoorwaarden voordat je een hond meeneemt.',
  Marokko: 'Buiten de EU gelden aparte invoer- en rabiëseisen; controleer vooraf de actuele voorwaarden. Houd rekening met hitte, zwerfhonden en lokale regels op campings.',
  'Verenigde Staten': 'Voor de VS gelden aparte invoer- en gezondheidsregels (o.a. rabiës en soms aanvullende formulieren); controleer de actuele CDC-eisen ruim voor vertrek.',
  Canada: 'Voor Canada gelden aparte invoer- en rabiësvoorwaarden; controleer de actuele eisen van de Canadese overheid ruim voor vertrek.',
  'Zuid-Afrika': 'Voor Zuid-Afrika zijn invoerpermit en diergezondheidscertificaten nodig; start de aanvraag ruim voor vertrek en controleer de actuele eisen.',
  Indonesië: 'Voor Indonesië gelden strenge invoer- en quarantainevoorwaarden; controleer vooraf of tijdelijke invoer mogelijk is en welke vaccinaties verplicht zijn.',
  Nepal: 'Voor Nepal zijn invoer- en quarantaineregels van toepassing; controleer vooraf de actuele voorwaarden en benodigde vaccinaties.',
  Japan: 'Japan heeft strenge rabiës- en invoerregels met mogelijk wachttijd; controleer de actuele voorwaarden ruim voor vertrek.',
  Thailand: 'Voor Thailand gelden aparte invoer- en rabiësvoorwaarden; controleer de actuele eisen en mogelijke quarantaine voordat je een huisdier meeneemt.',
  Australië: 'Australië heeft zeer strenge invoer- en quarantaineregels; controleer ruim vooruit of tijdelijke invoer mogelijk is.',
  'Nieuw-Zeeland': 'Nieuw-Zeeland heeft strenge invoer- en quarantaineregels; controleer ruim vooruit of tijdelijke invoer mogelijk is.',
};

const EU_HUISDIER_LANDEN = new Set([
  'Frankrijk', 'Duitsland', 'Italië', 'Spanje', 'Portugal', 'Oostenrijk', 'België', 'Kroatië', 'Griekenland',
  'Zweden', 'Denemarken', 'Finland', 'Ierland', 'Malta', 'Luxemburg', 'Nederland', 'Polen', 'Tsjechië',
  'Slowakije', 'Slovenië', 'Hongarije', 'Roemenië', 'Bulgarije', 'Estland', 'Letland', 'Litouwen', 'Cyprus',
]);

/** Bestemmingsgerichte tips voor reizen met huisdieren (honden/katten). */
export function getHuisdierTips(naam: string, _opties?: { maanden?: number[] | null }): LandTips {
  const key = String(naam || '').trim();
  const directKey = Object.keys(HUISDIER_LAND_TIPS).find((land) => land.toLowerCase() === key.toLowerCase()) || key;
  const landNaam = directKey || 'de bestemming';
  const specifiek = HUISDIER_LAND_TIPS[directKey]
    || (EU_HUISDIER_LANDEN.has(directKey)
      ? `Binnen de EU gelden dezelfde basisregels voor paspoort, chip en rabiës. Check lokaal waar honden welkom zijn op stranden, campings en openbaar vervoer, en houd rekening met hitte en teken.`
      : `Buiten de EU kunnen extra invoer-, gezondheids- en rabiëseisen gelden. Controleer vóór vertrek de actuele voorwaarden van ${landNaam}.`);
  return {
    land: landNaam,
    bijgewerkt: '2026-12',
    tips: [
      {
        categorie: 'documenten',
        titel: 'EU-dierenpaspoort & chip',
        tekst: 'Neem voor honden, katten en fretten een geldig EU-dierenpaspoort mee; het dier moet gechipt zijn.',
      },
      {
        categorie: 'gezondheid',
        titel: 'Hondsdolheid (rabiës)',
        tekst: 'Laat de rabiësvaccinatie minimaal 21 dagen vóór vertrek zetten en geldig blijven gedurende de hele reis.',
      },
      {
        categorie: 'huisdier',
        titel: `Let op in ${landNaam}`,
        tekst: specifiek,
      },
      {
        categorie: 'overnachten',
        titel: 'Campings, ferry\'s & vervoer',
        tekst: 'Check vooraf of huisdieren welkom zijn, welke tarieven gelden en of een muilkorf of reismand verplicht is. Voor sommige landen (o.a. Finland, Ierland, Malta, Noorwegen en Zwitserland) kan een ontwormingsbehandeling verplicht zijn.',
      },
    ],
  };
}
