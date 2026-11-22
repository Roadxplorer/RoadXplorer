import { NextResponse, NextRequest } from 'next/server';
import Stripe from 'stripe';
import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { cookies } from 'next/headers';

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

    // Supabase server client die de sessie-cookie van de inkomende request leest
    const cookieStore = await cookies();
    const supabaseServer = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          get(name: string) {
            return cookieStore.get(name)?.value;
          },
          remove(name: string, options: CookieOptions) {
            cookieStore.set(name, '', { ...options, maxAge: 0 });
          },
          set(name: string, value: string, options: CookieOptions) {
            cookieStore.set(name, value, options);
          },
        },
      }
    );

    const { data: { user }, error: authError } = await supabaseServer.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ success: false, fout: 'Niet ingelogd.' }, { status: 401 });
    }

    // Alleen als nog niet premium
    if (user.user_metadata?.is_premium === true) {
      return NextResponse.json({ success: false, fout: 'Je hebt al een Premium-account.' }, { status: 400 });
    }

    const origin = request.headers.get('origin') || 'http://localhost:3000';

    const session = await stripe.checkout.sessions.create({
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
