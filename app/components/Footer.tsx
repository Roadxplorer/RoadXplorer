import Link from 'next/link';
import { cacheLife } from 'next/cache';
import { translations } from '@/lib/translations';

async function getCopyrightYear() {
  'use cache';
  cacheLife('days');
  return new Date().getFullYear();
}

const FOOTER_LINKS = [
  { label: translations.footer.home, href: '/' },
  { label: translations.footer.populaireRoutes, href: '/#inspiratie' },
  { label: translations.footer.faq, href: '/faq' },
  { label: translations.footer.overOns, href: '/over-ons' },
  { label: translations.footer.contact, href: 'https://road-xplorer.vercel.app/contact' },
];

export default async function Footer() {
  const year = await getCopyrightYear();
  const copyright = translations.footer.copyright.replace('{year}', String(year));

  return (
    <footer className="bg-navy">
      <div className="max-w-[1680px] mx-auto px-4 sm:px-8 lg:px-12 xl:px-16 py-8">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6">
          <div>
            <Link
              href="/"
              className="inline-flex items-center touch-target tap-highlight-none"
            >
              <img
                src="/logo.png"
                alt="RoadXplorer"
                className="h-9 sm:h-10 md:h-12 xl:h-14 w-auto object-contain"
              />
            </Link>
            <p className="mt-1 text-xs text-sand/70 leading-relaxed">
              {translations.footer.tagline}
            </p>
          </div>
          <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-6 sm:gap-x-8">
            {FOOTER_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="text-xs 2xl:text-sm font-medium text-sand hover:text-white hover:underline hover:decoration-gold focus-visible:text-white focus-visible:underline focus-visible:decoration-gold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold touch-target tap-highlight-none transition-colors"
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="mt-8 pt-6 border-t border-sand/20 text-xs text-sand/70">
          <p>{copyright}</p>
        </div>
      </div>
    </footer>
  );
}
