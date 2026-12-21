import type { Metadata } from 'next';
import Link from 'next/link';
import FaqAccordion from './FaqAccordion';
import { FAQ_ITEMS } from './faq-data';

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
        <Link
          href="/reisplanner?start=1"
          className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-gold text-navy text-sm font-bold shadow-sm hover:bg-yellow-500 transition touch-target tap-highlight-none"
        >
          <span>Start jouw reis</span>
          <span>&rarr;</span>
        </Link>
      </section>

      <FaqAccordion />

      <p className="text-center text-sm text-gray-500 mt-10">
        Staat je vraag er niet tussen? Mail naar <a href="mailto:contact@roadxplorer.com" className="underline">contact@roadxplorer.com</a> — we reageren meestal binnen een dag.
      </p>
    </main>
  );
}
