import { writeFileSync } from 'fs';
import { FAQ_ITEMS } from '../app/faq/faq-data.ts';

type SearchIndexFaq = {
  type: 'faq';
  id: string;
  title: string;
  snippet: string;
  url: string;
  category: string;
};

type SearchIndexReizen = {
  type: 'reizen';
  id: string;
  title: string;
  snippet: string;
  url: string;
  land: string;
  aantal: number;
  tags: string[];
};

type SearchIndexPage = {
  type: 'page';
  id: string;
  title: string;
  url: string;
  content: string;
};

type SearchIndex = {
  version: number;
  generatedAt: string;
  pages: SearchIndexPage[];
  faq: SearchIndexFaq[];
  reizen: SearchIndexReizen[];
};

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

// Static page content
const PAGES: SearchIndexPage[] = [
  {
    type: 'page',
    id: 'home',
    title: 'Home',
    url: '/',
    content: stripHtml(`
      RoadXplorer camperplatform. Met ReX AI-reisplanner stel je een complete camperreis samen:
      route, etappes, highlights en overnachtingsplekken. Reisplanner, populaire routes, camper,
      caravan en auto, voertuigvriendelijke routes, premium campings, persoonlijke reisplanning.
    `),
  },
  {
    type: 'page',
    id: 'reisplanner',
    title: 'Reisplanner (ReX)',
    url: '/reisplanner',
    content: stripHtml(`
      ReX AI-reisplanner voor camper, caravan en auto. Vul je voertuig en wensen in en ReX
      creëert binnen 2 minuten jouw ultieme roadtrip op maat met gecontroleerde routes,
      verborgen campings en unieke ontdekkingen.
    `),
  },
  {
    type: 'page',
    id: 'faq',
    title: 'Veelgestelde vragen',
    url: '/faq',
    content: stripHtml(`
      Alles over ReX, onze AI-reisplanner, reizen delen met medereizigers, betalingen en je account.
      Account nodig, apparaten, betaalmethoden, reiscode, data veiligheid, offline gebruik.
    `),
  },
  {
    type: 'page',
    id: 'over-ons',
    title: 'Over ons',
    url: '/over-ons',
    content: stripHtml(`
      Over RoadXplorer, de AI-reisplanner voor camper, caravan en auto. Ons verhaal, missie,
      waarden en hoe ReX werkt. Voertuigvriendelijk, persoonlijk, ontdekken, eerlijk en transparant.
    `),
  },
  {
    type: 'page',
    id: 'contact',
    title: 'Contact',
    url: '/contact',
    content: stripHtml(`
      Contact RoadXplorer, vragen, ideeën of samenwerking. Mail ons op info@roadxplorer.com,
      contactformulier, samenwerking en pers.
    `),
  },
  {
    type: 'page',
    id: 'privacyverklaring',
    title: 'Privacyverklaring',
    url: '/privacyverklaring',
    content: stripHtml(`
      Privacyverklaring RoadXplorer. Je gegevens in de EU bij Supabase, beveiligd met
      Row Level Security, HTTPS, geen tracking- of advertentiecookies.
    `),
  },
];

function buildFaqResults(faqItems: typeof FAQ_ITEMS): SearchIndexFaq[] {
  return faqItems.map((item) => ({
    type: 'faq' as const,
    id: item.id,
    title: item.question,
    snippet: item.answer,
    url: `/faq#${item.id}`,
    category: item.category,
  }));
}

async function main() {
  console.log('🔍 Generating search index...');

  const faq = buildFaqResults(FAQ_ITEMS);

  const index: SearchIndex = {
    version: 1,
    generatedAt: new Date().toISOString(),
    pages: PAGES,
    faq,
    reizen: [],
  };

  const outputPath = './public/search-index.json';
  writeFileSync(outputPath, JSON.stringify(index, null, 2));

  console.log(`✅ Search index written to ${outputPath}`);
  console.log(`   Pages: ${index.pages.length}`);
  console.log(`   FAQ: ${index.faq.length}`);
  console.log(`   Reizen: ${index.reizen.length}`);
}

main().catch((err) => {
  console.error('❌ Failed to generate search index:', err);
  process.exit(1);
});
