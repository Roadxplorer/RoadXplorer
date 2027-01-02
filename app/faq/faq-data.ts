export type FaqCategory = 'algemeen' | 'reservering' | 'betaling' | 'techniek';

export type FaqItem = {
  id: string;
  category: FaqCategory;
  question: string;
  answer: string;
};

export type FaqCategoryFilter = FaqCategory | 'alle';

export const FAQ_CATEGORIES: { id: FaqCategoryFilter; label: string }[] = [
  { id: 'alle', label: 'Alle' },
  { id: 'algemeen', label: 'Algemene vragen' },
  { id: 'reservering', label: 'Reservering' },
  { id: 'betaling', label: 'Betaling' },
  { id: 'techniek', label: 'Techniek' },
];

export const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'wat-is-roadxplorer',
    category: 'algemeen',
    question: 'Wat is RoadXplorer?',
    answer: 'RoadXplorer is het platform voor camperreisplanning. Met ReX, onze AI-reisplanner, stel je in een paar minuten een complete camperreis samen: route, etappes, highlights en overnachtingsplekken. Je slaat je reis op, deelt hem met medereizigers en opent hem op elk apparaat met een reiscode.',
  },
  {
    id: 'wat-is-rex',
    category: 'algemeen',
    question: 'Wat kan de ReX AI-reisplanner?',
    answer: 'ReX genereert op basis van jouw wensen (bestemming, data, aantal reizigers, budget, interesses en ritme) een persoonlijke reisroute met dagplanning, bezienswaardigheden en overnachtingssuggesties. Je past alles aan tot de reis past bij jou.',
  },
  {
    id: 'account-nodig',
    category: 'algemeen',
    question: 'Heb ik een account nodig om RoadXplorer te gebruiken?',
    answer: 'Je kunt ReX gratis uitproberen zonder account. Om reizen op te slaan, te delen en op elk apparaat te openen, maak je een gratis account aan. Registreren duurt nog geen een minuut.',
  },
  {
    id: 'apparaten',
    category: 'algemeen',
    question: 'Op welke apparaten werkt RoadXplorer?',
    answer: 'RoadXplorer werkt in elke moderne browser op smartphone, tablet en desktop. Je hoeft niets te installeren en je reizen synchroniseren automatisch binnen je account.',
  },
  {
    id: 'reis-wijzigen',
    category: 'reservering',
    question: 'Kan ik mijn reis na het genereren nog aanpassen?',
    answer: 'Ja. Alles in je reisplan is aanpasbaar: volgorde van etappes, verblijfplaatsen, data en activiteiten. ReX stelt een voorstel samen, jij bepaalt de definitieve route.',
  },
  {
    id: 'reis-delen',
    category: 'reservering',
    question: 'Hoe deel ik mijn reis met medereizigers?',
    answer: 'In de reisplanner genereer je een deelcode of deellink. Medereizigers openen de reis met die code en zien hetzelfde reisplan. Gedeelde reizen blijven 30 dagen beschikbaar.',
  },
  {
    id: 'reiscode-kwijt',
    category: 'reservering',
    question: 'Ik ben mijn reiscode kwijt. Wat nu?',
    answer: 'Via "Heb je al een reiscode of deelcode?" op de homepage of in de reisplanner kun je je reiscode(s) opnieuw naar je e-mailadres sturen. Ook in je account vind je al je reizen terug.',
  },
  {
    id: 'betaalmethoden',
    category: 'betaling',
    question: 'Welke betaalmethoden ondersteunt RoadXplorer?',
    answer: 'Betalingen verlopen veilig via Stripe, met onder andere iDEAL en creditcard. Je betaalgegevens worden nooit door RoadXplorer zelf opgeslagen.',
  },
  {
    id: 'abonnementen',
    category: 'betaling',
    question: 'Wat is het verschil tussen de abonnementen?',
    answer: 'Xplorer is gratis en ideaal om te starten. Xplorer Pro en Xplorer Journey geven meer opslagruimte, langere bewaartermijnen en extra functies voor frequente reizigers. Je ziet je huidige plan in Mijn account.',
  },
  {
    id: 'gedeelde-reis-betalen',
    category: 'betaling',
    question: 'Waarom zie ik een betaling voor een gedeelde reis?',
    answer: 'De reiseigenaar activeert een deellink via een eenmalige betaling (verwerkt via Stripe). De gedeelde reis is daarna 30 dagen geldig en intrekbaar.',
  },
  {
    id: 'data-veilig',
    category: 'techniek',
    question: 'Is mijn data veilig bij RoadXplorer?',
    answer: 'Je reis wordt opgeslagen onder een persoonlijke reiscode op onze Cloudflare-infrastructuur (Workers en D1). Zonder die code of een door jou bevestigd herstel-e-mailadres is de reis niet voor anderen toegankelijk. Verder: HTTPS overal, versleutelde/gehashte tokens en geen tracking- of advertentiecookies. Lees de privacyverklaring voor details.',
  },
  {
    id: 'reiscode-werkt',
    category: 'techniek',
    question: 'Hoe werkt een reiscode?',
    answer: 'Een reiscode is een 8-cijferige code waarmee jij (of medereizigers) je reis op elk apparaat kunt openen, zonder in te loggen. Voer hem in via "Heb je al een reiscode of deelcode?" op de homepage of in de reisplanner.',
  },
  {
    id: 'offline',
    category: 'techniek',
    question: 'Kan ik mijn reis ook offline gebruiken?',
    answer: 'Je reisplan is te bekijken zolang de pagina geladen is. Voor offline gebruik kun je het overzicht printen of exporteren. Een volledige offline modus staat op de roadmap.',
  },
];
