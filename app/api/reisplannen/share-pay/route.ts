import { NextResponse, NextRequest } from 'next/server';
import Stripe from 'stripe';

function getStripe(): Stripe {
  if (!process.env.STRIPE_SECRET_KEY) {
    throw new Error('STRIPE_SECRET_KEY niet ingesteld.');
  }
  return new Stripe(process.env.STRIPE_SECRET_KEY, {
    apiVersion: '2026-11-18.endive',
  });
}

// POST /api/reisplannen/share-pay
// Maakt een Stripe Checkout-sessie (guest, €3,00) voor het delen van een reis.
// Vereist geen login/account.
// Body: { plan_data, bestemming, share_token, email }
export async function POST(request: NextRequest) {
  try {
    const stripe = getStripe();
    const body = await request.json();
    const { plan_data, bestemming, share_token, email } = body || {};

    if (!share_token) {
      return NextResponse.json({ success: false, fout: 'share_token is verplicht.' }, { status: 400 });
    }

    const origin = request.headers.get('origin') || 'http://localhost:3000';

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
      client_reference_id: share_token,
      metadata: {
        share_token,
        product: 'reis_delen',
      },
      success_url: `${origin}/reisplanner?betaald=1&token=${share_token}`,
      cancel_url: `${origin}/reisplanner?betaald=0`,
    });

    return NextResponse.json({ success: true, url: session.url });
  } catch (error: any) {
    console.error('Share-pay Stripe checkout error:', error);
    return NextResponse.json(
      { success: false, fout: error.message || 'Interne serverfout.' },
      { status: 500 }
    );
  }
}
