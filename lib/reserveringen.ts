import { supabase } from '@/lib/supabase';
import type { BetalingSchema } from '@/lib/betalingen';

export type ReserveringStatus = 'aanvraag' | 'geaccepteerd' | 'afgewezen' | 'geboekt' | 'verlopen' | 'verwijderd';

export type Reservering = {
  id: string;
  reiziger_id: string;
  verhuurder_id: string | null;
  voertuig_id: number | null;
  reis_id: string | null;
  voertuig_titel: string | null;
  verhuurder_naam: string | null;
  bestemming: string | null;
  vertrek_locatie: string | null;
  ophaal_datum: string | null;
  retour_datum: string | null;
  reis_dagen: number | null;
  huursom: number | null;
  borg: number | null;
  boekingskosten: number | null;
  bericht: string | null;
  samenvatting: Record<string, unknown> | null;
  betaling_schema: BetalingSchema | null;
  status: ReserveringStatus;
  eerste_betaling_deadline: string | null;
  created_at: string;
  updated_at: string;
};

export type ReserveringBericht = {
  id: string;
  reservering_id: string;
  afzender: 'reiziger' | 'verhuurder' | 'systeem';
  afzender_id: string | null;
  tekst: string;
  created_at: string;
};

const TBL = 'reserveringen';
const MSG = 'reservering_berichten';
const DEADLINE_DAGEN = 3; // 72 uur

function foutmelding(error: { message?: string } | null): string | null {
  return error?.message ?? null;
}

export async function maakReservering(input: {
  reizigerId: string;
  reizigerNaam?: string | null;
  reizigerAdres?: string | null;
  verhuurderId?: string | null;
  voertuigId?: number | null;
  reisId?: string | null;
  voertuigTitel?: string | null;
  verhuurderNaam?: string | null;
  bestemming?: string | null;
  vertrekLocatie?: string | null;
  ophaalDatum?: string | null;
  retourDatum?: string | null;
  reisDagen?: number | null;
  huursom?: number | null;
  borg?: number | null;
  boekingskosten?: number | null;
  bericht?: string | null;
  extraInfo?: string[];
  samenvatting?: Record<string, unknown> | null;
  betalingSchema?: BetalingSchema | null;
}): Promise<{ data: Reservering | null; error: string | null }> {
  // Koppel de reservering aan de verhuurder van het voertuig (voor RLS/berichten).
  let verhuurderId = input.verhuurderId ?? null;
  if (!verhuurderId && input.voertuigId) {
    const { data: voertuig } = await supabase
      .from('voertuigen')
      .select('verhuurder_id')
      .eq('id', input.voertuigId)
      .maybeSingle();
    verhuurderId = (voertuig as { verhuurder_id?: string | null } | null)?.verhuurder_id ?? null;
  }

  const { data, error } = await supabase
    .from(TBL)
    .insert({
      reiziger_id: input.reizigerId,
      verhuurder_id: verhuurderId,
      voertuig_id: input.voertuigId ?? null,
      reis_id: input.reisId ?? null,
      voertuig_titel: input.voertuigTitel ?? null,
      verhuurder_naam: input.verhuurderNaam ?? null,
      bestemming: input.bestemming ?? null,
      vertrek_locatie: input.vertrekLocatie ?? null,
      ophaal_datum: input.ophaalDatum ?? null,
      retour_datum: input.retourDatum ?? null,
      reis_dagen: input.reisDagen ?? null,
      huursom: input.huursom ?? null,
      borg: input.borg ?? null,
      boekingskosten: input.boekingskosten ?? null,
      bericht: input.bericht ?? null,
      samenvatting: input.samenvatting ?? null,
      betaling_schema: input.betalingSchema ?? null,
      status: 'aanvraag',
    })
    .select()
    .single();

  if (error) return { data: null, error: error.message };

  // Stuur altijd een systeembericht met de gegevens van de reiziger
  const reizigerInfo = [];
  if (input.reizigerNaam && input.reizigerNaam.trim()) {
    reizigerInfo.push(`Naam: ${input.reizigerNaam.trim()}`);
  }
  if (input.reizigerAdres && input.reizigerAdres.trim()) {
    reizigerInfo.push(`Adres: ${input.reizigerAdres.trim()}`);
  }
  if (Array.isArray(input.extraInfo)) {
    input.extraInfo.forEach((x) => {
      if (typeof x === 'string' && x.trim()) reizigerInfo.push(x.trim());
    });
  }
  if (reizigerInfo.length > 0) {
    await supabase.from(MSG).insert({
      reservering_id: data.id,
      afzender: 'systeem',
      afzender_id: null,
      tekst: `Nieuwe reserveringsaanvraag ontvangen:\n${reizigerInfo.join('\n')}`,
    });
  }

  if (input.bericht && input.bericht.trim()) {
    await supabase.from(MSG).insert({
      reservering_id: data.id,
      afzender: 'reiziger',
      afzender_id: input.reizigerId,
      tekst: input.bericht.trim(),
    });
  }

  return { data: data as Reservering, error: null };
}

export async function haalReserveringenVoorReiziger(reizigerId: string): Promise<Reservering[]> {
  const { data, error } = await supabase
    .from(TBL)
    .select('*')
    .eq('reiziger_id', reizigerId)
    .order('created_at', { ascending: false });
  if (error || !data) return [];
  return (data as Reservering[]).filter((r) => r.status !== 'verwijderd');
}

export async function haalReserveringenVoorVerhuurder(userId: string, verhuurderNaam?: string): Promise<Reservering[]> {
  const { data, error } = await supabase.from(TBL).select('*').order('created_at', { ascending: false });
  if (error || !data) return [];
  const naam = (verhuurderNaam || '').toLowerCase();
  return (data as Reservering[]).filter(
    (r) =>
      r.status !== 'verwijderd' &&
      (r.verhuurder_id === userId || r.verhuurder_id === null || (naam && (r.verhuurder_naam || '').toLowerCase().includes(naam)))
  );
}

export async function haalBerichten(reserveringId: string): Promise<ReserveringBericht[]> {
  const { data, error } = await supabase
    .from(MSG)
    .select('*')
    .eq('reservering_id', reserveringId)
    .order('created_at', { ascending: true });
  if (error || !data) return [];
  return data as ReserveringBericht[];
}

export async function stuurBericht(
  reserveringId: string,
  afzender: 'reiziger' | 'verhuurder' | 'systeem',
  tekst: string,
  afzenderId?: string | null
): Promise<{ error: string | null }> {
  const { error } = await supabase.from(MSG).insert({
    reservering_id: reserveringId,
    afzender,
    afzender_id: afzenderId ?? null,
    tekst,
  });
  return { error: foutmelding(error) };
}

export async function accepteerReservering(reserveringId: string): Promise<{ error: string | null }> {
  const deadline = new Date(Date.now() + DEADLINE_DAGEN * 24 * 60 * 60 * 1000).toISOString();
  const { error } = await supabase
    .from(TBL)
    .update({ status: 'geaccepteerd', eerste_betaling_deadline: deadline, updated_at: new Date().toISOString() })
    .eq('id', reserveringId);
  if (error) return { error: error.message };
  await stuurBericht(
    reserveringId,
    'systeem',
    'Goedgekeurd! Je reservering is geaccepteerd. Je hebt 72 uur om de eerste betaling te voldoen; daarna staat de boeking definitief vast.'
  );
  return { error: null };
}

export async function wijsReserveringAf(reserveringId: string, reden?: string): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from(TBL)
    .update({ status: 'afgewezen', updated_at: new Date().toISOString() })
    .eq('id', reserveringId);
  if (error) return { error: error.message };
  await stuurBericht(
    reserveringId,
    'systeem',
    reden?.trim() ? `Helaas, de verhuurder heeft de aanvraag afgewezen: ${reden.trim()}` : 'Helaas, de verhuurder heeft de aanvraag afgewezen.'
  );
  return { error: null };
}

export async function markeerGeboekt(reserveringId: string): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from(TBL)
    .update({ status: 'geboekt', updated_at: new Date().toISOString() })
    .eq('id', reserveringId);
  if (error) return { error: error.message };
  await stuurBericht(reserveringId, 'systeem', 'Eerste betaling ontvangen — je boeking staat nu definitief vast. Fijne reis!');
  return { error: null };
}

export async function verwijderReservering(reserveringId: string): Promise<{ error: string | null }> {
  // Soft delete: werkt met de bestaande update-RLS (geen aparte delete-policy nodig).
  const { error } = await supabase
    .from(TBL)
    .update({ status: 'verwijderd', updated_at: new Date().toISOString() })
    .eq('id', reserveringId);
  return { error: error?.message ?? null };
}
