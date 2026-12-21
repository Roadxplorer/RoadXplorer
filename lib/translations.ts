export const translations = {
  cta: {
    planWithRex: 'Plan met ReX',
    register: 'Registreren',
    login: 'Inloggen',
    watchVideo: 'Bekijk de video',
    openReis: 'Open je reis',
  },
  nav: {
    overOns: 'Over ons',
    populaireRoutes: 'Bekijk populaire routes',
  },
} as const;

export type Translations = typeof translations;
