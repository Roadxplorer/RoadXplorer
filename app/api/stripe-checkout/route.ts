import { NextResponse, NextRequest } from 'next/server';
import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';

export const maxDuration = 60;

function getStripe(): Stripe {
  if (!process.env.STRIPE_SECRET_KEY) {
    throw new Error('STRIPE_SECRET_KEY niet ingesteld.');
  }
  return new Stripe(process.env.STRIPE_SECRET_KEY, {
    apiVersion: '2026-11-18.endive',
  });
}

// Eenmalige Premium-upgrade: €10 voor onbeperkt opgeslagen reizen.
export async function POST(request: NextRequest) {
  try {
    const stripe = getStripe();

    // Haal access token uit Authorization header (gezet door de frontend)
    const authHeader = request.headers.get('authorization')!;
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ success: false, fout: 'Niet ingelogd.' }, { status: 401 });
    }
    const accessToken = authHeader.slice(7);

    // Supabase service-role client om de access token te verifiëren
    const supabaseService = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );

    // Stel de access token in zodat getUser de juiste gebruiker ophaalt
    const { data: { user }, error: authError } = await supabaseService.auth.getUser(accessToken);
    if (authError || !user) {
      return NextResponse.json({ success: false, fout: 'Niet ingelogd.' }, { status: 401 });
    }

    // Alleen als nog niet premium
    if (user.user_metadata?.is_premium === true) {
      return NextResponse.json({ success: false, fout: 'Je hebt al een Premium-account.' }, { status: 400 });
    }

    const origin = request.headers.get('origin') || 'http://localhost:3000';

    const session = await (stripe.checkout.sessions.create as any)({
      mode: 'payment',
      line_items: [
        {
          price_data: {
            currency: 'eur',
            unit_amount: 1000, // €10,00
            product_data: {
              name: 'RoadXplorer Premium',
              description: 'Onbeperkt reisplannen opslaan (éénmalig €10,00)',
            },
          },
          quantity: 1,
        },
      ],
      client_reference_id: user.id,
      customer_email: user.email,
      metadata: {
        user_id: user.id,
        product: 'roadxplorer_premium',
      },
      // iDEAL (Nederland) + Wero (Europa) + creditcard via automatische betalingsmethoden
      // Schakel iDEAL/Wero in via Stripe Dashboard → Developers → Payment methods
      automatic_payment_methods: { enabled: true },
      success_url: `${origin}/mijn-account/reiziger/mijn-reis?premium=success`,
      cancel_url: `${origin}/mijn-account/reiziger/mijn-reis?premium=cancel`,
    });

    return NextResponse.json({ success: true, url: session.url });
  } catch (error: any) {
    console.error('Stripe checkout error:', error);
    return NextResponse.json(
      { success: false, fout: error.message || 'Interne serverfout' },
      { status: 500 }
    );
  }
}
