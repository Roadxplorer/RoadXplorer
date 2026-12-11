import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// POST /api/admin/cleanup-expired-trips
// Opschonen van verlopen gedeelde reizen en inactieve gebruikersreizen.
// Beveiligd met CRON_SECRET header.
export async function POST(request: Request) {
  const authHeader = request.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ success: false, fout: 'Niet geautoriseerd' }, { status: 401 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return NextResponse.json({ success: false, fout: 'Server configuratie ontbreekt.' }, { status: 500 });
  }

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  try {
    // 1. Verwijder verlopen gedeelde reizen (user_id = null, verlopen share_expires_at)
    const { count: expiredShared, error: err1 } = await admin
      .from('reisplannen')
      .delete({ count: 'exact' })
      .is('user_id', null)
      .not('share_expires_at', 'is', null)
      .lt('share_expires_at', new Date().toISOString());

    // 2. Verwijder inactieve gebruikersreizen (ouder dan 2 jaar, geen premium)
    const { count: inactiveUsers, error: err2 } = await admin.rpc('cleanup_inactive_user_trips');

    return NextResponse.json({
      success: true,
      verwijderd: {
        verlopenGedeeld: expiredShared ?? 0,
        inactieveGebruikers: inactiveUsers ?? 0,
      },
    });
  } catch (e: any) {
    return NextResponse.json({ success: false, fout: e.message }, { status: 500 });
  }
}