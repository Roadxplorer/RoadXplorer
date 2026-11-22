import { NextResponse, NextRequest } from 'next/server';
import Stripe from 'stripe';

export const maxDuration = 60;

function getStripe(): Stripe {
  if (!process.env.STRIPE_SECRET_KEY) {
    throw new Error('STRIPE_SECRET_KEY niet ingesteld.');
  }
  return new Stripe(process.env.STRIPE_SECRET_KEY, {
    apiVersion: '2026-11-18.endive',
  });
}

// Webhook: bij succesvolle Premium-betaling zet is_premium=true in user_metadata.
export async function POST(request: NextRequest) {
  try {
    if (!process.env.STRIPE_WEBHOOK_SECRET || !process.env.SUPABASE_SERVICE_ROLE_KEY || !process.env.NEXT_PUBLIC_SUPABASE_URL) {
      return NextResponse.json({ success: false, fout: 'Stripe/Supabase env vars ontbreken.' }, { status: 500 });
    }

    const stripe = getStripe();

    const body = await request.text();
    const signature = request.headers.get('stripe-signature')!;

    let event: Stripe.Event;
    try {
      event = stripe.webhooks.constructEvent(body, signature, process.env.STRIPE_WEBHOOK_SECRET);
    } catch (err: any) {
      console.warn('Webhook signature mislukt:', err.message);
      return NextResponse.json({ success: false, fout: 'Ongeldige handtekening.' }, { status: 400 });
    }

    if (event.type === 'checkout.session.completed') {
      const session = event.data.object as Stripe.Checkout.Session;
      const userId = session.metadata?.user_id || session.client_reference_id;

      if (userId && session.payment_status === 'paid') {
        const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;

        // Gebruik service-role key om user_metadata via auth admin API bij te werken.
        const res = await fetch(`${supabaseUrl}/auth/v1/admin/users/${userId}`, {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ user_metadata: { is_premium: true } }),
        });

        if (!res.ok) {
          const errText = await res.text();
          console.error('Premium update mislukt:', errText);
          return NextResponse.json({ success: false, fout: 'Premium-update mislukt' }, { status: 500 });
        }

        console.log(`Gebruiker ${userId} is nu Premium.`);
      }
    }

    return NextResponse.json({ received: true });
  } catch (error: any) {
    console.error('Stripe webhook error:', error);
    return NextResponse.json(
      { success: false, fout: error.message || 'Interne serverfout' },
      { status: 500 }
    );
  }
}
