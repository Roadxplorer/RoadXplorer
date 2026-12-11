import { NextResponse, NextRequest } from 'next/server';
import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';
import { createHash } from 'crypto';

function getStripe(): Stripe {
  if (!process.env.STRIPE_SECRET_KEY) {
    throw new Error('STRIPE_SECRET_KEY niet ingesteld.');
  }
  return new Stripe(process.env.STRIPE_SECRET_KEY, {
    apiVersion: '2026-11-18.endive',
  });
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function generateSecureToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}

const TOKEN_EXPIRY_DAYS = 30;

// POST /api/reisplannen/share-pay
// Maakt een Stripe Checkout-sessie (guest, €3,00) voor het delen van een reis.
// Vereist geen login/account.
// Body: { plan_data, bestemming, email }
export async function POST(request: NextRequest) {
  try {
    const stripe = getStripe();
    const body = await request.json();
    const { plan_data, bestemming, email } = body || {};

    if (!plan_data || !bestemming) {
      return NextResponse.json({ success: false, fout: 'plan_data en bestemming zijn verplicht.' }, { status: 400 });
    }

    // Genereer veilige token en hash
    const shareToken = generateSecureToken();
    const tokenHash = hashToken(shareToken);
    const expiresAt = new Date(Date.now() + TOKEN_EXPIRY_DAYS * 24 * 60 * 60 * 1000).toISOString();

    const origin = request.headers.get('origin') || 'http://localhost:3000';

    // Maak share-record aan in Supabase (via service-role, werkt zonder login)
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !serviceKey) {
      return NextResponse.json({ success: false, fout: 'Server configuratie ontbreekt.' }, { status: 500 });
    }

    const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

    const now = new Date().toISOString();
    const { error: insertError } = await admin
      .from('reisplannen')
      .insert({
        user_id: null,
        bestemming,
        plan_data: { ...plan_data, shareToken, sharePaid: false },
        share_token_hash: tokenHash,
        share_paid: false,
        share_expires_at: expiresAt,
        created_at: now,
        updated_at: now,
      });

    if (insertError) {
      return NextResponse.json({ success: false, fout: `Kon reis niet opslaan: ${insertError.message}` }, { status: 500 });
    }

    // Start Stripe-betaling voor delen
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: [
        {
          price_data: {
            currency: 'eur',
            unit_amount: 300, // €3,00
            product_data: {
              name: 'RoadXplorer — Reis delen',
              description: 'Deel je camperreis met reisgenoten (éénmalig €3,00, geen account)',
            },
          },
          quantity: 1,
        },
      ],
      customer_email: email || undefined,
      client_reference_id: shareToken,
      metadata: {
        share_token: shareToken,
        product: 'reis_delen',
      },
      success_url: `${origin}/reisplanner?betaald=1&token=${shareToken}`,
      cancel_url: `${origin}/reisplanner?betaald=0`,
    });

    return NextResponse.json({ success: true, url: session.url, token: shareToken });
  } catch (error: any) {
    console.error('Share-pay Stripe checkout error:', error);
    return NextResponse.json(
      { success: false, fout: error.message || 'Interne serverfout.' },
      { status: 500 }
    );
  }
}
