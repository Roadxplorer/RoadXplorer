export const translations = {
  cta: {
    planWithRex: 'Plan met ReX',
    register: 'Registreren',
    login: 'Inloggen',
    watchVideo: 'Bekijk de video',
    openReis: 'Open je reis',
    contact: 'Neem contact op',
  },
  nav: {
    overOns: 'Over ons',
    populaireRoutes: 'Bekijk populaire routes',
  },
  contact: {
    title: 'Contact',
    intro: 'Vragen, ideeën of samenwerking? We horen graag van je.',
    mailUsTitle: 'Mail ons',
    mailUsText: 'Stuur een e-mail naar info@roadxplorer.com.',
    faqTitle: 'Vragen over ReX of de planner?',
    faqText: 'Antwoorden op veelgestelde vragen.',
    faqAction: 'Bekijk de veelgestelde vragen',
    collaborationTitle: 'Samenwerking en pers',
    collaborationText: 'Voor vragen over samenwerking of persaanvragen.',
    copyEmail: 'Kopieer e-mailadres',
    copied: 'Gekopieerd',
    responseTime: '[We reageren binnen .. werkdagen]',
    tip: 'Tip: noem in je mail je voertuig en bestemming, dan kunnen we sneller helpen.',
  },
  footer: {
    tagline: 'Travel smarter. Explore further.',
    groups: {
      product: {
        title: 'Product',
        links: {
          reisplanner: 'Reisplanner (ReX)',
          populaireRoutes: 'Populaire routes',
        },
      },
      bedrijf: {
        title: 'Bedrijf',
        links: {
          overOns: 'Over ons',
          faq: 'FAQ',
          contact: 'Contact',
        },
      },
      juridisch: {
        title: 'Juridisch',
        links: {
          privacy: 'Privacy',
        },
      },
    },
    copyright: '© {year} RoadXplorer',
  },
} as const;

export type Translations = typeof translations;
