import type { Metadata } from 'next';
import FaqAccordion from './FaqAccordion';
import { FAQ_ITEMS } from './faq-data';
import Button from '@/app/components/Button';
import { translations } from '@/lib/translations';
import { ArrowRight } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Veelgestelde vragen | RoadXplorer',
  description: 'Antwoorden op veelgestelde vragen over RoadXplorer, de ReX AI-reisplanner, reizen delen, betalingen en je account.',
};

const faqJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: FAQ_ITEMS.map((item) => ({
    '@type': 'Question',
    name: item.question,
    acceptedAnswer: {
      '@type': 'Answer',
      text: item.answer,
    },
  })),
};

export default function FaqPage() {
  return (
    <main className="max-w-3xl mx-auto px-4 py-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd).replace(/</g, '\\u003c') }}
      />

      <section className="text-center mb-10 space-y-4">
        <h1 className="text-3xl md:text-4xl font-extrabold text-navy">Veelgestelde vragen</h1>
        <p className="text-gray-600 max-w-xl mx-auto">
          Alles over ReX, onze AI-reisplanner, reizen delen met medereizigers, betalingen en je account.
        </p>
        <div className="flex flex-col sm:flex-row justify-center gap-4">
          <Button variant="primary" href="/reisplanner?start=1">
            {translations.cta.planWithRex}
            <ArrowRight className="w-4 h-4" />
          </Button>
          <Button variant="secondary" href="/contact">
            {translations.cta.contact}
          </Button>
        </div>
      </section>

      <FaqAccordion />

      <p className="text-center text-sm text-gray-500 mt-10">
        Staat je vraag er niet tussen? Mail naar <a href="mailto:contact@roadxplorer.com" className="underline">contact@roadxplorer.com</a> — we reageren meestal binnen een dag.
      </p>
    </main>
  );
}
