import { NextResponse, NextRequest } from 'next/server';
import { createHash, randomUUID } from 'crypto';
import { createD1CompatClient } from '@/lib/d1-client';
import { publishRealtimeEvent } from '@/lib/realtime-server';
import { AccessToken } from 'livekit-server-sdk';
import type { VideoGrant } from 'livekit-server-sdk';
import { envValue } from '@/lib/cloudflare';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { leesJsonObject, verwijderServerPlanVelden } from '@/lib/security';

// Helper: hash token voor opslag
function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

// In-memory fallback voor development zonder Supabase (gedeeld met share-pay route)
type DevShareEntry = { plan_data: any; bestemming: string; expiresAt: string };
const globalStore = globalThis as any;
if (!globalStore.__devShareStore) globalStore.__devShareStore = new Map<string, DevShareEntry>();
const devShareStore: Map<string, DevShareEntry> = globalStore.__devShareStore;

// Vervaldatum kan in de kolom share_expires_at staan (secure-schema) of in
// plan_data._shareExpiresAt (legacy-schema zonder secure-migratie).
function isVerlopen(rij: any): boolean {
  const exp = rij?.share_expires_at || rij?.plan_data?._shareExpiresAt || null;
  return !!exp && new Date(exp) < new Date();
}

// Genereer een LiveKit-access-token voor een deelnemer om de bel-ruimte te joinen.
// Kamer naam is gebaseerd op een hash van het share-token (zelfde patroon als Daily).
// Token is 2 uur geldig en verleent publish/rechte voor audio-only gesprekken.
async function genereerLiveKitToken(shareToken: string, userName: string): Promise<string> {
  const roomName = `rx-${createHash('sha256').update(`bel:${shareToken}`).digest('hex').slice(0, 20)}`;
  const apiKey = envValue('LIVEKIT_API_KEY');
  const apiSecret = envValue('LIVEKIT_API_SECRET');
  if (!apiKey || !apiSecret) throw new Error('LiveKit niet geconfigureerd');
  const at = new AccessToken(apiKey, apiSecret, {
    identity: `${userName}-${randomUUID().slice(0, 8)}`,
    name: userName,
    ttl: 2 * 60 * 60,
  });
  at.addGrant({ room: roomName, roomJoin: true, canPublish: true, canSubscribe: true, canPublishData: false } as VideoGrant);
  return at.toJwt();
}

function getShareNaamFromToken(token: string): string {
  // Simpele extractie van de gebruikersnaam uit het 8-cijferige token
  // of valideer en retourneer een standaardnaam
  if (/^\d{8}$/.test(token)) {
    return 'Reiziger';
  }
  return 'Onbekend';
}

// Huidige dagelijkse bell-status returnen (server-side kill switch)
function bellenAanStatus(): boolean {
  return envValue('BELLEN_UIT') !== '1';
}

// Zoek rij eerst via beveiligde kolom (share_token_hash), daarna via legacy-kolom (share_token).
async function zoekRij(admin: any, tokenHash: string, kolommen: string) {
  const secure = await admin
    .from('reisplannen')
    .select(`${kolommen},share_expires_at`)
    .eq('share_token_hash', tokenHash)
    .maybeSingle();
  if (!secure.error && secure.data) return secure.data;

  const legacy = await admin
    .from('reisplannen')
    .select(kolommen)
    .eq('share_token', tokenHash)
    .maybeSingle();
  if (!legacy.error && legacy.data) return legacy.data;

  return null;
}

// Realtime broadcast naar alle openstaande tabs van deze gedeelde reis.
// Verstuurd via de HTTP-API van Realtime (werkt in serverless functies,
// zonder persistente socket). Mislukken mag de save nooit laten falen:
// clients vallen terug op polling.
async function broadcastSharedUpdate(token: string, payload: Record<string, any>, event = 'plan_gewijzigd'): Promise<void> {
  try {
    await publishRealtimeEvent(hashToken(token), event, payload);
  } catch {
    // Stil falen — de polling-fallback op de client vangt dit op.
  }
}

// Haal de share-rol ('edit'|'view') op voor een rij-id; 'edit' als de kolom
// nog niet bestaat (migratie niet toegepast) of bij een fout.
async function haalShareRol(admin: any, rijId: string): Promise<string> {
  try {
    const { data, error } = await admin
      .from('reisplannen')
      .select('share_role')
      .eq('id', rijId)
      .maybeSingle();
    if (error || !data) return 'edit';
    return data.share_role === 'view' ? 'view' : 'edit';
  } catch {
    return 'edit';
  }
}

// Werk een gedeelde rij bij met optimistic locking + retry. Twee tabs die
// tegelijk opslaan (live autosave + presence + chat) mogen elkaars
// server-side staat (_participants/_session/_chat/_generation) niet
// overschrijven: de update is geblokkeerd op de zojuist gelezen updated_at.
// Past een andere request de rij tussentijds aan, dan leest `bouwPlan` de
// verse stand en wordt de merge opnieuw uitgevoerd (max. 4 pogingen).
async function werkPlanBijMetVersieCheck(
  admin: any,
  rijId: string,
  bouwPlan: (huidigPlan: Record<string, any>) => Record<string, any>,
): Promise<Record<string, any>> {
  for (let poging = 0; poging < 12; poging++) {
    const { data: huidig, error: leesFout } = await admin
      .from('reisplannen')
      .select('plan_data, updated_at')
      .eq('id', rijId)
      .maybeSingle();
    if (leesFout) throw leesFout;
    const huidigPlan = (huidig?.plan_data || {}) as Record<string, any>;
    const nieuwPlan = bouwPlan(huidigPlan);
    const nu = new Date().toISOString();
    let query = admin.from('reisplannen').update({ plan_data: nieuwPlan, updated_at: nu }).eq('id', rijId);
    if (huidig?.updated_at) query = query.eq('updated_at', huidig.updated_at);
    const { data: rijen, error: schrijfFout } = await query.select('id, plan_data, updated_at');
    if (schrijfFout) throw schrijfFout;
    if (rijen && rijen.length > 0) return rijen[0].plan_data as Record<string, any>;
    // 0 rijen bijgewerkt: een andere request was ons voor → korte jitter voor retry.
    await new Promise((r) => setTimeout(r, 20 + Math.random() * 90));
  }
  throw new Error('VERSIE_CONFLICT');
}

// Server-eigen keys in plan_data: nooit door de client meesturen/overschrijven.
const SERVER_KEYS = new Set(['_activity', '_lastChange', '_shareExpiresAt', 'shareToken', 'sharePaid', 'reisId', '_participants', '_session', '_chat', '_wizardChat', '_wizardChatVersie', '_generation', '_stepConfirmations', '_fieldConfirmations', '_reiscodeMode', '_reiscodeOwnerEmails', '_reiscodeCreatedAt']);

const GENERATION_STALE_MS = 90_000;

const GENERATION_SNAPSHOT_FIELDS = [
  'bestemming', 'vertrekLocatie', 'aankomstLocatie', 'locatiesZelfde', 'totaalNachten',
  'startDatum', 'eindDatum', 'datumsFlexibel', 'gezelschap', 'voorWie', 'aantalPersonen',
  'aantalKinderen', 'huisdierenMee', 'sfeer', 'specifiekeInteresses', 'budgetNiveau', 'campingOvernachtingen',
  'campingStrategie', 'campingSpecifiekeDagen', 'andereAccommodaties',
  'hotelOvernachtingen', 'hotelComfortNiveau',
  'reisritme', 'campingVoorkeur', 'tolwegenVoorkeur', 'maxRijUrenHeenreis',
  'maxRijUrenOpBestemming', 'voertuigType', 'gekozenHuurVoertuig', 'gekozenRouteOptie',
  'autoMerkModel', 'lengteMeter', 'hoogteMeter', 'breedteMeter', 'gewichtKg', 'maxTrekgewichtKg', 'milieuklasse', 'camperType', 'caravanType', 'multiCountryLijst',
  'reisStijl', 'maxAfstandVerhuurder', 'verwachtLuxeNiveau',
] as const;

const CORE_CONFIRM_FIELDS = [
  'gezelschap', 'voorWie', 'aantalPersonen', 'aantalKinderen', 'huisdierenMee',
  'startDatum', 'eindDatum', 'totaalNachten', 'datumsFlexibel',
  'bestemming', 'vertrekLocatie', 'aankomstLocatie', 'locatiesZelfde', 'multiCountryLijst', 'reisStijl',
  'sfeer', 'specifiekeInteresses', 'budgetNiveau', 'reisritme', 'campingVoorkeur', 'campingOvernachtingen',
  'campingStrategie', 'campingSpecifiekeDagen', 'andereAccommodaties',
  'hotelOvernachtingen', 'hotelComfortNiveau',
  'tolwegenVoorkeur', 'maxRijUrenHeenreis', 'maxRijUrenOpBestemming',
  'voertuigType', 'gekozenHuurVoertuig', 'gekozenRouteOptie', 'autoMerkModel',
  'lengteMeter', 'hoogteMeter', 'breedteMeter', 'gewichtKg', 'maxTrekgewichtKg', 'camperType', 'caravanType', 'maxAfstandVerhuurder', 'verwachtLuxeNiveau',
] as const;

const STEP_CONFIRMATION_FIELDS: Record<string, string[]> = {
  gezelschap: ['gezelschap', 'voorWie', 'aantalPersonen', 'aantalKinderen', 'huisdierenMee'],
  datums: ['startDatum', 'eindDatum', 'totaalNachten', 'datumsFlexibel'],
  reisstijl: ['reisStijl', 'bestemming', 'vertrekLocatie', 'aankomstLocatie', 'locatiesZelfde', 'multiCountryLijst'],
  bestemming_sfeer: ['reisStijl', 'bestemming', 'vertrekLocatie', 'aankomstLocatie', 'locatiesZelfde', 'multiCountryLijst'],
  tempo_budget: ['sfeer', 'specifiekeInteresses', 'budgetNiveau', 'campingOvernachtingen', 'campingStrategie', 'campingSpecifiekeDagen', 'andereAccommodaties', 'hotelOvernachtingen', 'hotelComfortNiveau', 'reisritme', 'campingVoorkeur', 'tolwegenVoorkeur', 'maxRijUrenHeenreis', 'maxRijUrenOpBestemming'],
  voertuig_keuze: ['voertuigType', 'gekozenHuurVoertuig', 'camperType', 'caravanType'],
  voertuig_details: ['gekozenHuurVoertuig', 'verwachtLuxeNiveau', 'voertuigEigenVoorkeuren', 'camperType', 'caravanType', 'maxAfstandVerhuurder', 'autoMerkModel', 'lengteMeter', 'hoogteMeter', 'breedteMeter', 'gewichtKg', 'maxTrekgewichtKg'],
  route_voorstellen: ['gekozenRouteOptie'],
  genereren_klaar: [...GENERATION_SNAPSHOT_FIELDS],
};

// Leesbare labels voor de activiteitendiff ("wat is er aangepast").
const FIELD_LABELS: Record<string, string> = {
  bestemming: 'Bestemming',
  vertrekLocatie: 'Vertrekplek',
  vertrekLat: 'Vertrekbreedte',
  vertrekLng: 'Vertreklengte',
  aankomstLocatie: 'Aankomstplek',
  startDatum: 'Startdatum',
  eindDatum: 'Einddatum',
  totaalNachten: 'Reisduur',
  datumsFlexibel: 'Flexibele data',
  gezelschap: 'Gezelschap',
  voorWie: 'Voor wie',
  aantalPersonen: 'Aantal personen',
  aantalKinderen: 'Aantal kinderen',
  huisdierenMee: 'Huisdieren',
  sfeer: 'Sfeer',
  specifiekeWensen: 'Wensen',
  specifiekeInteresses: 'Interesses',
  budgetNiveau: 'Budget',
  campingOvernachtingen: 'Campings',
  campingStrategie: 'Overnachtingsstrategie',
  campingSpecifiekeDagen: 'Campingdagen',
  andereAccommodaties: 'Andere accommodaties',
  hotelOvernachtingen: 'Hotels',
  hotelComfortNiveau: 'Hotelcomfort',
  routeVerhaal: 'ReX-routeverhaal',
  routeKernzin: 'ReX-kernzin',
  routeRedenen: 'ReX-route-redenen',
  voertuigType: 'Voertuigtype',
  gekozenHuurVoertuig: 'Voertuig',
  gekozenRouteOptie: 'Route',
  multiCountryLijst: 'Landen',
  camperErvaring: 'Camperervaring',
  reisritme: 'Reisritme',
  campingVoorkeur: 'Campingvoorkeur',
  tolwegenVoorkeur: 'Tolwegenvoorkeur',
  maxRijUrenHeenreis: 'Max rijuren heenreis',
  maxRijUrenOpBestemming: 'Max rijuren ter plekke',
  autoMerkModel: 'Auto',
  lengteMeter: 'Voertuiglengte',
  hoogteMeter: 'Voertuighoogte',
  breedteMeter: 'Voertuigbreedte',
  gewichtKg: 'Voertuiggewicht',
  maxTrekgewichtKg: 'Max trekgewicht',
  notities: 'Notities',
  interessanteBezienswaardighedenKaart: 'Bezienswaardigheden',
  reisvoorzieningen: 'Reisvoorzieningen',
  reisStijl: 'Reisstijl',
  locatiesZelfde: 'Rondreis-start/eindpunt',
  camperType: 'Campertype',
  caravanType: 'Caravantype',
  maxAfstandVerhuurder: 'Max. afstand verhuurder',
  verwachtLuxeNiveau: 'Comfortniveau voertuig',
};

function sanitizeEditedBy(value: any): string {
  const s = typeof value === 'string' ? value.trim().slice(0, 40) : '';
  return s || 'Reisgenoot';
}

function veiligeChatId(value: any): string {
  const id = typeof value === 'string' ? value.trim().slice(0, 64) : '';
  return /^[A-Za-z0-9_-]+$/.test(id) ? id : randomUUID();
}

// Draft-concepten (live meekijken): alleen bekende keuzevelden met begrensde
// waarden. Drafts zijn vluchtige previews per deelnemer — ze wijzigen nooit
// bevestigde planvelden. `gekozenHuurVoertuig` komt hier uitsluitend als
// leesbare titel-string binnen (preview); objecten worden door de sanitizer
// verworpen. Spiegel van `KEUZE_VELDEN` in app/reisplanner/page.tsx.
const DRAFT_VELDEN = new Set<string>([...CORE_CONFIRM_FIELDS, 'specifiekeWensen']);

// Alle keuzevelden waarop de veldmerge van toepassing is (spiegel van
// `KEUZE_VELDEN` in app/reisplanner/page.tsx): CORE_CONFIRM_FIELDS plus de
// velden die alleen client-side als keuzeveld leven.
const KEUZE_VELDEN_SERVER: string[] = [...CORE_CONFIRM_FIELDS, 'specifiekeWensen', 'voertuigEigenVoorkeuren', 'milieuklasse', 'camperErvaring'];
function sanitizeDraft(value: any): Record<string, any> {
  const out: Record<string, any> = {};
  if (!value || typeof value !== 'object' || Array.isArray(value)) return out;
  for (const [k, v] of Object.entries(value)) {
    if (!DRAFT_VELDEN.has(k)) continue;
    if (typeof v === 'string') {
      const s = v.trim().slice(0, 120);
      if (s) out[k] = s;
    } else if (typeof v === 'number' || typeof v === 'boolean') {
      out[k] = v;
    } else if (Array.isArray(v)) {
      const items = v
        .filter((x) => typeof x === 'string' || typeof x === 'number')
        .slice(0, 20)
        .map((x) => (typeof x === 'string' ? x.slice(0, 120) : x));
      if (items.length > 0) out[k] = items;
    }
  }
  return out;
}

// Verwijder server-eigen keys uit een plan_data-object.
function schoonPlan(plan: any): Record<string, any> {
  const out: Record<string, any> = {};
  if (!plan || typeof plan !== 'object') return out;
  for (const [k, v] of Object.entries(plan)) {
    if (!SERVER_KEYS.has(k)) out[k] = v;
  }
  return out;
}

// Canonieke serialisatie (objectkeys gesorteerd): Postgres jsonb bewaart de
// sleutelvolgorde niet, dus plain JSON.stringify geeft vals-positieve diffs.
function canonical(value: any): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  const keys = Object.keys(value).sort();
  return '{' + keys.map((k) => JSON.stringify(k) + ':' + canonical(value[k])).join(',') + '}';
}

function gesorteerdeLijst(value: any): any {
  return Array.isArray(value) ? [...value].sort((a, b) => String(a).localeCompare(String(b))) : value;
}

function generationSnapshotObject(plan: any): Record<string, any> {
  const p = plan || {};
  const out: Record<string, any> = {};
  for (const veld of GENERATION_SNAPSHOT_FIELDS) {
    if (veld === 'gekozenHuurVoertuig' && p.gekozenHuurVoertuig) {
      const v = p.gekozenHuurVoertuig;
      out[veld] = { id: v.id ?? null, title: v.title ?? null, lengte: v.lengte ?? null, hoogte: v.hoogte ?? null };
    } else if (['sfeer', 'specifiekeInteresses', 'multiCountryLijst', 'campingSpecifiekeDagen', 'andereAccommodaties'].includes(veld)) {
      out[veld] = gesorteerdeLijst(p[veld]);
    } else {
      out[veld] = p[veld];
    }
  }
  return out;
}

function generationSnapshotHash(plan: any): string {
  return createHash('sha256').update(canonical(generationSnapshotObject(plan))).digest('hex');
}

function legeGenerationState(plan: any) {
  return {
    status: 'idle',
    confirmedBy: [] as string[],
    snapshotHash: generationSnapshotHash(plan),
    claimedBy: null as string | null,
    claimedClientId: null as string | null,
    claimedAt: null as string | null,
    heartbeatAt: null as string | null,
    generationId: null as string | null,
    generatedAt: null as string | null,
    staleSnapshot: false,
  };
}

function normaliseerGenerationState(oudPlan: any, huidigPlan: any) {
  const hash = generationSnapshotHash(huidigPlan);
  const vorige = (oudPlan || {})._generation;
  if (!vorige || typeof vorige !== 'object') return legeGenerationState(huidigPlan);

  const basis = {
    status: vorige.status === 'generating' || vorige.status === 'done' ? vorige.status : 'idle',
    confirmedBy: Array.isArray(vorige.confirmedBy) ? [...new Set(vorige.confirmedBy.filter((n: any) => typeof n === 'string' && n.trim()))] : [],
    snapshotHash: typeof vorige.snapshotHash === 'string' && vorige.snapshotHash ? vorige.snapshotHash : hash,
    claimedBy: typeof vorige.claimedBy === 'string' ? vorige.claimedBy : null,
    claimedAt: vorige.claimedAt || null,
    heartbeatAt: vorige.heartbeatAt || null,
    generationId: vorige.generationId || null,
    generatedAt: vorige.generatedAt || null,
    staleSnapshot: false,
  };

  // Een lopende generatie blijft van de claimende tab, ook als het profiel
  // intussen is aangepast. De nieuwe stand wordt pas na afronding een nieuwe ronde.
  if (basis.status === 'generating') {
    return { ...basis, staleSnapshot: basis.snapshotHash !== hash };
  }
  if (basis.snapshotHash !== hash) return legeGenerationState(huidigPlan);
  return basis;
}

function generationVereisteNamen(plan: any, fallbackNaam: string): string[] {
  const deelnemers: any[] = Array.isArray(plan?._participants) ? plan._participants : [];
  const gestart: string[] = deelnemers
    .filter((p: any) => p?.startedAt && typeof p.name === 'string' && p.name.trim())
    .map((p: any) => sanitizeEditedBy(p.name));
  const vereisten = [...new Set(gestart)];
  return vereisten.length > 0 ? vereisten : [sanitizeEditedBy(fallbackNaam)];
}

function generationQuorum(plan: any, generation: any, fallbackNaam: string) {
  const requiredBy = generationVereisteNamen(plan, fallbackNaam);
  const confirmedBy = Array.isArray(generation?.confirmedBy) ? generation.confirmedBy : [];
  const missingBy = requiredBy.filter((naam) => !confirmedBy.includes(naam));
  return { requiredBy, confirmedBy, missingBy, complete: missingBy.length === 0 };
}

function verwerkGenerationActie(oudPlanOrig: any, actie: string, participantNaam: string, generationId?: string | null) {
  const oudPlan = oudPlanOrig || {};
  const nu = new Date().toISOString();
  const hash = generationSnapshotHash(oudPlan);
  let generation = normaliseerGenerationState(oudPlan, oudPlan);
  const quorum = () => generationQuorum(oudPlan, generation, participantNaam);
  const resultaat = (ok: boolean, status: number, extra: Record<string, any> = {}) => {
    const q = quorum();
    return {
      ok,
      status,
      plan: { ...oudPlan, _generation: generation },
      generation,
      requiredBy: q.requiredBy,
      confirmedBy: q.confirmedBy,
      missingBy: q.missingBy,
      quorumComplete: generation.snapshotHash === hash ? q.complete : false,
      ...extra,
    };
  };

  if (actie === 'confirm') {
    if (generation.status === 'generating') {
      generation = {
        ...generation,
        confirmedBy: [...new Set([...generation.confirmedBy, participantNaam])],
      };
      return resultaat(true, 200);
    }
    if (generation.status === 'done' && generation.snapshotHash === hash) {
      return resultaat(true, 200, { alKlaar: true });
    }
    generation = {
      ...legeGenerationState(oudPlan),
      confirmedBy: generation.snapshotHash === hash ? [...new Set([...generation.confirmedBy, participantNaam])] : [participantNaam],
      snapshotHash: hash,
    };
    return resultaat(true, 200);
  }

  if (actie === 'claim') {
    if (generation.snapshotHash !== hash) {
      generation = legeGenerationState(oudPlan);
      return resultaat(false, 409, { foutCode: 'PROFIEL_GE_CHANGED', fout: 'Het profiel is veranderd. Bevestig de generatie opnieuw.' });
    }
    if (generation.status === 'done') {
      return resultaat(false, 409, { foutCode: 'AL_KLAAR', fout: 'De route voor deze profielstand is al gegenereerd.', alKlaar: true });
    }
    const q = quorum();
    if (!q.complete) {
      return resultaat(false, 409, {
        foutCode: 'WACHT_OP_BEVESTIGING',
        fout: q.missingBy.length > 0
          ? `Wachten op bevestiging van ${q.missingBy.join(', ')}.`
          : 'Nog niet iedereen heeft de generatie bevestigd.',
      });
    }
    if (generation.status === 'generating') {
      const zelfdeClaim = generation.claimedBy === participantNaam && (!generationId || generation.generationId === generationId);
      if (zelfdeClaim) {
        generation = { ...generation, heartbeatAt: nu };
        return resultaat(true, 200);
      }
      const hartslagVers = generation.heartbeatAt && Date.now() - new Date(generation.heartbeatAt).getTime() < GENERATION_STALE_MS;
      if (hartslagVers) {
        return resultaat(false, 409, {
          foutCode: 'AL_BEZIG',
          fout: `${generation.claimedBy || 'Een reisgenoot'} genereert de route al.`,
        });
      }
      // Geen hartslag meer: een andere bevestigde deelnemer neemt over.
    }
    generation = {
      ...generation,
      status: 'generating',
      snapshotHash: hash,
      claimedBy: participantNaam,
      claimedAt: nu,
      heartbeatAt: nu,
      generationId: randomUUID(),
      generatedAt: null,
      staleSnapshot: false,
    };
    return resultaat(true, 200);
  }

  if (actie === 'heartbeat') {
    if (generation.status === 'generating' && generation.claimedBy === participantNaam) {
      generation = { ...generation, heartbeatAt: nu };
      return resultaat(true, 200);
    }
    return resultaat(false, 409, { foutCode: 'GEEN_CLAIM', fout: 'Deze tab genereert de route niet meer.' });
  }

  if (actie === 'complete') {
    const past = generation.status === 'generating'
      && generation.claimedBy === participantNaam
      && (!generationId || !generation.generationId || generation.generationId === generationId);
    if (!past) return resultaat(false, 409, { foutCode: 'GEEN_CLAIM', fout: 'De generatieclaim hoort niet meer bij deze tab.' });
    generation = { ...generation, status: 'done', generatedAt: nu, heartbeatAt: nu };
    return resultaat(true, 200);
  }

  if (actie === 'release') {
    // Idempotent: als de generatie al klaar is, al vrijgegeven is of door een
    // andere tab is overgenomen, valt er niets meer vrij te geven.
    const past = generation.status === 'generating'
      && generation.claimedBy === participantNaam
      && (!generationId || !generation.generationId || generation.generationId === generationId);
    if (!past) return resultaat(true, 200);
    generation = {
      ...generation,
      status: 'idle',
      claimedBy: null,
      claimedAt: null,
      heartbeatAt: null,
      generationId: null,
      generatedAt: null,
    };
    return resultaat(true, 200);
  }

  return resultaat(false, 400, { foutCode: 'ONBEKENDE_ACTIE', fout: 'Onbekende generatieactie.' });
}

// Veldniveau-diff tussen oud en nieuw plan_data → leesbare wijzigingenlabels.
function diffPlanData(oudPlan: any, nieuwPlan: any): string[] {
  const oud = schoonPlan(oudPlan);
  const nieuw = schoonPlan(nieuwPlan);
  const changes: string[] = [];

  const keys = new Set([...Object.keys(oud), ...Object.keys(nieuw)]);
  for (const k of keys) {
    if (k === 'dagPlanningsLijst') continue;
    if (canonical(oud[k]) !== canonical(nieuw[k])) {
      changes.push(FIELD_LABELS[k] || k);
    }
  }

  const oudDagen = Array.isArray(oud.dagPlanningsLijst) ? oud.dagPlanningsLijst : [];
  const nieuwDagen = Array.isArray(nieuw.dagPlanningsLijst) ? nieuw.dagPlanningsLijst : [];
  if (oudDagen.length !== nieuwDagen.length) {
    changes.push(`Dagplanning: ${oudDagen.length} → ${nieuwDagen.length} dagen`);
  } else if (canonical(oudDagen) !== canonical(nieuwDagen)) {
    changes.push('Dagplanning aangepast');
  }

  return changes;
}

// Bouw het op te slaan plan_data: clientdata geschoond + behoud token/vervaldatum
// + nieuwe _lastChange/_activity op basis van de server-side diff.
function bouwOpgeslagenPlan(oudPlan: any, nieuwPlan: any, editedBy: string, presenceOpts?: { participant?: string | null; startRequested?: boolean; beginNu?: boolean; stap?: string | null; stapClientAt?: number | null; stepConfirmation?: string | null; draft?: Record<string, any> | null; gewijzigdeVelden?: string[] | null; penTakeover?: boolean; penVanParticipant?: boolean; typt?: boolean | null }) {
  const oud = oudPlan || {};
  const stored: Record<string, any> = { ...schoonPlan(nieuwPlan), sharePaid: true };
  const nu = new Date().toISOString();

  if (oud.shareToken) stored.shareToken = oud.shareToken;
  if (oud._reiscodeMode) stored._reiscodeMode = oud._reiscodeMode;
  if (Array.isArray(oud._reiscodeOwnerEmails)) stored._reiscodeOwnerEmails = oud._reiscodeOwnerEmails;
  if (oud._reiscodeCreatedAt) stored._reiscodeCreatedAt = oud._reiscodeCreatedAt;
  if (oud._shareExpiresAt) stored._shareExpiresAt = oud._shareExpiresAt;
  else if (nieuwPlan && typeof nieuwPlan === 'object' && nieuwPlan._shareExpiresAt) stored._shareExpiresAt = nieuwPlan._shareExpiresAt;

  // Veldmerge: stuurt de client een gewijzigdeVelden-lijst mee (autosave +
  // stapbevestiging), dan overschrijven alleen díe keuzevelden de serverstand;
  // alle overige keuzevelden behouden de actuele serverwaarde. Zo kan een
  // verouderde tab met een volledige (stale) payload nooit ongemerkt
  // andermans recente keuzes terugdraaien. Zonder lijst geldt het volledige
  // clientplan (oudere clients).
  if (Array.isArray(presenceOpts?.gewijzigdeVelden)) {
    const gewijzigd = new Set<string>(presenceOpts.gewijzigdeVelden);
    for (const veld of KEUZE_VELDEN_SERVER) {
      if (gewijzigd.has(veld)) continue;
      if (veld in oud) stored[veld] = oud[veld];
      else delete stored[veld];
    }
  }

  const changes = diffPlanData(oud, stored);
  if (changes.length > 0) {
    const lastChange = { by: editedBy, at: nu, changes };
    stored._lastChange = lastChange;
    const oudActivity = Array.isArray(oud._activity) ? oud._activity : [];
    stored._activity = [lastChange, ...oudActivity].slice(0, 25);
  } else {
    if (oud._lastChange) stored._lastChange = oud._lastChange;
    if (Array.isArray(oud._activity)) stored._activity = oud._activity;
  }

  const stapBevestigingen: Record<string, any> = (oud._stepConfirmations && typeof oud._stepConfirmations === 'object')
    ? { ...oud._stepConfirmations }
    : {};
  const stapSleutel = typeof presenceOpts?.stepConfirmation === 'string' ? presenceOpts.stepConfirmation : null;
  if (stapSleutel && STEP_CONFIRMATION_FIELDS[stapSleutel]) {
    stapBevestigingen[stapSleutel] = { by: editedBy, at: nu };
  }
  stored._stepConfirmations = stapBevestigingen;

  // Generatiestatus server-side normaliseren: een profielwijziging start een
  // nieuwe bevestigingsronde, tenzij er al iemand aan het genereren is.
  stored._generation = normaliseerGenerationState(oud, stored);

  // Chatgeschiedenis server-side behouden (nooit op basis van clientdata)
  if (Array.isArray(oud._chat)) stored._chat = oud._chat;
  if (Array.isArray(oud._wizardChat)) stored._wizardChat = oud._wizardChat;
  if (typeof oud._wizardChatVersie === 'number' && Number.isFinite(oud._wizardChatVersie) && oud._wizardChatVersie >= 0) {
    stored._wizardChatVersie = Math.floor(oud._wizardChatVersie);
  }

  // Aanwezigheid/startstatus server-side mergen (nooit op basis van clientlijsten)
  const pres = mergePresence(oud, presenceOpts?.participant ?? null, !!presenceOpts?.startRequested, !!presenceOpts?.beginNu, presenceOpts?.stap ?? null, presenceOpts?.draft ?? undefined, { penTakeover: presenceOpts?.penTakeover === true, penVanParticipant: presenceOpts?.penVanParticipant !== false }, presenceOpts?.typt ?? null, presenceOpts?.stapClientAt ?? null);
  stored._participants = pres.participants;
  stored._session = pres.session;

  return stored;
}

function wizardChatVersieVan(plan: any): number {
  const n = Number(plan?._wizardChatVersie);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
}

function beperkWizardChatBerichten(lijst: any[], maxZichtbaar = 50): any[] {
  if (!Array.isArray(lijst)) return [];
  let zichtbaar = 0;
  let start = lijst.length;
  for (let i = lijst.length - 1; i >= 0; i -= 1) {
    start = i;
    if (lijst[i]?.soort !== 'stap_grens') {
      zichtbaar += 1;
      if (zichtbaar >= maxZichtbaar) break;
    }
  }
  return lijst.slice(start);
}

// Wizard-chat (ReX ↔ gebruiker) server-side samenvoegen: standaard union op
// bericht-id met de bestaande geschiedenis. Met `vervangen` is de inkomende
// lijst leidend (terugspoelen na 'Vorige vraag'); anders kan oude chat nooit
// verdwijnen. Stapgrenzen zijn interne metadata en worden nooit op tekst
// gededupliceerd. Laatste 50 zichtbare berichten (+ hun grenzen) bewaard.
function mergeWizardBerichten(oudPlan: any, nieuw: any, vervangen = false): any[] {
  const oud = Array.isArray(oudPlan?._wizardChat) ? oudPlan._wizardChat : [];
  // Canonieke sleutel per bericht: ReX-teksten bevatten soms de lokale naam
  // ("Hoi, Roel!", "Uitstekende keuze, Stan!") — bij pen-overname maakt de
  // andere client hetzelfde bericht met z'n eigen naam. Normaliseren zodat
  // dubbels samenvallen; bestaande historie wordt bij deze merge opgeschoond.
  const canonSleutel = (m: any): string | null => {
    if (!m || typeof m.tekst !== 'string') return null;
    if (m.afzender === 'gebruiker') return `gebruiker|${m.tekst}`;
    if (m.tekst.startsWith('Hoi') && m.tekst.includes('Ik ben ReX')) return 'rex|__intro__';
    const genormaliseerd = m.tekst
      .replace(/,\s*[A-Z][\p{L}'-]{1,30}[,.!]/gu, '!')
      .replace(/\s[A-Z][\p{L}'-]{1,30}[,.!]/gu, '!')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
    return `rex|${genormaliseerd}`;
  };
  const schoonBericht = (m: any): any | null => {
    if (!m || typeof m.id !== 'string' || !m.id.trim()) return null;
    if (m.soort === 'stap_grens') {
      const stap = typeof m.stap === 'string' ? m.stap.trim().slice(0, 32) : '';
      if (!stap || !/^[a-z_]+$/.test(stap)) return null;
      return {
        id: m.id.slice(0, 64),
        afzender: 'rex',
        tekst: '',
        tijdstip: typeof m.tijdstip === 'string' ? m.tijdstip.slice(0, 32) : '',
        soort: 'stap_grens',
        stap,
      };
    }
    if (typeof m.tekst !== 'string') return null;
    return {
      id: m.id.slice(0, 64),
      afzender: m.afzender === 'gebruiker' ? 'gebruiker' : 'rex',
      tekst: m.tekst.slice(0, 2000),
      tijdstip: typeof m.tijdstip === 'string' ? m.tijdstip.slice(0, 32) : '',
    };
  };
  const gezienId = new Set<string>();
  const gezienTekst = new Set<string>();
  const uit: any[] = [];
  const voegToe = (m: any, tekstDedupe: boolean) => {
    const bericht = schoonBericht(m);
    if (!bericht || gezienId.has(bericht.id)) return;
    const isGrens = bericht.soort === 'stap_grens';
    const sleutel = isGrens ? null : canonSleutel(bericht);
    if (tekstDedupe && sleutel && gezienTekst.has(sleutel)) return;
    gezienId.add(bericht.id);
    if (sleutel) gezienTekst.add(sleutel);
    uit.push(bericht);
  };
  if (!vervangen) {
    for (const m of oud) voegToe(m, true);
  }
  if (Array.isArray(nieuw)) {
    for (const m of nieuw.slice(-200)) voegToe(m, !vervangen);
  }
  return beperkWizardChatBerichten(uit, 50);
}

// Aanwezigheidslijst + gezamenlijke startstatus samenvoegen.
// Gate-regel: zodra alle geregistreerde deelnemers gestart zijn → _session.startedAt.
// Pen-regel (steal-on-click): precies één deelnemer "stuurt" (_session.penHolder).
// De eerste genamde schrijver krijgt de pen; een expliciete penTakeover (klik
// in de wizard) neemt hem over. Een 'view'-deelnemer voert nooit de pen.
function mergePresence(oudPlan: any, participantNaam: string | null, startRequested: boolean, beginNu: boolean, stap: string | null, draft?: Record<string, any> | null, penOpts?: { penTakeover?: boolean; penVanParticipant?: boolean }, typt?: boolean | null, stapClientAt?: number | null) {
  const oud = oudPlan || {};
  const now = new Date().toISOString();
  const cutoff = Date.now() - 30 * 60000;

  let participants: any[] = (Array.isArray(oud._participants) ? oud._participants : []).map((p: any) => ({ ...p }));
  // Alleen anonieme deelnemers (zonder naam) opruimen na 30 min inactiviteit.
  // Genamde deelnemers in de lobby blijven staan, ook als ze nog niet gestart zijn.
  participants = participants.filter((p: any) => p.name || p.startedAt || (p.lastSeenAt && new Date(p.lastSeenAt).getTime() > cutoff));

  if (participantNaam) {
    const naamSleutel = participantNaam.trim().toLowerCase();
    // Namen zijn mensenwerk: vergelijk trim- en hoofdletterongevoelig en
    // verwijder eventuele dubbele varianten ("Roel", "roel ") voor dezelfde
    // deelnemer.
    let idx = participants.findIndex((p: any) => String(p?.name || '').trim().toLowerCase() === naamSleutel);
    // Draft-concept (live meekijken): alleen bijwerken als expliciet meegestuurd;
    // een lege gesanitizeerde draft wist een eerder concept.
    const schoonDraft = draft !== undefined ? sanitizeDraft(draft) : null;
    if (idx >= 0) {
      const canoniekeNaam = String(participants[idx].name || participantNaam).trim() || participantNaam;
      participants = participants.filter((p: any, i: number) =>
        i === idx || String(p?.name || '').trim().toLowerCase() !== naamSleutel
      );
      idx = participants.findIndex((p: any) => String(p?.name || '').trim().toLowerCase() === naamSleutel);
      if (idx < 0) {
        participants.push({ name: canoniekeNaam, startedAt: null, lastSeenAt: now });
        idx = participants.length - 1;
      }
      participants[idx].name = canoniekeNaam;
      participants[idx].lastSeenAt = now;
      if (stap) {
        // Client-tijdstempel per stapwissel: een trage/vertraagde presence-
        // request van een oude stap mag een nieuwere stap nooit terugzetten.
        const binnenClientAt = typeof stapClientAt === 'number' && Number.isFinite(stapClientAt) ? stapClientAt : 0;
        const huidigClientAt = typeof participants[idx].stapClientAt === 'number' && Number.isFinite(participants[idx].stapClientAt)
          ? participants[idx].stapClientAt
          : 0;
        if (binnenClientAt >= huidigClientAt) {
          if (participants[idx].stap !== stap) participants[idx].stapAt = now;
          participants[idx].stap = stap;
          if (binnenClientAt > 0) participants[idx].stapClientAt = binnenClientAt;
        }
      }
      if (typeof typt === 'boolean') participants[idx].typt = typt;
      if (startRequested && !participants[idx].startedAt) participants[idx].startedAt = now;
      if (schoonDraft !== null) {
        if (Object.keys(schoonDraft).length > 0) participants[idx].draft = schoonDraft;
        else delete participants[idx].draft;
      }
    } else {
      const nieuwDeelnemer: any = { name: participantNaam, startedAt: startRequested ? now : null, lastSeenAt: now, ...(stap ? { stap, stapAt: now, ...(typeof stapClientAt === 'number' && Number.isFinite(stapClientAt) ? { stapClientAt } : {}) } : {}), ...(typeof typt === 'boolean' ? { typt } : {}) };
      if (schoonDraft !== null && Object.keys(schoonDraft).length > 0) nieuwDeelnemer.draft = schoonDraft;
      participants.push(nieuwDeelnemer);
    }
  }
  participants = participants.slice(0, 10);

  const startedCount = participants.filter((p: any) => p.startedAt).length;
  const totaalCount = participants.length;
  let sessionStartedAt: string | null = oud._session?.startedAt || null;
  if (!sessionStartedAt && totaalCount > 0 && startedCount === totaalCount) sessionStartedAt = now;

  // Penhouder: bestaande pen behouden, tenzij deze deelnemer hem expliciet
  // overneemt (steal-on-click) of er nog geen penhouder is (eerste schrijver).
  let penHolder: string | null = typeof oud._session?.penHolder === 'string' && oud._session.penHolder ? oud._session.penHolder : null;
  let penAt: string | null = typeof oud._session?.penAt === 'string' ? oud._session.penAt : null;
  if (participantNaam && penOpts?.penVanParticipant !== false) {
    if (penOpts?.penTakeover === true || !penHolder) {
      penHolder = participantNaam;
      penAt = now;
    }
  }

  return { participants, session: { startedAt: sessionStartedAt, penHolder, penAt } };
}

// Pen-handhaving voor inhouds-POSTs (niet voor presence/chat/generatie):
// alleen de huidige penhouder mag planinhoud schrijven. Een andere schrijver
// wordt geweigerd met PEN_BIJ_ANDER, tenzij hij de pen expliciet overneemt
// (penTakeover — zijn klik in de wizard). Zonder penhouder of zonder
// deelnemersnaam (oudere clients) geen weigering.
function penWeigering(oudPlan: any, participantNaam: string | null, penTakeover: boolean): string | null {
  const huidigePen = typeof oudPlan?._session?.penHolder === 'string' && oudPlan._session.penHolder ? oudPlan._session.penHolder : null;
  if (!huidigePen || !participantNaam) return null;
  if (huidigePen === participantNaam || penTakeover) return null;
  return huidigePen;
}

// GET /api/reisplannen/share/[token] — lees gedeelde reisplan (geen login vereist, gratis)
// POST /api/reisplannen/share/[token] — werk gedeeld reisplan bij (gratis, geen betalingscheck)
export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;

  // Valideer token formaat (8 cijfers)
  if (!/^\d{8}$/.test(token)) {
    return NextResponse.json({ success: false, fout: 'Ongeldig token formaat.' }, { status: 400 });
  }

  const ip = getClientIp(request);
  const ipRate = await checkRateLimit('share-get-ip', ip, 60, 60_000);
  const tokenHash = hashToken(token);
  const tokenRate = await checkRateLimit('share-get-token', tokenHash, 30, 60_000);
  if (!ipRate.allowed || !tokenRate.allowed) {
    return NextResponse.json({ success: false, fout: 'Te veel verzoeken. Probeer het later opnieuw.' }, { status: 429 });
  }

  try {
      const admin = createD1CompatClient();

      const data = await zoekRij(admin, tokenHash, 'id, bestemming, plan_data');
      if (data) {
        if (isVerlopen(data)) {
          return NextResponse.json({ success: false, fout: 'Deel-link verlopen.' }, { status: 410 });
        }
        const shareRole = await haalShareRol(admin, data.id);
        const userName = getShareNaamFromToken(token) || 'reiziger';
        let liveKitToken = null;
        if (bellenAanStatus()) {
          try {
            liveKitToken = await genereerLiveKitToken(token, userName);
          } catch {
            // LiveKit niet geconfigureerd: bel-token niet beschikbaar, maar
            // de gedeelde reis zelf is wel gewoon ophaalbaar en deelbaar.
            liveKitToken = null;
          }
        }
        return NextResponse.json({
          success: true,
          bestemming: data.bestemming,
          plan_data: verwijderServerPlanVelden(data.plan_data || {}),
          share_paid: true,
          share_role: shareRole,
          bellenAan: bellenAanStatus(),
          liveKitToken,
        });
      }
    } catch (e) {
      console.error('Share GET database error:', e);
    }

  // Development fallback: in-memory store
  const devData = devShareStore.get(tokenHash);
  if (devData) {
    if (devData.expiresAt && new Date(devData.expiresAt) < new Date()) {
      return NextResponse.json({ success: false, fout: 'Deel-link verlopen.' }, { status: 410 });
    }
    return NextResponse.json({
      success: true,
      bestemming: devData.bestemming,
      plan_data: verwijderServerPlanVelden(devData.plan_data || {}),
      share_paid: true,
      share_role: 'edit',
      bellenAan: bellenAanStatus(),
      liveKitToken: bellenAanStatus() ? await genereerLiveKitToken(token, getShareNaamFromToken(token) || 'reiziger') : null,
      dev: true,
    });
  }

  return NextResponse.json({ success: false, fout: 'Reis niet gevonden.' }, { status: 404 });
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;

  if (!/^\d{8}$/.test(token)) {
    return NextResponse.json({ success: false, fout: 'Ongeldig token formaat.' }, { status: 400 });
  }

  const ip = getClientIp(request);
  const ipRate = await checkRateLimit('share-post-ip', ip, 120, 60_000);
  const tokenHash = hashToken(token);
  const tokenRate = await checkRateLimit('share-post-token', tokenHash, 120, 60_000);
  if (!ipRate.allowed || !tokenRate.allowed) {
    return NextResponse.json({ success: false, fout: 'Te veel verzoeken. Probeer het later opnieuw.' }, { status: 429 });
  }

  try {
      const admin = createD1CompatClient();

      const bestaand = await zoekRij(admin, tokenHash, 'id, plan_data, updated_at');
      if (bestaand) {
        if (isVerlopen(bestaand)) {
          return NextResponse.json({ success: false, fout: 'Deel-link verlopen.' }, { status: 410 });
        }

        const body = await leesJsonObject<Record<string, any>>(request, 1_000_000);
        if (!body) {
          return NextResponse.json({ success: false, fout: 'Ongeldige of te grote aanvraag.' }, { status: 400 });
        }
        const {
          plan_data, editedBy, participant, startRequested, beginNu, presenceOnly, stap, stapClientAt, clientId,
          chatBericht, chatId, stepConfirmation, generationAction, generationId, draft, gewijzigdeVelden, penTakeover, wizardBerichten, typt,
          wizardChatModus, wizardChatVersie,
        } = body;
        const participantNaam = participant ? sanitizeEditedBy(participant) : null;
        const bronId = typeof clientId === 'string' && clientId.trim() ? clientId.trim().slice(0, 64) : null;
        const generatieActie = typeof generationAction === 'string' ? generationAction : null;
        const veiligeGenerationId = typeof generationId === 'string' && generationId.trim() ? generationId.trim().slice(0, 64) : null;
        const veiligeStepConfirmation = typeof stepConfirmation === 'string' && STEP_CONFIRMATION_FIELDS[stepConfirmation]
          ? stepConfirmation
          : null;
        // Alleen bekende keuzevelden doorlaten; afwezig = volledig clientplan.
        const veiligeGewijzigdeVelden = Array.isArray(gewijzigdeVelden)
          ? gewijzigdeVelden.filter((v: any) => typeof v === 'string' && KEUZE_VELDEN_SERVER.includes(v)).slice(0, 64)
          : null;
        const veiligePenTakeover = penTakeover === true;
        const veiligeTypt = typeof typt === 'boolean' ? typt : null;
        const veiligeStapClientAt = typeof stapClientAt === 'number' && Number.isFinite(stapClientAt) ? stapClientAt : null;
        const wizardChatVervangen = wizardChatModus === 'vervang';
        const wizardChatBasisVersie = typeof wizardChatVersie === 'number' && Number.isFinite(wizardChatVersie)
          ? Math.max(0, Math.floor(wizardChatVersie))
          : null;

        const shareRole = await haalShareRol(admin, bestaand.id);
        if (shareRole === 'view') {
          if (Array.isArray(wizardBerichten) || generatieActie) {
            return NextResponse.json(
              { success: false, fout: 'Deze reis is alleen te bekijken. Bewerken is niet mogelijk.' },
              { status: 403 }
            );
          }
          const isChatOnly = typeof chatBericht === 'string' && chatBericht.trim().length > 0;
          if (!isChatOnly && presenceOnly !== true) {
            return NextResponse.json(
              { success: false, fout: 'Deze reis is alleen te bekijken. Bewerken is niet mogelijk.' },
              { status: 403 }
            );
          }
        }

        // Chatbericht van een reisgenoot: server-side aan de geschiedenis
        // toevoegen (nooit op basis van clientdata) en lichtgewicht
        // broadcasten. Mag ook in 'view'-modus (meekijken + reageren).
        if (typeof chatBericht === 'string' && chatBericht.trim()) {
          const tekst = chatBericht.trim().slice(0, 500);
          const berichtId = veiligeChatId(chatId);
          let berichtRef: any = null;
          let duplicaat = false;
          let chatPlan: Record<string, any>;
          try {
            chatPlan = await werkPlanBijMetVersieCheck(admin, bestaand.id, (huidigPlan) => {
              duplicaat = false;
              berichtRef = null;
              const oudChat = Array.isArray(huidigPlan._chat) ? huidigPlan._chat : [];
              const bestaandBericht = oudChat.find((m: any) => m?.id === berichtId);
              if (bestaandBericht) {
                duplicaat = true;
                berichtRef = bestaandBericht;
                return huidigPlan;
              }
              const bericht = { id: berichtId, by: sanitizeEditedBy(editedBy), tekst, at: new Date().toISOString() };
              berichtRef = bericht;
              return { ...huidigPlan, _chat: [...oudChat, bericht].slice(-50) };
            });
          } catch (chatFout: any) {
            return NextResponse.json(
              { success: false, fout: chatFout?.message || 'Bericht opslaan mislukt.', foutCode: 'VERSIE_CONFLICT' },
              { status: chatFout?.message === 'VERSIE_CONFLICT' ? 409 : 500 },
            );
          }
          const chatLijst = Array.isArray(chatPlan._chat) ? chatPlan._chat : [];
          if (duplicaat) {
            return NextResponse.json({ success: true, chat: chatLijst, bericht: berichtRef, duplicate: true });
          }
          await broadcastSharedUpdate(token, { bericht: berichtRef, bronId }, 'chat_bericht');
          return NextResponse.json({ success: true, chat: chatLijst, bericht: berichtRef });
        }

        // Wizard-chat (ReX-berichten): server-side samenvoegen of (bij
        // terugspoelen) vervangen, met monotone versie tegen late oude POSTs.
        if (Array.isArray(wizardBerichten)) {
          let wizardPlan: Record<string, any>;
          let wizardConflictPlan: Record<string, any> | null = null;
          try {
            wizardPlan = await werkPlanBijMetVersieCheck(admin, bestaand.id, (huidigPlan) => {
              const huidigeVersie = wizardChatVersieVan(huidigPlan);
              if (wizardChatBasisVersie !== null && wizardChatBasisVersie !== huidigeVersie) {
                wizardConflictPlan = huidigPlan;
                throw new Error('WIZARD_CHAT_VERSIE_CONFLICT');
              }
              return {
                ...huidigPlan,
                _wizardChat: mergeWizardBerichten(huidigPlan, wizardBerichten, wizardChatVervangen),
                _wizardChatVersie: huidigeVersie + 1,
              };
            });
          } catch (wizardFout: any) {
            if (wizardFout?.message === 'WIZARD_CHAT_VERSIE_CONFLICT') {
              return NextResponse.json({
                success: false,
                foutCode: 'VERSIE_CONFLICT',
                fout: 'De wizard-chat is net door iemand anders bijgewerkt. Probeer het opnieuw.',
                plan_data: verwijderServerPlanVelden(wizardConflictPlan || {}),
              }, { status: 409 });
            }
            return NextResponse.json(
              { success: false, fout: wizardFout?.message || 'Wizard-chat opslaan mislukt.', foutCode: 'VERSIE_CONFLICT' },
              { status: wizardFout?.message === 'VERSIE_CONFLICT' ? 409 : 500 },
            );
          }
          await broadcastSharedUpdate(token, {
            by: sanitizeEditedBy(editedBy),
            at: new Date().toISOString(),
            changes: [],
            presenceOnly: false,
            bronId,
            plan_data: verwijderServerPlanVelden(wizardPlan),
          });
          return NextResponse.json({ success: true, plan_data: verwijderServerPlanVelden(wizardPlan) });
        }

        // Generatiequorum + server-lock: meerdere tabs mogen bevestigen, maar
        // precies één tab krijgt de claim om de AI aan te roepen.
        if (generatieActie) {
          if (!['confirm', 'claim', 'heartbeat', 'complete', 'release', 'fail'].includes(generatieActie)) {
            return NextResponse.json({ success: false, foutCode: 'ONBEKENDE_ACTIE', fout: 'Onbekende generatieactie.' }, { status: 400 });
          }
          if (!participantNaam) {
            return NextResponse.json({ success: false, foutCode: 'NAAM_NODIG', fout: 'Vul eerst je naam in om de generatie te bevestigen.' }, { status: 400 });
          }

          // Zelfde optimistic-lock + retry als gewone writes: een gelijktijdige
          // presence-/chat-update mag een bevestiging of claim niet met een
          // 409 laten mislukken. De businessregels (quorum, lock) worden per
          // poging op de verse stand opnieuw geëvalueerd.
          let genResultaat: any = null;
          let opgeslagenGen: Record<string, any>;
          try {
            opgeslagenGen = await werkPlanBijMetVersieCheck(admin, bestaand.id, (huidigPlan) => {
              const genStap = typeof stap === 'string' && stap
                ? stap
                : (generatieActie === 'complete' ? 'overzicht_afronding' : 'genereren_klaar');
              // Bij 'complete' in dezelfde atomaire update de gegenereerde
              // planning opslaan, zodat de viewer direct de dagen ziet en niet
              // op een verouderde planstand terugvalt. De generation-claim
              // blijft tot verwerkGenerationActie hieronder behouden.
              let basisPlan = huidigPlan;
              if (generatieActie === 'complete' && plan_data && typeof plan_data === 'object') {
                const gebouwd = bouwOpgeslagenPlan(huidigPlan, plan_data, participantNaam, {
                  participant: participantNaam,
                  stap: genStap,
                });
                basisPlan = {
                  ...gebouwd,
                  _generation: huidigPlan._generation,
                };
              }
              genResultaat = verwerkGenerationActie(basisPlan, generatieActie, participantNaam, veiligeGenerationId);
              if (!genResultaat.ok) {
                // Businessregel (wachten op quorum, al bezig, ...): niet retryen.
                throw new Error('GENACTIE_NIET_OK');
              }
              const presGen = mergePresence(genResultaat.plan, participantNaam, false, false, genStap);
              return {
                ...genResultaat.plan,
                _participants: presGen.participants,
                _session: presGen.session,
              };
            });
          } catch (genActieFout: any) {
            if (genActieFout?.message === 'GENACTIE_NIET_OK' && genResultaat) {
              return NextResponse.json({
                success: false,
                foutCode: genResultaat.foutCode,
                fout: genResultaat.fout,
                generation: genResultaat.generation,
                requiredBy: genResultaat.requiredBy,
                confirmedBy: genResultaat.confirmedBy,
                missingBy: genResultaat.missingBy,
                quorumComplete: genResultaat.quorumComplete,
                alKlaar: genResultaat.alKlaar === true,
              }, { status: genResultaat.status });
            }
            if (genActieFout?.message === 'VERSIE_CONFLICT') {
              const actuele = await zoekRij(admin, tokenHash, 'id, plan_data, updated_at');
              const actueleGen = normaliseerGenerationState(actuele?.plan_data || {}, actuele?.plan_data || {});
              const actueelQuorum = generationQuorum(actuele?.plan_data || {}, actueleGen, participantNaam);
              return NextResponse.json({
                success: false,
                foutCode: 'VERSIE_CONFLICT',
                fout: 'De reis is net door iemand anders bijgewerkt. Probeer het opnieuw.',
                generation: actueleGen,
                requiredBy: actueelQuorum.requiredBy,
                confirmedBy: actueelQuorum.confirmedBy,
                missingBy: actueelQuorum.missingBy,
                quorumComplete: actueelQuorum.complete,
              }, { status: 409 });
            }
            return NextResponse.json({ success: false, fout: genActieFout?.message || 'Generatieactie mislukt.' }, { status: 500 });
          }

          const nuGen = new Date().toISOString();
          const genLabel = generatieActie === 'confirm'
            ? 'Generatie bevestigd'
            : generatieActie === 'claim'
              ? 'Generatie gestart'
              : generatieActie === 'complete'
                ? 'Route gegenereerd'
                : generatieActie === 'release'
                  ? 'Generatie vrijgegeven'
                  : 'Generatie actief';
          const genChanges = [`${genLabel} door ${participantNaam}`];
          const genPastInBroadcast = JSON.stringify(opgeslagenGen).length <= 180000;
          await broadcastSharedUpdate(token, {
            by: participantNaam,
            at: nuGen,
            changes: genChanges,
            presenceOnly: false,
            bronId,
            generationAction: generatieActie,
            ...(genPastInBroadcast ? { plan_data: verwijderServerPlanVelden(opgeslagenGen) } : {}),
          });
          return NextResponse.json({
            success: true,
            plan_data: verwijderServerPlanVelden(opgeslagenGen),
            generation: opgeslagenGen._generation || genResultaat?.generation,
            requiredBy: genResultaat?.requiredBy,
            confirmedBy: genResultaat?.confirmedBy,
            missingBy: genResultaat?.missingBy,
            quorumComplete: genResultaat?.quorumComplete,
            alKlaar: genResultaat?.alKlaar === true,
          });
        }

        let penHolderGeweigerd: string | null = null;
        if (presenceOnly !== true && (!plan_data || typeof plan_data !== 'object')) {
          return NextResponse.json({ success: false, fout: 'plan_data is verplicht.' }, { status: 400 });
        }
        // Schrijven met versiecheck + retry: gelijktijdige saves/presence/
        // chat van meerdere tabs overschrijven elkaars _participants/
        // _session/_chat niet meer (voorkomt knipperende lobby/gate).
        let mergedPlan: Record<string, any>;
        try {
          mergedPlan = await werkPlanBijMetVersieCheck(admin, bestaand.id, (huidigPlan) => {
            penHolderGeweigerd = null;
            if (presenceOnly === true) {
              // Alleen aanwezigheid/startstatus bijwerken; planinhoud onaangeroerd laten
              const presDraft = shareRole === 'view' ? undefined : (draft && typeof draft === 'object' ? draft : undefined);
              const pres = mergePresence(huidigPlan, participantNaam, !!startRequested, !!beginNu, stap || null, presDraft, { penTakeover: veiligePenTakeover, penVanParticipant: shareRole !== 'view' }, veiligeTypt, veiligeStapClientAt);
              return { ...huidigPlan, _participants: pres.participants, _session: pres.session };
            }
            // Pen-handhaving: alleen de penhouder schrijft inhoud (steal-on-click:
            // een expliciete penTakeover neemt de pen over en mag schrijven).
            const penBlokkade = penWeigering(huidigPlan, participantNaam, veiligePenTakeover);
            if (penBlokkade) {
              penHolderGeweigerd = penBlokkade;
              throw new Error('PEN_BIJ_ANDER');
            }
            const editorNaam = sanitizeEditedBy(editedBy);
            // Server-side diff voor activiteitendossier (behoud token + vervaldatum uit de bestaande rij)
            return bouwOpgeslagenPlan(huidigPlan, plan_data, editorNaam, {
              participant: participantNaam, startRequested: !!startRequested, beginNu: !!beginNu, stap: stap || null,
              stapClientAt: veiligeStapClientAt,
              stepConfirmation: veiligeStepConfirmation,
              typt: veiligeTypt,
              draft: (draft && typeof draft === 'object' ? draft : undefined),
              gewijzigdeVelden: veiligeGewijzigdeVelden,
              penTakeover: veiligePenTakeover,
            });
          });
        } catch (schrijfFout: any) {
          if (schrijfFout?.message === 'PEN_BIJ_ANDER') {
            return NextResponse.json(
              { success: false, fout: 'Iemand anders stuurt nu. Klik in de wizard om over te nemen.', foutCode: 'PEN_BIJ_ANDER', penHolder: penHolderGeweigerd },
              { status: 403 },
            );
          }
          if (presenceOnly === true && schrijfFout?.message === 'VERSIE_CONFLICT') {
            return NextResponse.json({ success: true, presenceSkipped: true });
          }
          return NextResponse.json(
            { success: false, fout: schrijfFout?.message || 'Opslaan mislukt.', foutCode: 'VERSIE_CONFLICT' },
            { status: schrijfFout?.message === 'VERSIE_CONFLICT' ? 409 : 500 },
          );
        }

        const now = new Date().toISOString();

        // Direct iedereen met de code op de hoogte stellen (live update).
        // `after` garandeert dat de broadcast ook in serverless omgevingen
        // wordt verstuurd nadat de response al weg is.
        // Bij een compact plan sturen we de volledige stand mee: reisgenoten
        // mergen dan direct lokaal, zonder extra GET-roundtrip (vloeiender).
        const wijzigingen = Array.isArray((mergedPlan as any)._lastChange?.changes)
          ? (mergedPlan as any)._lastChange.changes
          : [];
        const planPastInBroadcast = JSON.stringify(mergedPlan).length <= 180000;
        await broadcastSharedUpdate(token, {
          by: sanitizeEditedBy(editedBy),
          at: now,
          changes: wijzigingen,
          presenceOnly: presenceOnly === true,
          bronId,
          stepConfirmation: veiligeStepConfirmation,
          ...(planPastInBroadcast ? { plan_data: verwijderServerPlanVelden(mergedPlan) } : {}),
        });

        return NextResponse.json({ success: true, plan_data: verwijderServerPlanVelden(mergedPlan) });
      }
    } catch (e) {
      console.error('Share POST database error:', e);
    }

  // Development fallback: in-memory store
  const devData = devShareStore.get(tokenHash);
  if (!devData) {
    return NextResponse.json({ success: false, fout: 'Reis niet gevonden.' }, { status: 404 });
  }
  if (devData.expiresAt && new Date(devData.expiresAt) < new Date()) {
    return NextResponse.json({ success: false, fout: 'Deel-link verlopen.' }, { status: 410 });
  }

  const body = await request.json();
  const {
    plan_data, editedBy, participant, startRequested, beginNu, presenceOnly, stap, stapClientAt, clientId,
    chatBericht, chatId, stepConfirmation, generationAction, generationId, draft, gewijzigdeVelden, penTakeover, wizardBerichten, typt,
    wizardChatModus, wizardChatVersie,
  } = body || {};
  const participantNaam = participant ? sanitizeEditedBy(participant) : null;
  const bronId = typeof clientId === 'string' && clientId.trim() ? clientId.trim().slice(0, 64) : null;
  const generatieActie = typeof generationAction === 'string' ? generationAction : null;
  const veiligeGenerationId = typeof generationId === 'string' && generationId.trim() ? generationId.trim().slice(0, 64) : null;
  const veiligeStepConfirmation = typeof stepConfirmation === 'string' && STEP_CONFIRMATION_FIELDS[stepConfirmation]
    ? stepConfirmation
    : null;
  const veiligeGewijzigdeVeldenDev = Array.isArray(gewijzigdeVelden)
    ? gewijzigdeVelden.filter((v: any) => typeof v === 'string' && KEUZE_VELDEN_SERVER.includes(v)).slice(0, 64)
    : null;
  const veiligePenTakeoverDev = penTakeover === true;
  const veiligeTyptDev = typeof typt === 'boolean' ? typt : null;
  const veiligeStapClientAtDev = typeof stapClientAt === 'number' && Number.isFinite(stapClientAt) ? stapClientAt : null;
  const wizardChatVervangenDev = wizardChatModus === 'vervang';
  const wizardChatBasisVersieDev = typeof wizardChatVersie === 'number' && Number.isFinite(wizardChatVersie)
    ? Math.max(0, Math.floor(wizardChatVersie))
    : null;

  // Chatbericht (dev-fallback): zelfde server-side append als de echte route.
  if (typeof chatBericht === 'string' && chatBericht.trim()) {
    const tekst = chatBericht.trim().slice(0, 500);
    const oudChatDev = Array.isArray((devData.plan_data || {})._chat) ? (devData.plan_data as any)._chat : [];
    const berichtIdDev = veiligeChatId(chatId);
    const bestaandBerichtDev = oudChatDev.find((m: any) => m?.id === berichtIdDev);
    if (bestaandBerichtDev) {
      return NextResponse.json({ success: true, chat: oudChatDev, bericht: bestaandBerichtDev, duplicate: true });
    }
    const berichtDev = { id: berichtIdDev, by: sanitizeEditedBy(editedBy), tekst, at: new Date().toISOString() };
    const nieuweChatDev = [...oudChatDev, berichtDev].slice(-50);
    const chatPlanDev = { ...(devData.plan_data || {}), _chat: nieuweChatDev };
    devShareStore.set(tokenHash, { ...devData, plan_data: chatPlanDev });
    await broadcastSharedUpdate(token, { bericht: berichtDev, bronId }, 'chat_bericht');
    return NextResponse.json({ success: true, chat: nieuweChatDev, bericht: berichtDev });
  }

  // Wizard-chat (dev-fallback): zelfde merge/vervang + versiecheck als de echte route.
  if (Array.isArray(wizardBerichten)) {
    const oudWizardPlanDev = devData.plan_data || {};
    const huidigeWizardVersieDev = wizardChatVersieVan(oudWizardPlanDev);
    if (wizardChatBasisVersieDev !== null && wizardChatBasisVersieDev !== huidigeWizardVersieDev) {
      return NextResponse.json({
        success: false,
        foutCode: 'VERSIE_CONFLICT',
        fout: 'De wizard-chat is net door iemand anders bijgewerkt. Probeer het opnieuw.',
        plan_data: verwijderServerPlanVelden(oudWizardPlanDev),
      }, { status: 409 });
    }
    const wizardPlanDev = {
      ...oudWizardPlanDev,
      _wizardChat: mergeWizardBerichten(oudWizardPlanDev, wizardBerichten, wizardChatVervangenDev),
      _wizardChatVersie: huidigeWizardVersieDev + 1,
    };
    devShareStore.set(tokenHash, { ...devData, plan_data: wizardPlanDev });
    await broadcastSharedUpdate(token, {
      by: sanitizeEditedBy(editedBy),
      at: new Date().toISOString(),
      changes: [],
      presenceOnly: false,
      bronId,
      plan_data: verwijderServerPlanVelden(wizardPlanDev),
    });
    return NextResponse.json({ success: true, plan_data: verwijderServerPlanVelden(wizardPlanDev) });
  }

  if (generatieActie) {
    if (!['confirm', 'claim', 'heartbeat', 'complete', 'release', 'fail'].includes(generatieActie)) {
      return NextResponse.json({ success: false, foutCode: 'ONBEKENDE_ACTIE', fout: 'Onbekende generatieactie.' }, { status: 400 });
    }
    if (!participantNaam) {
      return NextResponse.json({ success: false, foutCode: 'NAAM_NODIG', fout: 'Vul eerst je naam in om de generatie te bevestigen.' }, { status: 400 });
    }
    const resultaatDev = verwerkGenerationActie(devData.plan_data || {}, generatieActie, participantNaam, veiligeGenerationId);
    if (!resultaatDev.ok) {
      return NextResponse.json({
        success: false,
        foutCode: (resultaatDev as any).foutCode,
        fout: (resultaatDev as any).fout,
        generation: resultaatDev.generation,
        requiredBy: resultaatDev.requiredBy,
        confirmedBy: resultaatDev.confirmedBy,
        missingBy: resultaatDev.missingBy,
        quorumComplete: resultaatDev.quorumComplete,
        alKlaar: (resultaatDev as any).alKlaar === true,
      }, { status: resultaatDev.status });
    }
    const presDev = mergePresence(resultaatDev.plan, participantNaam, false, false, typeof stap === 'string' ? stap : 'genereren_klaar');
    const genPlanDev: Record<string, any> = {
      ...resultaatDev.plan,
      _participants: presDev.participants,
      _session: presDev.session,
    };
    devShareStore.set(tokenHash, { ...devData, plan_data: genPlanDev });
    const genLabelDev = generatieActie === 'confirm'
      ? 'Generatie bevestigd'
      : generatieActie === 'claim'
        ? 'Generatie gestart'
        : generatieActie === 'complete'
          ? 'Route gegenereerd'
          : generatieActie === 'release'
            ? 'Generatie vrijgegeven'
            : 'Generatie actief';
    await broadcastSharedUpdate(token, {
      by: participantNaam,
      at: new Date().toISOString(),
      changes: [`${genLabelDev} door ${participantNaam}`],
      presenceOnly: false,
      bronId,
      generationAction: generatieActie,
      plan_data: verwijderServerPlanVelden(genPlanDev),
    });
    return NextResponse.json({
      success: true,
      plan_data: verwijderServerPlanVelden(genPlanDev),
      generation: genPlanDev._generation || resultaatDev.generation,
      requiredBy: resultaatDev.requiredBy,
      confirmedBy: resultaatDev.confirmedBy,
      missingBy: resultaatDev.missingBy,
      quorumComplete: resultaatDev.quorumComplete,
      alKlaar: (resultaatDev as any).alKlaar === true,
    });
  }

  let opgeslagen: Record<string, any>;
  if (presenceOnly === true) {
    const pres = mergePresence(devData.plan_data || {}, participantNaam, !!startRequested, !!beginNu, stap || null, (draft && typeof draft === 'object' ? draft : undefined), { penTakeover: veiligePenTakeoverDev }, veiligeTyptDev, veiligeStapClientAtDev);
    opgeslagen = { ...(devData.plan_data || {}), _participants: pres.participants, _session: pres.session };
  } else {
    if (!plan_data || typeof plan_data !== 'object') {
      return NextResponse.json({ success: false, fout: 'plan_data is verplicht.' }, { status: 400 });
    }
    // Pen-handhaving (dev-fallback): zelfde weigering als de Supabase-route.
    const penBlokkadeDev = penWeigering(devData.plan_data || {}, participantNaam, veiligePenTakeoverDev);
    if (penBlokkadeDev) {
      return NextResponse.json(
        { success: false, fout: 'Iemand anders stuurt nu. Klik in de wizard om over te nemen.', foutCode: 'PEN_BIJ_ANDER', penHolder: penBlokkadeDev },
        { status: 403 },
      );
    }
    const editorNaamDev = sanitizeEditedBy(editedBy);
    opgeslagen = bouwOpgeslagenPlan(devData.plan_data || {}, plan_data, editorNaamDev, {
      participant: participantNaam, startRequested: !!startRequested, beginNu: !!beginNu, stap: stap || null,
      stapClientAt: veiligeStapClientAtDev,
      stepConfirmation: veiligeStepConfirmation,
      typt: veiligeTyptDev,
      draft: (draft && typeof draft === 'object' ? draft : undefined),
      gewijzigdeVelden: veiligeGewijzigdeVeldenDev,
      penTakeover: veiligePenTakeoverDev,
    });
    if (!opgeslagen._shareExpiresAt) opgeslagen._shareExpiresAt = devData.expiresAt;
  }
  devShareStore.set(tokenHash, { ...devData, plan_data: opgeslagen });

  const wijzigingenDev = Array.isArray((opgeslagen as any)._lastChange?.changes)
    ? (opgeslagen as any)._lastChange.changes
    : [];
  const planPastInBroadcastDev = JSON.stringify(opgeslagen).length <= 180000;
  await broadcastSharedUpdate(token, {
    by: sanitizeEditedBy(editedBy),
    at: new Date().toISOString(),
    changes: wijzigingenDev,
    presenceOnly: presenceOnly === true,
    bronId,
    ...(planPastInBroadcastDev ? { plan_data: verwijderServerPlanVelden(opgeslagen) } : {}),
  });

  return NextResponse.json({ success: true, plan_data: verwijderServerPlanVelden(opgeslagen) });
}
