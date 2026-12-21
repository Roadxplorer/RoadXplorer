export type TeamMember = {
  id: string;
  name: string;
  role: string;
  bio?: string | null;
  image: string;
  alt: string;
  linkedin?: string | null;
};

export type ValueCard = {
  icon: string;
  title: string;
  text: string;
};

export type Step = {
  number: number;
  title: string;
  text: string;
};

export type Stat = {
  value: string | number;
  label: string;
};

export const OVER_ONS_CONTENT = {
  hero: {
    title: 'Over RoadXplorer',
    intro: 'Twee reizigers, één frustratie: een roadtrip plannen kost meer tijd dan hij hoort te kosten. Daarom bouwen wij een reisplanner die rekening houdt met jouw voertuig, jouw tempo en jouw wensen.',
    tagline: 'Travel smarter. Explore further.',
  },
  verhaal: {
    title: 'Ons verhaal',
    paragraphs: [
      'RoadXplorer is begonnen met twee mensen die gek zijn op reizen: Roel en Stan. Hoe graag we ook op pad gaan, de voorbereiding bleef telkens onhandig. Een voertuig zoeken, een route plannen, campings vergelijken, onderweg rekening houden met lage bruggen, smalle wegen of milieuzones: het gebeurt op een stuk of tien verschillende plekken, en niets daarvan weet wat voor voertuig jij hebt.',
      'Wie met een camper of caravan reist, kent het. Een route die er op de kaart prima uitziet, blijkt met jouw lengte of hoogte niet te rijden. Een camping lijkt ideaal, tot je aankomt na donker. En beginners weten vaak niet eens welke reis realistisch is voor een eerste keer.',
      'Dat kon beter. Met ReX, onze AI-reisassistent, stel je in een paar minuten een route samen die past bij je voertuig en je reisgezelschap, met dagetappes, campings en bijzondere plekken. Geen keuzestress, wel meer tijd om te genieten.',
    ],
    optionalExperience: '[Optioneel, maar sterk: één echte ervaring van Roel of Stan, in twee of drie zinnen. Bijvoorbeeld de reis waarop het misging en waaruit het idee kwam.]',
  },
  missie: 'RoadXplorer helpt reizigers hun droomreis om te zetten in een route die écht past bij hun voertuig, hun tempo en hun wensen.',
  waarden: [
    { icon: 'Van', title: 'Voertuigvriendelijk', text: 'Routes die passen bij jouw camper, caravan of auto, zodat je niet verrast wordt door een te smalle of te lage weg.' },
    { icon: 'Users2', title: 'Persoonlijk', text: 'Elke reis is op maat, geen standaardpakket.' },
    { icon: 'Compass', title: 'Ontdekken', text: 'Ruimte voor verborgen parels buiten de gebaande paden.' },
    { icon: 'ShieldCheck', title: 'Eerlijk en transparant', text: 'We zeggen wat ReX wel en niet kan, en laten zien waarom een voorstel is gedaan.' },
  ],
  stappen: [
    { number: 1, title: 'Vertel wat je wilt', text: 'Je voertuig, bestemming, reisdata en reisgezelschap.' },
    { number: 2, title: 'ReX bouwt je route', text: 'Binnen ongeveer 2 minuten een voorstel met dagetappes, campings en bijzondere plekken.' },
    { number: 3, title: 'Pas aan en ga', text: '[Wat gebruikers daarna kunnen doen: aanpassen, opslaan, delen, exporteren. Vul alleen in wat al werkt.]' },
  ],
  transparantie: 'ReX is een AI-assistent en kan fouten maken. Beschikbaarheid en prijzen van campings bevestig je altijd bij de camping zelf, en ook openingstijden, ferrydiensten en lokale regels controleer je voor vertrek. [Voeg hier toe hoe jullie routes controleren, alleen als dat echt zo is.]',
  cijfers: [],
  team: [
    { id: 'roel', name: 'Roel van Oijen', role: 'Medeoprichter', bio: null, image: '/file.svg', alt: 'Neutrale placeholder-foto van Roel van Oijen', linkedin: null },
    { id: 'stan', name: 'Stan Peeters', role: 'Medeoprichter', bio: null, image: '/globe.svg', alt: 'Neutrale placeholder-foto van Stan Peeters', linkedin: null },
  ],
  contact: {
    email: 'contact@roadxplorer.com',
    emailPlaceholder: '[e-mailadres]',
    contactForm: '/contact',
    contactFormPlaceholder: '[contactformulier]',
  },
  cta: {
    title: 'Klaar voor je volgende roadtrip?',
  },
} as const;
