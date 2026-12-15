import type { Metadata } from 'next';
import type { ReactNode } from 'react';

const socialTitel = 'RoadXplorer · Samen je reis plannen';
const socialBeschrijving = 'Open de gedeelde reis en plan live samen verder.';
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://road-xplorer.vercel.app';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: socialTitel,
  description: socialBeschrijving,
  openGraph: {
    title: socialTitel,
    description: socialBeschrijving,
    siteName: 'RoadXplorer',
    locale: 'nl_NL',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: socialTitel,
    description: socialBeschrijving,
  },
};

export default function ReisplannerLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
