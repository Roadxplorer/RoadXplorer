import type { Metadata } from 'next';
import PageHero from '@/app/components/PageHero';
import Button from '@/app/components/Button';
import { translations } from '@/lib/translations';

export const metadata: Metadata = {
  title: 'Prijzen | RoadXplorer',
  description: 'Wat kost RoadXplorer? Duidelijk vooraf, zodat je weet waar je aan toe bent.',
  openGraph: {
    title: 'Prijzen | RoadXplorer',
    description: 'Wat kost RoadXplorer? Duidelijk vooraf, zodat je weet waar je aan toe bent.',
    type: 'website',
    url: 'https://roadxplorer.com/prijzen',
  },
};

const organizationJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: 'RoadXplorer',
  url: 'https://roadxplorer.com',
  logo: 'https://roadxplorer.com/logo.png',
  email: 'contact@roadxplorer.com',
  description: 'AI-reisplanner voor camper, caravan en auto.',
};

export default function PrijzenPage() {
  const t = translations.prijzen;

  return (
    <main className="max-w-4xl mx-auto px-4 py-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(organizationJsonLd).replace(/</g, '\\u003c'),
        }}
      />

      <PageHero title={t.title} intro={t.intro} tagline={translations.footer.tagline} />

      {/* Prijskaarten */}
      <section className="my-16">
        <div className="max-w-5xl mx-auto">
          <div className="grid md:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-gray-200 bg-white p-6 sm:p-8 shadow-sm">
              <h2 className="text-2xl font-extrabold text-navy mb-2">{t.gratis.name}</h2>
              <p className="text-3xl font-extrabold text-navy">{t.gratis.price}</p>
              <p className="text-sm text-gray-600">{t.gratis.features}</p>
              <div className="mt-6">
                <Button variant="primary" size="lg" href="/reisplanner?start=1" className="w-full sm:w-auto">
                  {t.gratis.cta}
                </Button>
              </div>
            </div>

            <div className="rounded-2xl border-2 border-gold bg-white p-6 sm:p-8 shadow-sm">
              <h2 className="text-2xl font-extrabold text-navy mb-2">{t.betaald.name}</h2>
              <div className="flex items-baseline gap-1">
                <span className="text-3xl font-extrabold text-navy">{t.betaald.price}</span>
                <span className="text-sm text-gray-600">{t.betaald.period}</span>
              </div>
              <p className="text-xs font-medium text-teal">{t.betaald.vat}</p>
              <p className="text-sm text-gray-700 leading-relaxed mt-2 mb-6">{t.betaald.features}</p>
              <Button variant="secondary" size="lg" href="/reisplanner?start=1" className="w-full sm:w-auto">
                {t.betaald.cta}
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="my-16">
        <h2 className="text-2xl font-bold text-navy mb-8 text-center">{t.faq.title}</h2>
        <div className="max-w-2xl mx-auto space-y-4">
          {t.faq.items.map((item) => (
            <div key={item.id} className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
              <h3 className="text-base font-bold text-navy mb-2">{item.question}</h3>
              <p className="text-sm text-gray-700 leading-relaxed">{item.answer}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
