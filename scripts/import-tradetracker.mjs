#!/usr/bin/env node
/**
 * Importeer TradeTracker camping-feeds (CSV/XML) in Cloudflare D1.
 *
 * Vereist environment:
 *   CLOUDFLARE_ACCOUNT_ID
 *   CLOUDFLARE_D1_DATABASE_ID
 *   CLOUDFLARE_API_TOKEN        (least privilege: D1 Edit voor deze database)
 *   TRADETRACKER_FEEDS_JSON     (JSON-array met feedconfiguraties)
 *
 * Feedconfiguratie:
 * {
 *   "name": "campings-nl",
 *   "url": "https://.../feed.csv",
 *   "format": "csv" | "xml",
 *   "delimiter": ";",
 *   "campaignId": "12345",
 *   "defaultType": "camping",
 *   "defaultCountryCode": "NL",
 *   "mapping": {
 *     "name": "naam", "lat": "latitude", "lon": "longitude",
 *     "city": "plaats", "region": "regio", "country": "land",
 *     "type": "type", "url": "click_url", "offerId": "product_id",
 *     "campsiteId": "campsite_id", "price": "prijs", "currency": "valuta",
 *     "image": "afbeelding", "website": "website", "description": "omschrijving",
 *     "address": "adres"
 *   }
 * }
 *
 * Gebruik: node scripts/import-tradetracker.mjs [--dry-run] [--feed=naam]
 */
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';

const DRY_RUN = process.argv.includes('--dry-run');
const FEED_FILTER = process.argv.find((a) => a.startsWith('--feed='))?.slice(7) || null;
const ALLOWED_TYPES = new Set(['camping', 'camperplaats', 'hotel', 'bnb', 'vakantiehuis', 'overig']);
const DEFAULT_MAPPING = {
  name: 'name',
  lat: 'lat',
  lon: 'lon',
  city: 'city',
  region: 'region',
  country: 'country',
  type: 'type',
  url: 'url',
  offerId: 'offer_id',
  campsiteId: 'campsite_id',
  price: 'price',
  currency: 'currency',
  image: 'image',
  website: 'website',
  description: 'description',
  address: 'address',
};

function log(...args) {
  console.log(`[${new Date().toISOString()}]`, ...args);
}

function envOrThrow(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Ontbrekende environment variable: ${name}`);
  return value;
}

const accountId = !!DRY_RUN ? (process.env.CLOUDFLARE_ACCOUNT_ID || '') : envOrThrow('CLOUDFLARE_ACCOUNT_ID');
const dbId = !!DRY_RUN ? (process.env.CLOUDFLARE_D1_DATABASE_ID || '') : envOrThrow('CLOUDFLARE_D1_DATABASE_ID');
const apiToken = !!DRY_RUN ? (process.env.CLOUDFLARE_API_TOKEN || '') : envOrThrow('CLOUDFLARE_API_TOKEN');

async function d1Query(sql, params = []) {
  if (!accountId || !dbId || !apiToken) return [];
  const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${dbId}/query`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ sql, params }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) {
    const msg = json?.errors?.map((e) => e.message).join('; ') || `HTTP ${res.status}`;
    throw new Error(`D1 query mislukt: ${msg}`);
  }
  return json.result?.[0]?.results || [];
}

function loadFeeds() {
  const raw = process.env.TRADETRACKER_FEEDS_JSON;
  if (!raw) throw new Error('TRADETRACKER_FEEDS_JSON ontbreekt.');
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('TRADETRACKER_FEEDS_JSON is geen geldige JSON.');
  }
  const feeds = Array.isArray(parsed) ? parsed : [parsed];
  const werkbaar = feeds.filter((f) => !FEED_FILTER || f.name === FEED_FILTER);
  if (werkbaar.length === 0) throw new Error('Geen (matching) feeds geconfigureerd.');
  return werkbaar;
}

async function fetchFeed(cfg) {
  if (cfg.file) return readFileSync(cfg.file, 'utf8');
  if (!cfg.url) throw new Error(`Feed ${cfg.name}: url of file ontbreekt.`);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 90_000);
  try {
    const res = await fetch(cfg.url, {
      signal: controller.signal,
      headers: { Accept: cfg.format === 'xml' ? 'application/xml,text/xml,*/*' : 'text/csv,*/*' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    if (text.length > 40 * 1024 * 1024) throw new Error('Feed is groter dan 40 MB; splits de feed op.');
    return text;
  } finally {
    clearTimeout(timer);
  }
}

function parseCsv(text, delimiter = ';') {
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      row.push(cell);
      cell = '';
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
    } else {
      cell += ch;
    }
  }
  row.push(cell);
  if (row.some((c) => c.trim() !== '')) rows.push(row);
  if (rows.length === 0) return [];
  const headers = rows[0].map((h) => h.replace(/^\uFEFF/, '').trim());
  return rows.slice(1).map((r) => {
    const obj = {};
    headers.forEach((h, i) => { obj[h] = (r[i] || '').trim(); });
    return obj;
  });
}

function xmlTagText(xml, tag) {
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const m = xml.match(re);
  if (!m) return '';
  return m[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, '').trim();
}

function parseXml(text) {
  const blocks = [];
  const re = /<(product|item|offer|row|object)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let match;
  while ((match = re.exec(text)) !== null) {
    const body = match[2];
    const obj = {};
    const tagRe = /<([a-zA-Z0-9_.:-]+)(?:\s[^>]*)?>([\s\S]*?)<\/\1>/g;
    let tagMatch;
    while ((tagMatch = tagRe.exec(body)) !== null) {
      const waarde = tagMatch[2].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, '').trim();
      if (tagMatch[1].toLowerCase() !== 'product') obj[tagMatch[1]] = waarde;
    }
    if (Object.keys(obj).length > 0) blocks.push(obj);
  }
  if (blocks.length > 0) return blocks;
  // Fallback voor platte XML-records met directe children.
  const obj = {};
  const tagRe = /<([a-zA-Z0-9_.:-]+)>([\s\S]*?)<\/\1>/g;
  let tagMatch;
  while ((tagMatch = tagRe.exec(text)) !== null) {
    const waarde = tagMatch[2].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, '').trim();
    if (waarde) obj[tagMatch[1]] = waarde;
  }
  return Object.keys(obj).length > 0 ? [obj] : [];
}

function pick(row, mapping, key) {
  const kolom = mapping[key] || DEFAULT_MAPPING[key];
  if (!kolom) return '';
  if (typeof kolom === 'string' && !(kolom in row) && kolom.includes('.')) {
    return kolom.split('.').reduce((acc, part) => (acc && typeof acc === 'object' ? acc[part] : ''), row) ?? '';
  }
  const val = row[kolom];
  return typeof val === 'string' ? val.trim() : (val == null ? '' : String(val).trim());
}

function parseCoord(value, min, max) {
  if (value == null || value === '') return null;
  const cleaned = String(value).replace(',', '.').replace(/[^0-9.+-]/g, '');
  const n = Number(cleaned);
  if (!Number.isFinite(n) || n < min || n > max) return null;
  if (n === 0) return null;
  return n;
}

function normaliseerNaam(naam) {
  return String(naam || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/^(camping|campingplaats|campsite|camp\s*ground|caravan\s*park|aire|stellplatz)\s+/i, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function normaliseerType(raw, fallback = 'camping') {
  const tekst = String(raw || '').toLowerCase();
  if (tekst.includes('vakantiehuis') || tekst.includes('villa') || tekst.includes('chalet') || tekst.includes('vakantiewoning') || tekst.includes('holiday home')) return 'vakantiehuis';
  if (tekst.includes('b&b') || tekst.includes('bnb') || tekst.includes('bed and breakfast') || tekst.includes('guest house') || tekst.includes('guesthouse')) return 'bnb';
  if (tekst.includes('hotel')) return 'hotel';
  if (tekst.includes('camperplaats') || tekst.includes('aire') || tekst.includes('stellplatz') || tekst.includes('caravan site')) return 'camperplaats';
  if (tekst.includes('camping') || tekst.includes('campsite')) return 'camping';
  return ALLOWED_TYPES.has(fallback) ? fallback : 'camping';
}

function afstandMeters(lat1, lon1, lat2, lon2) {
  const rad = (g) => (g * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function similariteit(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.includes(b) || b.includes(a)) return 0.9;
  const tokensA = new Set(a.split(' '));
  const tokensB = new Set(b.split(' '));
  const overlap = [...tokensA].filter((t) => tokensB.has(t)).length;
  return (2 * overlap) / (tokensA.size + tokensB.size || 1);
}

function gridKey(lat, lon) {
  return `${Math.floor(lat / 0.003)}:${Math.floor(lon / 0.003)}`;
}

class BestaandeCampsites {
  constructor(rows) {
    this.rows = rows;
    this.grid = new Map();
    rows.forEach((r) => this.voegToeAanGrid(r));
  }
  voegToeAanGrid(row) {
    const key = gridKey(Number(row.lat), Number(row.lon));
    if (!this.grid.has(key)) this.grid.set(key, []);
    this.grid.get(key).push(row);
  }
  zoek(lat, lon, normNaam) {
    const gx = Math.floor(lat / 0.003);
    const gy = Math.floor(lon / 0.003);
    let beste = null;
    let besteScore = 0;
    for (let x = gx - 1; x <= gx + 1; x += 1) {
      for (let y = gy - 1; y <= gy + 1; y += 1) {
        for (const row of this.grid.get(`${x}:${y}`) || []) {
          const dist = afstandMeters(lat, lon, Number(row.lat), Number(row.lon));
          if (dist > 250) continue;
          const sim = similariteit(normNaam, row.normalized_name);
          if (sim >= 0.82 && sim > besteScore) {
            beste = row;
            besteScore = sim;
          }
        }
      }
    }
    return beste;
  }
  voegToe(row) {
    this.rows.push(row);
    this.voegToeAanGrid(row);
  }
}

function hashId(...parts) {
  return createHash('sha1').update(parts.join('|')).digest('hex');
}

function sqlValue(v) {
  if (v == null || v === '') return 'NULL';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : 'NULL';
  return `'${String(v).replace(/'/g, "''")}'`;
}

async function upsertCampsite(c) {
  const sql = `INSERT INTO campsites (id, name, normalized_name, type, lat, lon, address, city, region, country_code, website, source, source_id, osm_type, osm_id, description, image_url, created_at, updated_at, last_seen_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      normalized_name = excluded.normalized_name,
      type = excluded.type,
      lat = excluded.lat,
      lon = excluded.lon,
      address = COALESCE(excluded.address, campsites.address),
      city = COALESCE(excluded.city, campsites.city),
      region = COALESCE(excluded.region, campsites.region),
      country_code = COALESCE(excluded.country_code, campsites.country_code),
      website = COALESCE(excluded.website, campsites.website),
      source = CASE WHEN campsites.source = 'tradetracker' THEN 'tradetracker' ELSE excluded.source END,
      source_id = CASE WHEN campsites.source = 'tradetracker' THEN campsites.source_id ELSE excluded.source_id END,
      description = COALESCE(excluded.description, campsites.description),
      image_url = COALESCE(excluded.image_url, campsites.image_url),
      updated_at = excluded.updated_at,
      last_seen_at = excluded.last_seen_at`;
  if (DRY_RUN) return;
  await d1Query(sql, [
    c.id, c.name, c.normalized_name, c.type, c.lat, c.lon, c.address, c.city, c.region, c.country_code,
    c.website, c.source, c.source_id, c.osm_type, c.osm_id, c.description, c.image_url,
    c.created_at, c.updated_at, c.last_seen_at,
  ]);
}

async function upsertOffer(o) {
  const sql = `INSERT INTO affiliate_offers (id, campsite_id, provider, campaign_id, product_id, offer_name, affiliate_url, price, currency, image_url, active, last_seen_at, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
    ON CONFLICT(provider, campaign_id, product_id) DO UPDATE SET
      campsite_id = excluded.campsite_id,
      offer_name = excluded.offer_name,
      affiliate_url = excluded.affiliate_url,
      price = excluded.price,
      currency = excluded.currency,
      image_url = excluded.image_url,
      active = 1,
      last_seen_at = excluded.last_seen_at,
      updated_at = excluded.updated_at`;
  if (DRY_RUN) return;
  await d1Query(sql, [
    o.id, o.campsite_id, o.provider, o.campaign_id, o.product_id, o.offer_name, o.affiliate_url,
    o.price, o.currency, o.image_url, o.last_seen_at, o.created_at, o.updated_at,
  ]);
}

async function importFeed(cfg, bestaande) {
  const startedAt = new Date().toISOString();
  const format = (cfg.format || (String(cfg.url || '').toLowerCase().endsWith('.xml') ? 'xml' : 'csv')).toLowerCase();
  const text = await fetchFeed(cfg);
  const rows = format === 'xml' ? parseXml(text) : parseCsv(text, cfg.delimiter || ';');
  const mapping = { ...DEFAULT_MAPPING, ...(cfg.mapping || {}) };
  const campaignId = String(cfg.campaignId || cfg.name || 'default');
  const fallbackType = cfg.defaultType || 'camping';
  const defaultCountry = cfg.defaultCountryCode || '';

  let geldig = 0;
  let afgekeurd = 0;
  let nieuweCampsites = 0;
  let offers = 0;
  const verwerkt = new Set();

  for (const row of rows) {
    const naam = pick(row, mapping, 'name');
    const lat = parseCoord(pick(row, mapping, 'lat'), -90, 90);
    const lon = parseCoord(pick(row, mapping, 'lon'), -180, 180);
    const url = pick(row, mapping, 'url');
    if (!naam || lat === null || lon === null || !/^https?:\/\//i.test(url)) {
      afgekeurd += 1;
      continue;
    }
    const normNaam = normaliseerNaam(naam);
    if (!normNaam) {
      afgekeurd += 1;
      continue;
    }
    geldig += 1;
    const nu = new Date().toISOString();
    const type = normaliseerType(pick(row, mapping, 'type'), fallbackType);
    const city = pick(row, mapping, 'city') || null;
    const region = pick(row, mapping, 'region') || null;
    const country = (pick(row, mapping, 'country') || defaultCountry || '').toUpperCase().slice(0, 2) || null;
    const address = pick(row, mapping, 'address') || null;
    const website = pick(row, mapping, 'website') || null;
    const description = pick(row, mapping, 'description') || null;
    const image = pick(row, mapping, 'image') || null;
    const campsiteRef = pick(row, mapping, 'campsiteId') || normNaam;
    const sourceId = `${campaignId}:${campsiteRef}`;

    let campsite = bestaande.zoek(lat, lon, normNaam)
      || bestaande.rows.find((r) => r.source === 'tradetracker' && r.source_id === sourceId)
      || null;

    if (!campsite) {
      campsite = {
        id: `tt_${hashId(campaignId, campsiteRef).slice(0, 24)}`,
        name: naam,
        normalized_name: normNaam,
        type,
        lat,
        lon,
        address,
        city,
        region,
        country_code: country,
        website,
        source: 'tradetracker',
        source_id: sourceId,
        osm_type: null,
        osm_id: null,
        description,
        image_url: image,
        created_at: nu,
        updated_at: nu,
        last_seen_at: nu,
      };
      await upsertCampsite(campsite);
      bestaande.voegToe(campsite);
      nieuweCampsites += 1;
    } else {
      campsite = {
        ...campsite,
        name: campsite.name || naam,
        type: campsite.type || type,
        address: campsite.address || address,
        city: campsite.city || city,
        region: campsite.region || region,
        country_code: campsite.country_code || country,
        website: campsite.website || website,
        description: campsite.description || description,
        image_url: campsite.image_url || image,
        // Promoveer een OSM-fallback naar TradeTracker als er een echte offer is.
        source: 'tradetracker',
        source_id: campsite.source === 'tradetracker' ? (campsite.source_id || sourceId) : sourceId,
        updated_at: nu,
        last_seen_at: nu,
      };
      await upsertCampsite(campsite);
    }

    const urlSafe = url.trim();
    if (verwerkt.has(urlSafe)) continue;
    verwerkt.add(urlSafe);
    const productId = pick(row, mapping, 'offerId') || `url:${hashId(urlSafe).slice(0, 20)}`;
    const offerId = `off_${hashId('tradetracker', campaignId, productId).slice(0, 24)}`;
    const prijsTekst = pick(row, mapping, 'price').replace(',', '.');
    const prijs = prijsTekst && Number.isFinite(Number(prijsTekst)) ? Number(prijsTekst) : null;
    const currency = pick(row, mapping, 'currency') || null;
    await upsertOffer({
      id: offerId,
      campsite_id: campsite.id,
      provider: 'tradetracker',
      campaign_id: campaignId,
      product_id: productId,
      offer_name: pick(row, mapping, 'offerName') || campsite.name,
      affiliate_url: urlSafe,
      price: prijs,
      currency,
      image_url: image || campsite.image_url || null,
      last_seen_at: nu,
      created_at: nu,
      updated_at: nu,
    });
    offers += 1;
  }

  if (!DRY_RUN && geldig > 0) {
    await d1Query(
      `UPDATE affiliate_offers SET active = 0, updated_at = ? WHERE provider = 'tradetracker' AND campaign_id = ? AND last_seen_at < ?`,
      [new Date().toISOString(), campaignId, startedAt]
    );
  }

  log(`feed ${cfg.name}: ${rows.length} rijen, ${geldig} geldig, ${afgekeurd} overgeslagen, ${nieuweCampsites} nieuwe campsites, ${offers} offers`);
  return { rows: rows.length, geldig, afgekeurd, nieuweCampsites, offers };
}

async function main() {
  const feeds = loadFeeds();
  let bestaandeRows = [];
  if (!DRY_RUN) {
    log('Bestaande campsites laden…');
    bestaandeRows = await d1Query('SELECT id, name, normalized_name, type, lat, lon, address, city, region, country_code, website, source, source_id, description, image_url, created_at FROM campsites LIMIT 100000');
  }
  const bestaande = new BestaandeCampsites(bestaandeRows);
  for (const feed of feeds) {
    log(`Import gestart: ${feed.name}${DRY_RUN ? ' (dry-run)' : ''}`);
    await importFeed(feed, bestaande);
  }
  log('Import afgerond.');
}

main().catch((err) => {
  console.error(err?.message || err);
  process.exit(1);
});
