import { NextResponse, NextRequest, after } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { createHash, randomUUID } from 'crypto';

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
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return;
  try {
    await fetch(`${url}/realtime/v1/api/broadcast`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
      },
      body: JSON.stringify({
        messages: [{ topic: `reisplan:${token}`, event, payload }],
      }),
    });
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

// Server-eigen keys in plan_data: nooit door de client meesturen/overschrijven.
const SERVER_KEYS = new Set(['_activity', '_lastChange', '_shareExpiresAt', 'shareToken', 'sharePaid', 'reisId', '_participants', '_session', '_chat']);

// Leesbare labels voor de activiteitendiff ("wat is er aangepast").
const FIELD_LABELS: Record<string, string> = {
  bestemming: 'Bestemming',
  vertrekLocatie: 'Vertrekplek',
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
  gewichtKg: 'Voertuiggewicht',
  notities: 'Notities',
  interessanteBezienswaardighedenKaart: 'Bezienswaardigheden',
  reisvoorzieningen: 'Reisvoorzieningen',
};

function sanitizeEditedBy(value: any): string {
  const s = typeof value === 'string' ? value.trim().slice(0, 40) : '';
  return s || 'Reisgenoot';
}

function veiligeChatId(value: any): string {
  const id = typeof value === 'string' ? value.trim().slice(0, 64) : '';
  return /^[A-Za-z0-9_-]+$/.test(id) ? id : randomUUID();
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
function bouwOpgeslagenPlan(oudPlan: any, nieuwPlan: any, editedBy: string, presenceOpts?: { participant?: string | null; startRequested?: boolean; beginNu?: boolean; stap?: string | null }) {
  const oud = oudPlan || {};
  const stored: Record<string, any> = { ...schoonPlan(nieuwPlan), sharePaid: true };

  if (oud.shareToken) stored.shareToken = oud.shareToken;
  if (oud._shareExpiresAt) stored._shareExpiresAt = oud._shareExpiresAt;
  else if (nieuwPlan && typeof nieuwPlan === 'object' && nieuwPlan._shareExpiresAt) stored._shareExpiresAt = nieuwPlan._shareExpiresAt;

  const changes = diffPlanData(oud, nieuwPlan);
  if (changes.length > 0) {
    const lastChange = { by: editedBy, at: new Date().toISOString(), changes };
    stored._lastChange = lastChange;
    const oudActivity = Array.isArray(oud._activity) ? oud._activity : [];
    stored._activity = [lastChange, ...oudActivity].slice(0, 25);
  } else {
    if (oud._lastChange) stored._lastChange = oud._lastChange;
    if (Array.isArray(oud._activity)) stored._activity = oud._activity;
  }

  // Chatgeschiedenis server-side behouden (nooit op basis van clientdata)
  if (Array.isArray(oud._chat)) stored._chat = oud._chat;

  // Aanwezigheid/startstatus server-side mergen (nooit op basis van clientlijsten)
  const pres = mergePresence(oud, presenceOpts?.participant ?? null, !!presenceOpts?.startRequested, !!presenceOpts?.beginNu, presenceOpts?.stap ?? null);
  stored._participants = pres.participants;
  stored._session = pres.session;

  return stored;
}

// Aanwezigheidslijst + gezamenlijke startstatus samenvoegen.
// Gate-regel: zodra alle geregistreerde deelnemers gestart zijn → _session.startedAt.
function mergePresence(oudPlan: any, participantNaam: string | null, startRequested: boolean, beginNu: boolean, stap: string | null) {
  const oud = oudPlan || {};
  const now = new Date().toISOString();
  const cutoff = Date.now() - 30 * 60000;

  let participants: any[] = (Array.isArray(oud._participants) ? oud._participants : []).map((p: any) => ({ ...p }));
  // Alleen anonieme deelnemers (zonder naam) opruimen na 30 min inactiviteit.
  // Genamde deelnemers in de lobby blijven staan, ook als ze nog niet gestart zijn.
  participants = participants.filter((p: any) => p.name || p.startedAt || (p.lastSeenAt && new Date(p.lastSeenAt).getTime() > cutoff));

  if (participantNaam) {
    const idx = participants.findIndex((p: any) => p.name === participantNaam);
    if (idx >= 0) {
      participants[idx].lastSeenAt = now;
      if (stap) participants[idx].stap = stap;
      if (startRequested && !participants[idx].startedAt) participants[idx].startedAt = now;
    } else {
      participants.push({ name: participantNaam, startedAt: startRequested ? now : null, lastSeenAt: now, ...(stap ? { stap } : {}) });
    }
  }
  participants = participants.slice(0, 10);

  const startedCount = participants.filter((p: any) => p.startedAt).length;
  const totaalCount = participants.length;
  let sessionStartedAt: string | null = oud._session?.startedAt || null;
  if (!sessionStartedAt && totaalCount > 0 && startedCount === totaalCount) sessionStartedAt = now;

  return { participants, session: { startedAt: sessionStartedAt } };
}

// GET /api/reisplannen/share/[token] — lees gedeelde reisplan (geen login vereist, gratis)
// POST /api/reisplannen/share/[token] — werk gedeeld reisplan bij (gratis, geen betalingscheck)
export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  // Valideer token formaat (8 cijfers)
  if (!/^\d{8}$/.test(token)) {
    return NextResponse.json({ success: false, fout: 'Ongeldig token formaat.' }, { status: 400 });
  }

  const tokenHash = hashToken(token);

  // Probeer Supabase eerst
  if (url && serviceKey) {
    try {
      const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

      const data = await zoekRij(admin, tokenHash, 'id, bestemming, plan_data');
      if (data) {
        if (isVerlopen(data)) {
          return NextResponse.json({ success: false, fout: 'Deel-link verlopen.' }, { status: 410 });
        }
        const shareRole = await haalShareRol(admin, data.id);
        return NextResponse.json({
          success: true,
          bestemming: data.bestemming,
          plan_data: data.plan_data || {},
          share_paid: true,
          share_role: shareRole,
        });
      }
    } catch (e) {
      console.error('Share GET Supabase error:', e);
      // Fallback naar in-memory
    }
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
      plan_data: devData.plan_data || {},
      share_paid: true,
      share_role: 'edit',
      dev: true,
    });
  }

  return NextResponse.json({ success: false, fout: 'Reis niet gevonden.' }, { status: 404 });
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!/^\d{8}$/.test(token)) {
    return NextResponse.json({ success: false, fout: 'Ongeldig token formaat.' }, { status: 400 });
  }

  const tokenHash = hashToken(token);

  // Probeer Supabase eerst
  if (url && serviceKey) {
    try {
      const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

      const bestaand = await zoekRij(admin, tokenHash, 'id, plan_data');
      if (bestaand) {
        if (isVerlopen(bestaand)) {
          return NextResponse.json({ success: false, fout: 'Deel-link verlopen.' }, { status: 410 });
        }

        const body = await request.json();
        const { plan_data, editedBy, participant, startRequested, beginNu, presenceOnly, stap, clientId, chatBericht, chatId } = body || {};
        const participantNaam = participant ? sanitizeEditedBy(participant) : null;
        const bronId = typeof clientId === 'string' && clientId.trim() ? clientId.trim().slice(0, 64) : null;

        // Chatbericht van een reisgenoot: server-side aan de geschiedenis
        // toevoegen (nooit op basis van clientdata) en lichtgewicht
        // broadcasten. Mag ook in 'view'-modus (meekijken + reageren).
        if (typeof chatBericht === 'string' && chatBericht.trim()) {
          const tekst = chatBericht.trim().slice(0, 500);
          const oudChat = Array.isArray((bestaand.plan_data || {})._chat) ? (bestaand.plan_data as any)._chat : [];
          const berichtId = veiligeChatId(chatId);
          const bestaandBericht = oudChat.find((m: any) => m?.id === berichtId);
          if (bestaandBericht) {
            return NextResponse.json({ success: true, chat: oudChat, bericht: bestaandBericht, duplicate: true });
          }
          const bericht = { id: berichtId, by: sanitizeEditedBy(editedBy), tekst, at: new Date().toISOString() };
          const nieuweChat = [...oudChat, bericht].slice(-50);
          const chatPlan = { ...(bestaand.plan_data || {}), _chat: nieuweChat };
          const { error: chatFout } = await admin
            .from('reisplannen')
            .update({ plan_data: chatPlan, updated_at: new Date().toISOString() })
            .eq('id', bestaand.id);
          if (chatFout) {
            return NextResponse.json({ success: false, fout: chatFout.message }, { status: 500 });
          }
          after(async () => {
            await broadcastSharedUpdate(token, { bericht, bronId }, 'chat_bericht');
          });
          return NextResponse.json({ success: true, chat: nieuweChat, bericht });
        }

        // Alleen-beheer ('view'): planinhoud opslaan is verboden; aanwezigheid
        // registreren (wie is er, welke stap) mag nog wel.
        const shareRole = await haalShareRol(admin, bestaand.id);
        if (shareRole === 'view' && presenceOnly !== true) {
          return NextResponse.json(
            { success: false, fout: 'Deze reis is alleen te bekijken. Bewerken is niet mogelijk.' },
            { status: 403 }
          );
        }

        let mergedPlan: Record<string, any>;
        if (presenceOnly === true) {
          // Alleen aanwezigheid/startstatus bijwerken; planinhoud onaangeroerd laten
          const pres = mergePresence(bestaand.plan_data || {}, participantNaam, !!startRequested, !!beginNu, stap || null);
          mergedPlan = { ...(bestaand.plan_data || {}), _participants: pres.participants, _session: pres.session };
        } else {
          if (!plan_data || typeof plan_data !== 'object') {
            return NextResponse.json({ success: false, fout: 'plan_data is verplicht.' }, { status: 400 });
          }
          // Server-side diff voor activiteitendossier (behoud token + vervaldatum uit de bestaande rij)
          mergedPlan = bouwOpgeslagenPlan(bestaand.plan_data || {}, plan_data, sanitizeEditedBy(editedBy), {
            participant: participantNaam, startRequested: !!startRequested, beginNu: !!beginNu, stap: stap || null,
          });
        }

        const now = new Date().toISOString();
        const { error } = await admin
          .from('reisplannen')
          .update({ plan_data: mergedPlan, updated_at: now })
          .eq('id', bestaand.id);

        if (error) {
          return NextResponse.json({ success: false, fout: error.message }, { status: 500 });
        }

        // Direct iedereen met de code op de hoogte stellen (live update).
        // `after` garandeert dat de broadcast ook in serverless omgevingen
        // wordt verstuurd nadat de response al weg is.
        // Bij een compact plan sturen we de volledige stand mee: reisgenoten
        // mergen dan direct lokaal, zonder extra GET-roundtrip (vloeiender).
        const wijzigingen = Array.isArray((mergedPlan as any)._lastChange?.changes)
          ? (mergedPlan as any)._lastChange.changes
          : [];
        const planPastInBroadcast = JSON.stringify(mergedPlan).length <= 100000;
        after(async () => {
          await broadcastSharedUpdate(token, {
            by: sanitizeEditedBy(editedBy),
            at: now,
            changes: wijzigingen,
            presenceOnly: presenceOnly === true,
            bronId,
            ...(planPastInBroadcast ? { plan_data: mergedPlan } : {}),
          });
        });

        return NextResponse.json({ success: true, plan_data: mergedPlan });
      }
    } catch (e) {
      console.error('Share POST Supabase error:', e);
      // Fallback naar in-memory
    }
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
  const { plan_data, editedBy, participant, startRequested, beginNu, presenceOnly, stap, clientId, chatBericht, chatId } = body || {};
  const participantNaam = participant ? sanitizeEditedBy(participant) : null;
  const bronId = typeof clientId === 'string' && clientId.trim() ? clientId.trim().slice(0, 64) : null;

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
    after(async () => {
      await broadcastSharedUpdate(token, { bericht: berichtDev, bronId }, 'chat_bericht');
    });
    return NextResponse.json({ success: true, chat: nieuweChatDev, bericht: berichtDev });
  }

  let opgeslagen: Record<string, any>;
  if (presenceOnly === true) {
    const pres = mergePresence(devData.plan_data || {}, participantNaam, !!startRequested, !!beginNu, stap || null);
    opgeslagen = { ...(devData.plan_data || {}), _participants: pres.participants, _session: pres.session };
  } else {
    if (!plan_data || typeof plan_data !== 'object') {
      return NextResponse.json({ success: false, fout: 'plan_data is verplicht.' }, { status: 400 });
    }
    opgeslagen = bouwOpgeslagenPlan(devData.plan_data || {}, plan_data, sanitizeEditedBy(editedBy), {
      participant: participantNaam, startRequested: !!startRequested, beginNu: !!beginNu, stap: stap || null,
    });
    if (!opgeslagen._shareExpiresAt) opgeslagen._shareExpiresAt = devData.expiresAt;
  }
  devShareStore.set(tokenHash, { ...devData, plan_data: opgeslagen });

  const wijzigingenDev = Array.isArray((opgeslagen as any)._lastChange?.changes)
    ? (opgeslagen as any)._lastChange.changes
    : [];
  const planPastInBroadcastDev = JSON.stringify(opgeslagen).length <= 100000;
  after(async () => {
    await broadcastSharedUpdate(token, {
      by: sanitizeEditedBy(editedBy),
      at: new Date().toISOString(),
      changes: wijzigingenDev,
      presenceOnly: presenceOnly === true,
      bronId,
      ...(planPastInBroadcastDev ? { plan_data: opgeslagen } : {}),
    });
  });

  return NextResponse.json({ success: true, plan_data: opgeslagen });
}
