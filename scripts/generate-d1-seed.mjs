import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const bron = readFileSync('supabase/migrations/20261211_seizoenswaarschuwingen.sql', 'utf8');

function extractInsert(table) {
  const idx = bron.indexOf(`insert into public.${table}`);
  if (idx < 0) throw new Error(`insert voor ${table} niet gevonden`);
  let inQuote = false;
  let eind = -1;
  for (let i = idx; i < bron.length; i += 1) {
    const teken = bron[i];
    if (teken === "'") {
      if (inQuote && bron[i + 1] === "'") {
        i += 1;
        continue;
      }
      inQuote = !inQuote;
    } else if (!inQuote && teken === ';') {
      eind = i;
      break;
    }
  }
  if (eind < 0) throw new Error(`einde insert voor ${table} niet gevonden`);
  let sql = bron.slice(idx, eind + 1);
  sql = sql.replace(new RegExp(`insert into public\\.${table}`, 'i'), `insert into ${table}`);
  sql = sql.replace(/\bnow\(\)/g, "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')");
  return sql.trim();
}

const landen = extractInsert('landen');
const seizoen = extractInsert('seizoenswaarschuwingen');

const now = '2026-12-24T00:00:00.000Z';

const voorbeelden = [
  {
    land: 'Frankrijk',
    plan_data: {
      reisId: 'voorbeeld-frankrijk',
      bestemming: 'Frankrijk',
      vertrekLocatie: 'Utrecht',
      startDatum: '2027-06-12',
      eindDatum: '2027-06-18',
      totaalNachten: 6,
      aantalPersonen: 2,
      aantalKinderen: 0,
      voertuigType: 'eigen_camper',
      reisStijl: 'rijvakantie',
      sfeer: ['Natuur & Vrijheid'],
      specifiekeInteresses: ['Wijn', 'Natuur'],
      budgetNiveau: 'Comfort',
      dagPlanningsLijst: [
        {
          dagNr: 'Dag 1',
          titel: 'Utrecht → Reims',
          startpunt: 'Utrecht',
          eindpunt: 'Reims',
          beschrijving: 'Rustige eerste etappe naar de Champagne-streek.',
          ochtendActiviteit: 'Vroeg vertrek richting de grens.',
          middagActiviteit: 'Wandeling door het centrum van Reims.',
          rijAfstandKm: 480,
          rijUren: 5,
          foto: '',
          acsiCamping: {
            naam: 'Camping de Reims',
            plaats: 'Reims',
            lat: 49.2583,
            lng: 4.0317,
            kenmerk: 'Camperplaats met stroom',
          },
          extraHighlights: [
            { naam: 'Cathédrale Notre-Dame de Reims', categorie: 'Cultuur & Historie', beschrijving: 'Beroemde kroningskathedraal.' },
          ],
          wandeling: [],
        },
        {
          dagNr: 'Dag 2',
          titel: 'Reims → Dijon',
          startpunt: 'Reims',
          eindpunt: 'Dijon',
          beschrijving: 'Door Bourgondië naar Dijon.',
          ochtendActiviteit: 'Marktbezoek in Reims.',
          middagActiviteit: 'Historische wandeling in Dijon.',
          rijAfstandKm: 320,
          rijUren: 3.5,
          foto: '',
          acsiCamping: {
            naam: 'Camping du Lac',
            plaats: 'Dijon',
            lat: 47.3220,
            lng: 5.0415,
            kenmerk: 'ACSI camping',
          },
          extraHighlights: [
            { naam: 'Palais des Ducs de Bourgogne', categorie: 'Cultuur & Historie', beschrijving: 'Historisch paleis in het centrum.' },
          ],
          wandeling: [],
        },
        {
          dagNr: 'Dag 3',
          titel: 'Dijon → Lyon',
          startpunt: 'Dijon',
          eindpunt: 'Lyon',
          beschrijving: 'Etappe naar de stad aan de Rhône.',
          ochtendActiviteit: 'Bezoek aan de wijnvelden.',
          middagActiviteit: 'Ontdek de oude stad van Lyon.',
          rijAfstandKm: 195,
          rijUren: 2.5,
          foto: '',
          acsiCamping: {
            naam: 'Camping de Lyon',
            plaats: 'Lyon',
            lat: 45.7640,
            lng: 4.8357,
            kenmerk: 'Stedelijke camping',
          },
          extraHighlights: [
            { naam: 'Basilique Notre-Dame de Fourvière', categorie: 'Cultuur & Historie', beschrijving: 'Uitzicht over Lyon.' },
          ],
          wandeling: [],
        },
      ],
    },
  },
  {
    land: 'Noorwegen',
    plan_data: {
      reisId: 'voorbeeld-noorwegen',
      bestemming: 'Noorwegen',
      vertrekLocatie: 'Kiel',
      startDatum: '2027-07-03',
      eindDatum: '2027-07-09',
      totaalNachten: 6,
      aantalPersonen: 2,
      aantalKinderen: 0,
      voertuigType: 'eigen_camper',
      reisStijl: 'rijvakantie',
      sfeer: ['Natuur & Vrijheid'],
      specifiekeInteresses: ['Fjorden', 'Wandelen'],
      budgetNiveau: 'Comfort',
      dagPlanningsLijst: [
        {
          dagNr: 'Dag 1',
          titel: 'Oslo → Geiranger',
          startpunt: 'Oslo',
          eindpunt: 'Geiranger',
          beschrijving: 'Lange bergrit richting de fjorden.',
          ochtendActiviteit: 'Vroeg vertrek vanuit Oslo.',
          middagActiviteit: 'Stop bij een uitzichtpunt.',
          rijAfstandKm: 430,
          rijUren: 7,
          foto: '',
          acsiCamping: {
            naam: 'Geiranger Camping',
            plaats: 'Geiranger',
            lat: 62.1010,
            lng: 7.2070,
            kenmerk: 'Camping aan het fjord',
          },
          extraHighlights: [
            { naam: 'Geirangerfjord', categorie: 'Fjord & Kust', beschrijving: 'Werelderfgoedfjord met steile wanden.' },
          ],
          wandeling: [],
        },
        {
          dagNr: 'Dag 2',
          titel: 'Geiranger → Lom',
          startpunt: 'Geiranger',
          eindpunt: 'Lom',
          beschrijving: 'Over bergpassen naar het binnenland.',
          ochtendActiviteit: 'Fjordzicht vanaf de camping.',
          middagActiviteit: 'Wandeling bij Lom.',
          rijAfstandKm: 160,
          rijUren: 3,
          foto: '',
          acsiCamping: {
            naam: 'Lom Camping',
            plaats: 'Lom',
            lat: 61.8370,
            lng: 8.5660,
            kenmerk: 'Bergcamping',
          },
          extraHighlights: [
            { naam: 'Lom Stave Church', categorie: 'Cultuur & Historie', beschrijving: 'Historische staafkerk.' },
          ],
          wandeling: [],
        },
        {
          dagNr: 'Dag 3',
          titel: 'Lom → Lillehammer',
          startpunt: 'Lom',
          eindpunt: 'Lillehammer',
          beschrijving: 'Etappe langs het meer richting Lillehammer.',
          ochtendActiviteit: 'Koffie met uitzicht op de bergen.',
          middagActiviteit: 'Bezoek aan het openluchtmuseum.',
          rijAfstandKm: 190,
          rijUren: 3,
          foto: '',
          acsiCamping: {
            naam: 'Lillehammer Camping',
            plaats: 'Lillehammer',
            lat: 61.1150,
            lng: 10.4660,
            kenmerk: 'Camping bij het meer',
          },
          extraHighlights: [
            { naam: 'Maihaugen', categorie: 'Cultuur & Historie', beschrijving: 'Openluchtmuseum.' },
          ],
          wandeling: [],
        },
      ],
    },
  },
];

function escapeSql(value) {
  return String(value).replace(/'/g, "''");
}

const statements = [
  '-- Statische referentiedata en voorbeeldreizen voor een schone D1-start.',
  landen,
  seizoen,
  'DELETE FROM destination_stats;',
  'DELETE FROM voorbeeldreizen;',
];

for (const v of voorbeelden) {
  const plan = JSON.stringify(v.plan_data);
  const dagen = v.plan_data.dagPlanningsLijst.length;
  const stops = v.plan_data.interessanteBezienswaardighedenKaart?.length ?? 0;
  const tags = JSON.stringify(v.plan_data.specifiekeInteresses || []);
  statements.push(
    `INSERT INTO voorbeeldreizen (land, plan_data, updated_at) VALUES ('${escapeSql(v.land)}', '${escapeSql(plan)}', '${now}') ON CONFLICT(land) DO UPDATE SET plan_data = excluded.plan_data, updated_at = excluded.updated_at;`
  );
  statements.push(
    `INSERT INTO destination_stats (land, aantal, dagen_totaal, stops_totaal, tags_json, updated_at) VALUES ('${escapeSql(v.land)}', 1, ${dagen}, ${stops}, '${escapeSql(tags)}', '${now}') ON CONFLICT(land) DO UPDATE SET aantal = excluded.aantal, dagen_totaal = excluded.dagen_totaal, stops_totaal = excluded.stops_totaal, tags_json = excluded.tags_json, updated_at = excluded.updated_at;`
  );
}

mkdirSync('migrations', { recursive: true });
writeFileSync('migrations/0002_seed.sql', statements.join('\n\n') + '\n');
console.log('migrations/0002_seed.sql geschreven');
