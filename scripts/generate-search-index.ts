import { writeFileSync } from 'fs';
import { createClient } from '@supabase/supabase-js';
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
    id: 'populaire-routes',
    title: 'Populaire routes',
    url: '/voertuigen',
    content: stripHtml(`
      Populaire reizen en bestemmingen voor camper en caravan. Ontdek de populairste
      reisroutes in Nederland en daarbuiten met campings en bezienswaardigheden.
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

async function buildReizenResults(): Promise<SearchIndexReizen[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    console.warn('⚠️  Supabase env vars missing — search index will not include reizen');
    return [];
  }

  try {
    const admin = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data, error } = await admin.from('reisplannen').select('bestemming, plan_data');

    if (error || !data) {
      console.warn('⚠️  Could not fetch popular reizen for search index:', error?.message);
      return [];
    }

    const seen = new Map<string, { land: string; count: number; tags: Map<string, number> }>();

    for (const rij of data) {
      const plan = (rij.plan_data || {}) as Record<string, unknown>;
      const land = String(plan.bestemming || rij.bestemming || '').trim();
      if (!land) continue;
      const landLower = land.toLowerCase();
      if (
        ['gedeelde reis', 'reis', 'onbekend', 'mijn reis', 'draft', 'test'].includes(
          landLower
        )
      )
        continue;
      const planData = plan as Record<string, unknown>;
      const heeftPlanning =
        Array.isArray(planData.dagPlanningsLijst) && planData.dagPlanningsLijst.length > 0;
      if (!heeftPlanning) continue;

      if (!seen.has(landLower)) {
        seen.set(landLower, { land, count: 0, tags: new Map() });
      }
      const groep = seen.get(landLower)!;
      groep.count += 1;

      const interesses = Array.isArray(planData.specifiekeInteresses)
        ? planData.specifiekeInteresses
        : [];
      for (const interesse of interesses) {
        if (typeof interesse === 'string' && interesse.trim()) {
          const tag = interesse.trim();
          groep.tags.set(tag, (groep.tags.get(tag) || 0) + 1);
        }
      }
    }

    return Array.from(seen.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 50)
      .map((g) => ({
        type: 'reizen' as const,
        id: g.land.toLowerCase().replace(/\s+/g, '-'),
        title: g.land,
        snippet: `${g.count} opgeslagen reizen · tags: ${Array.from(g.tags.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, 4)
          .map(([tag]) => tag)
          .join(', ')}`,
        url: '/voertuigen',
        land: g.land,
        aantal: g.count,
        tags: Array.from(g.tags.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, 6)
          .map(([tag]) => tag),
      }));
  } catch (e) {
    console.warn('⚠️  Error building reizen index:', e);
    return [];
  }
}

async function main() {
  console.log('🔍 Generating search index...');

  const faq = buildFaqResults(FAQ_ITEMS);
  const reizen = await buildReizenResults();

  const index: SearchIndex = {
    version: 1,
    generatedAt: new Date().toISOString(),
    pages: PAGES,
    faq,
    reizen,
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
