import type { Metadata } from 'next';
import HerstelClient from './HerstelClient';

export const metadata: Metadata = {
  title: 'Reiscode herstellen | RoadXplorer',
  description: 'Herstel je RoadXplorer-reiscode of bevestig je herstel-e-mailadres.',
  robots: { index: false, follow: false },
};

export default function HerstelPage() {
  return (
    <main className="max-w-lg mx-auto px-4 py-16">
      <HerstelClient />
    </main>
  );
}
