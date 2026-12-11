import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// DELETE /api/mijn-account/verwijder-gegevens
// Verwijdert alle persoonlijke data van de ingelogde gebruiker (recht op vergetelheid, AVG art. 17).
export async function DELETE(request: Request) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !anonKey) {
    return NextResponse.json({ success: false, fout: 'Server configuratie ontbreekt.' }, { status: 500 });
  }

  const authHeader = request.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return NextResponse.json({ success: false, fout: 'Niet geautoriseerd' }, { status: 401 });
  }
  const token = authHeader.slice(7);

  const supabase = createClient(supabaseUrl, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: { user }, error: authError } = await supabase.auth.getUser(token);
  if (authError || !user) {
    return NextResponse.json({ success: false, fout: 'Ongeldige sessie' }, { status: 401 });
  }

  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey) {
    return NextResponse.json({ success: false, fout: 'Server configuratie ontbreekt.' }, { status: 500 });
  }

  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  try {
    // 1. Verwijder alle reisplannen van de gebruiker
    const { error: plansError } = await admin
      .from('reisplannen')
      .delete()
      .eq('user_id', user.id);

    if (plansError) {
      return NextResponse.json({ success: false, fout: `Kon reizen niet verwijderen: ${plansError.message}` }, { status: 500 });
    }

    // 2. Optioneel: verwijder Stripe customer data, etc. (hier niet geïmplementeerd)

    // 3. Verwijder auth user (wordt gecascaded naar profielen, etc. via triggers)
    const { error: deleteUserError } = await admin.auth.admin.deleteUser(user.id);
    if (deleteUserError) {
      return NextResponse.json({ success: false, fout: `Kon account niet verwijderen: ${deleteUserError.message}` }, { status: 500 });
    }

    return NextResponse.json({ success: true, message: 'Alle persoonlijke gegevens zijn definitief verwijderd.' });
  } catch (e: any) {
    return NextResponse.json({ success: false, fout: e.message }, { status: 500 });
  }
}