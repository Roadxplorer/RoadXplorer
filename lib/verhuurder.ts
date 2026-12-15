import { supabase } from '@/lib/supabase';

export type VerhuurderInstellingen = {
  huurvoorwaarden: string;
  minimaal_aantal_dagen: string;
  inbegrepen_kilometers: string;
  huisdieren_toegestaan: boolean;
  roken_toegestaan: boolean;
  buitenland_toegestaan: boolean;
  wintersport_toegestaan: boolean;
  festivals_toegestaan: boolean;
};

export const DEFAULT_VERHUURDER_INSTELLINGEN: VerhuurderInstellingen = {
  huurvoorwaarden: '',
  minimaal_aantal_dagen: '',
  inbegrepen_kilometers: 'Onbeperkt',
  huisdieren_toegestaan: false,
  roken_toegestaan: false,
  buitenland_toegestaan: false,
  wintersport_toegestaan: false,
  festivals_toegestaan: false,
};

const TBL = 'verhuurder_instellingen';

export async function haalVerhuurderInstellingen(userId: string): Promise<VerhuurderInstellingen | null> {
  if (!userId) return null;
  const { data, error } = await supabase.from(TBL).select('*').eq('user_id', userId).maybeSingle();
  if (error || !data) return null;
  const r = data as Record<string, unknown>;
  return {
    huurvoorwaarden: String(r.huurvoorwaarden ?? ''),
    minimaal_aantal_dagen: String(r.minimaal_aantal_dagen ?? ''),
    inbegrepen_kilometers: String(r.inbegrepen_kilometers ?? 'Onbeperkt'),
    huisdieren_toegestaan: Boolean(r.huisdieren_toegestaan),
    roken_toegestaan: Boolean(r.roken_toegestaan),
    buitenland_toegestaan: Boolean(r.buitenland_toegestaan),
    wintersport_toegestaan: Boolean(r.wintersport_toegestaan),
    festivals_toegestaan: Boolean(r.festivals_toegestaan),
  };
}

export async function slaVerhuurderInstellingenOp(
  userId: string,
  data: VerhuurderInstellingen
): Promise<{ error: string | null }> {
  if (!userId) return { error: 'Geen gebruiker' };
  const { error } = await supabase.from(TBL).upsert(
    {
      user_id: userId,
      huurvoorwaarden: data.huurvoorwaarden,
      minimaal_aantal_dagen: data.minimaal_aantal_dagen,
      inbegrepen_kilometers: data.inbegrepen_kilometers,
      huisdieren_toegestaan: data.huisdieren_toegestaan,
      roken_toegestaan: data.roken_toegestaan,
      buitenland_toegestaan: data.buitenland_toegestaan,
      wintersport_toegestaan: data.wintersport_toegestaan,
      festivals_toegestaan: data.festivals_toegestaan,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );
  return { error: error?.message ?? null };
}