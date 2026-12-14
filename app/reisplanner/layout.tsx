import type { Metadata } from 'next';
import type { ReactNode } from 'react';

const socialTitel = 'RoadXplorer · Samen je camperreis plannen';
const socialBeschrijving = 'Open de gedeelde reis en plan live samen verder. Wijzigingen verschijnen direct bij iedereen.';

export const metadata: Metadata = {
  metadataBase: new URL('https://roadxplorer.com'),
  title: socialTitel,
  description: socialBeschrijving,
  openGraph: {
    title: socialTitel,
    description: socialBeschrijving,
    url: '/reisplanner',
    siteName: 'RoadXplorer',
    images: [
      {
        url: '/logo.png',
        width: 2047,
        height: 1228,
        alt: 'RoadXplorer-logo',
      },
    ],
    locale: 'nl_NL',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: socialTitel,
    description: socialBeschrijving,
    images: ['/logo.png'],
  },
};

export default function ReisplannerLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
