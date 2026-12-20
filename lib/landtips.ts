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
    { categorie: 'documenten', titel: 'Reisdocumenten', tekst: 'Controleer de geldigheid van paspoort/ID en of je een visum nodig hebt.' },
    { categorie: 'noodnummer', titel: 'Noodnummers', tekst: 'Zoek vooraf het lokale noodnummer op (vaak 112) en bewaar verzekeringsgegevens offline.' },
    { categorie: 'geld', titel: 'Geld & betalen', tekst: 'Check de lokale valuta, pintarieven en of contactloos betalen gangbaar is.' },
    { categorie: 'stroom', titel: 'Stekkers & stroom', tekst: 'Check stekkertype en netspanning en neem zo nodig een reisadapter mee.' },
    { categorie: 'rijbewijs', titel: 'Rijbewijs', tekst: 'Controleer of je rijbewijs geldig is en of een internationaal rijbewijs verplicht is.' },
    { categorie: 'internet', titel: 'Mobiel internet', tekst: 'Check roamingkosten en regel eventueel een eSIM of lokale simkaart.' },
  ],
};

const WINTER_MAANDEN = [11, 12, 1, 2, 3, 4];
const ZOMER_MAANDEN = [6, 7, 8, 9];

const LAND_META: Record<string, {
  valuta: string;
  stekker: string;
  nood: string;
  taal: string;
  fooi: string;
  winter?: boolean;
  hitte?: boolean;
  internationaalRijbewijs?: boolean;
}> = {
  Frankrijk: { valuta: 'euro (EUR); pinnen en contactloos betalen zijn breed geaccepteerd', stekker: 'type C/E, 230V', nood: '112 (politie 17, ambulance 15)', taal: 'Frans; “bonjour” en “merci” worden zeer gewaardeerd', fooi: 'service is inbegrepen; een kleine fooi voor extra service is gebruikelijk', winter: true },
  Zwitserland: { valuta: 'Zwitserse frank (CHF); kaart en contactloos zijn gangbaar', stekker: 'type C/J, 230V', nood: '112 (politie 117, ambulance 144)', taal: 'Duits/Frans/Italiaans per regio; begroet altijd vriendelijk', fooi: 'service is inbegrepen; rond af of geef 5-10% bij goede service', winter: true },
  Duitsland: { valuta: 'euro (EUR); contant geld is op sommige plekken nog handig', stekker: 'type C/F, 230V', nood: '112', taal: 'Duits; “hallo” en “danke” helpen', fooi: '5-10% is gebruikelijk bij restaurants', winter: true },
  Oostenrijk: { valuta: 'euro (EUR)', stekker: 'type C/F, 230V', nood: '112', taal: 'Duits; vriendelijke begroeting wordt gewaardeerd', fooi: 'rond af of geef 5-10%', winter: true },
  Italië: { valuta: 'euro (EUR); klein contant geld is handig voor kleine bars/parrkeren', stekker: 'type C/F/L, 230V', nood: '112', taal: 'Italiaans; “ciao” en “grazie”', fooi: 'coperto staat vaak op de rekening; extra fooi is optioneel', winter: true, hitte: true },
  Spanje: { valuta: 'euro (EUR)', stekker: 'type C/F, 230V', nood: '112', taal: 'Spaans; “hola” en “gracias”', fooi: 'rond af of geef 5-10% bij goede service', hitte: true },
  Portugal: { valuta: 'euro (EUR)', stekker: 'type C/F, 230V', nood: '112', taal: 'Portugees; “olá” en “obrigado/a”', fooi: 'rond af of geef 5-10%', hitte: true },
  Noorwegen: { valuta: 'Noorse kroon (NOK); bijna alles gaat contactloos', stekker: 'type C/F, 230V', nood: '112 (politie 112, ambulance 113)', taal: 'Noors; Engels wordt breed gesproken', fooi: 'service is inbegrepen; fooi is niet verwacht', winter: true },
  Zweden: { valuta: 'Zweedse kroon (SEK); vrijwel volledig cashless', stekker: 'type C/F, 230V', nood: '112', taal: 'Zweeds; Engels is gangbaar', fooi: 'meestal niet nodig; rond af bij goede service', winter: true },
  Denemarken: { valuta: 'Deense kroon (DKK); kaart wordt bijna overal geaccepteerd', stekker: 'type C/K, 230V', nood: '112', taal: 'Deens; Engels is gangbaar', fooi: 'service is inbegrepen; fooi is optioneel', winter: true },
  Finland: { valuta: 'euro (EUR)', stekker: 'type C/F, 230V', nood: '112', taal: 'Fins/Zweeds; Engels is gangbaar', fooi: 'niet gebruikelijk', winter: true },
  België: { valuta: 'euro (EUR)', stekker: 'type C/E, 230V', nood: '112', taal: 'Nederlands/Frans; begroet in de taal van de regio', fooi: 'rond af of geef 5-10%', winter: true },
  Kroatië: { valuta: 'euro (EUR)', stekker: 'type C/F, 230V', nood: '112', taal: 'Kroatisch; “dobar dan” en “hvala”', fooi: 'rond af of geef 5-10%', hitte: true },
  Griekenland: { valuta: 'euro (EUR)', stekker: 'type C/F, 230V', nood: '112', taal: 'Grieks; Engels in toeristische gebieden', fooi: 'rond af of geef 5-10%', hitte: true },
  Turkije: { valuta: 'Turkse lira (TRY); kaart en contant worden beide gebruikt', stekker: 'type C/F, 230V', nood: '112', taal: 'Turks; “merhaba” en “teşekkürler”', fooi: '5-10% is gebruikelijk', hitte: true },
  Ierland: { valuta: 'euro (EUR)', stekker: 'type G, 230V', nood: '112 of 999', taal: 'Engels/Iers', fooi: 'rond af of geef 5-10%', winter: true },
  IJsland: { valuta: 'IJslandse kroon (ISK); contactloos is de norm', stekker: 'type C/F, 230V', nood: '112', taal: 'IJslands; Engels is gangbaar', fooi: 'service is inbegrepen; fooi is optioneel', winter: true },
  Marokko: { valuta: 'Marokkaanse dirham (MAD); wissel lokaal en houd contant geld bij de hand', stekker: 'type C/E, 220V', nood: '112 (politie 19, ambulance 15)', taal: 'Arabisch/Frans; “salam” en “shukran”', fooi: 'kleine fooien zijn gebruikelijk', hitte: true },
  Canada: { valuta: 'Canadese dollar (CAD); kaart en contant', stekker: 'type A/B, 120V', nood: '911', taal: 'Engels/Frans', fooi: '15-20% bij restaurants is gebruikelijk', winter: true, internationaalRijbewijs: true },
  'Verenigde Staten': { valuta: 'Amerikaanse dollar (USD); kaart wordt breed geaccepteerd', stekker: 'type A/B, 120V', nood: '911', taal: 'Engels', fooi: '15-20% bij restaurants is gebruikelijk', winter: true, internationaalRijbewijs: true },
  'Zuid-Afrika': { valuta: 'Zuid-Afrikaanse rand (ZAR); kaart en contant', stekker: 'type M/D/N, 230V', nood: '112 of 10111', taal: 'Engels/Afrikaans; “hallo” werkt', fooi: '10-15% is gebruikelijk', internationaalRijbewijs: true },
  Indonesië: { valuta: 'Indonesische roepia (IDR); contant geld is op veel plekken nodig', stekker: 'type C/F, 230V', nood: '112', taal: 'Bahasa Indonesia; “terima kasih”', fooi: '5-10% is gebruikelijk', hitte: true, internationaalRijbewijs: true },
  Nepal: { valuta: 'Nepalese roepie (NPR); contant geld is essentieel buiten de steden', stekker: 'type C/D/M, 230V', nood: '112 of 100', taal: 'Nepali; “namaste”', fooi: '10% is gebruikelijk', internationaalRijbewijs: true },
  Japan: { valuta: 'Japanse yen (JPY); contant geld blijft belangrijk', stekker: 'type A/B, 100V', nood: '119 (ambulance), 110 (politie)', taal: 'Japans; “konnichiwa” en “arigatou”', fooi: 'niet gebruikelijk', hitte: true, internationaalRijbewijs: true },
  Thailand: { valuta: 'Thaise baht (THB); contant en QR-betaling', stekker: 'type A/B/C, 230V', nood: '112 of 191', taal: 'Thai; “sawadee” en “khop khun”', fooi: 'kleine fooien zijn gebruikelijk', hitte: true, internationaalRijbewijs: true },
  Australië: { valuta: 'Australische dollar (AUD); kaart is gangbaar', stekker: 'type I, 230V', nood: '112 of 000', taal: 'Engels', fooi: 'niet verplicht; 5-10% bij goede service', hitte: true, internationaalRijbewijs: true },
  'Nieuw-Zeeland': { valuta: 'Nieuw-Zeelandse dollar (NZD); kaart is gangbaar', stekker: 'type I, 230V', nood: '111', taal: 'Engels/Maori', fooi: 'niet gebruikelijk', winter: true, internationaalRijbewijs: true },
};

const EU_LANDEN = new Set([
  'Frankrijk', 'Zwitserland', 'Duitsland', 'Oostenrijk', 'Italië', 'Spanje', 'Portugal', 'Noorwegen',
  'Zweden', 'Denemarken', 'Finland', 'België', 'Kroatië', 'Griekenland', 'Ierland', 'IJsland', 'Polen',
  'Tsjechië', 'Hongarije',
]);
const EU_ROAMING_LANDEN = new Set([
  'Frankrijk', 'Duitsland', 'Oostenrijk', 'Italië', 'Spanje', 'Portugal', 'Noorwegen', 'Zweden',
  'Denemarken', 'Finland', 'België', 'Kroatië', 'Griekenland', 'Ierland', 'IJsland', 'Polen',
  'Tsjechië', 'Hongarije',
]);
const LINKS_RIJDEN = new Set(['Ierland', 'Zuid-Afrika', 'Indonesië', 'Japan', 'Thailand', 'Australië', 'Nieuw-Zeeland']);

function overlapMaanden(tipMaanden: number[], reisMaanden: number[] | null): boolean {
  if (!tipMaanden || tipMaanden.length === 0) return true;
  if (!reisMaanden || reisMaanden.length === 0) return false;
  return tipMaanden.some((m) => reisMaanden.includes(m));
}

function standaardTipsVoorLand(land: string): LandTip[] {
  const meta = LAND_META[land];
  if (!meta) return [];
  const inEu = EU_LANDEN.has(land);
  const roaming = EU_ROAMING_LANDEN.has(land);
  const zelfdeStekker = /type C\/F|type C\/E|type C\/J/i.test(meta.stekker);
  const tips: LandTip[] = [
    { categorie: 'geld', titel: 'Geld & betalen', tekst: meta.valuta + '.' },
    { categorie: 'geld', titel: 'Fooien', tekst: meta.fooi + '.' },
    { categorie: 'noodnummer', titel: 'Noodnummer', tekst: 'Algemeen noodnummer: ' + meta.nood + '.' },
    {
      categorie: 'stroom',
      titel: 'Stekkers & stroom',
      tekst: zelfdeStekker
        ? 'Stekkers ' + meta.stekker + ' — compatibel met Nederlandse stekkers; meestal geen adapter nodig.'
        : 'Stekkers ' + meta.stekker + ' — neem een reisadapter mee.',
    },
    {
      categorie: 'internet',
      titel: 'Mobiel internet',
      tekst: roaming
        ? 'EU/EEA-roaming: je Nederlandse bundel werkt meestal; let op de fair-use-limiet.'
        : 'Geen EU-roaming: regel vooraf een eSIM of lokale simkaart.',
    },
    { categorie: 'taal', titel: 'Taal & beleefdheid', tekst: meta.taal + '.' },
    {
      categorie: 'documenten',
      titel: 'Reisdocumenten',
      tekst: inEu
        ? 'Binnen de EU/Schengen volstaat een geldige Nederlandse ID-kaart of paspoort; controleer de geldigheidsduur.'
        : 'Nederlands paspoort nodig; controleer geldigheid (vaak minimaal 6 maanden) en visumregels via de officiële landenpagina.',
    },
    {
      categorie: 'gezondheid',
      titel: 'Gezondheid',
      tekst: inEu
        ? 'Neem een basisapotheek mee; je EHIC/zorgpas en reisverzekering regelen zorg in de EU.'
        : 'Check vaccinaties en veilig drinkwater via de officiële reisadviezen; neem een basisapotheek mee.',
    },
    {
      categorie: 'rijbewijs',
      titel: 'Rijbewijs',
      tekst: meta.internationaalRijbewijs
        ? 'Neem naast je Nederlandse rijbewijs een internationaal rijbewijs en eventueel officiële vertaling mee.'
        : 'Je Nederlandse rijbewijs is geldig in de EU/Schengen; check of je camper- of caravancombinatie binnen je rijbewijscategorie valt.',
    },
  ];
  if (LINKS_RIJDEN.has(land)) {
    tips.push({ categorie: 'verkeersregels', titel: 'Links rijden', tekst: 'Rijd links; let extra op bij rotondes, inhalen en kruisingen.' });
  }
  if (meta.winter) {
    tips.push({
      categorie: 'winteruitrusting',
      titel: 'Winterbanden & kettingen',
      tekst: 'In winterse maanden kunnen winterbanden of sneeuwkettingen verplicht zijn; check lokale regels en het weerbericht.',
      maanden: WINTER_MAANDEN,
    });
  }
  if (meta.hitte) {
    tips.push({
      categorie: 'seizoen',
      titel: 'Hitte & water',
      tekst: 'In de zomermaanden kan het erg heet worden; plan ritten vroeg en neem extra water mee.',
      maanden: ZOMER_MAANDEN,
    });
  }
  return tips;
}

function normaliseerTitel(titel: string): string {
  return titel.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
}

function normaliseerTip(tip: LandTip): LandTip {
  const titel = tip.titel.toLowerCase();
  let categorie = tip.categorie;
  if (titel.includes('noodnummer') || titel.includes('noodhulp')) categorie = 'noodnummer';
  if (titel.includes('fooien')) categorie = 'geld';
  return { ...tip, categorie };
}

export function getLandTips(naam: string, opties?: { maanden?: number[] | null }): LandTips {
  const key = String(naam || '').trim();
  const reisMaanden = opties?.maanden && opties.maanden.length > 0 ? opties.maanden : null;
  if (!key) {
    return {
      ...GENERIEK,
      tips: GENERIEK.tips.map(normaliseerTip).filter((t) => overlapMaanden(t.maanden || [], reisMaanden)),
    };
  }
  const directKey = Object.keys(TIPS).find((land) => land.toLowerCase() === key.toLowerCase());
  const basis = directKey ? TIPS[directKey] : { ...GENERIEK, land: key };
  const aanvulling = standaardTipsVoorLand(directKey || key);
  const gezienTitels = new Set<string>();
  const gezienCategorie = new Set<string>();
  const alleTips: LandTip[] = [];
  [...basis.tips, ...aanvulling].forEach((ruweTip) => {
    const tip = normaliseerTip(ruweTip);
    if (!overlapMaanden(tip.maanden || [], reisMaanden)) return;
    const titelSleutel = normaliseerTitel(tip.titel);
    const categorieSleutel = tip.categorie;
    // Eén tip per onderwerp/categorie; countryspecifieke basis-tips gaan voor.
    if (gezienTitels.has(titelSleutel) || gezienCategorie.has(categorieSleutel)) return;
    gezienTitels.add(titelSleutel);
    gezienCategorie.add(categorieSleutel);
    alleTips.push(tip);
  });
  return { ...basis, tips: alleTips };
}

export function getBeschikbareLandTips(landen: string[]): LandTips[] {
  return (landen || []).map((land) => getLandTips(land));
}
