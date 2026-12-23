import Link from 'next/link';
import Image from 'next/image';
import { cacheLife } from 'next/cache';
import { translations } from '@/lib/translations';

type FooterLink = { label: string; href: string };

async function getCopyrightYear() {
  'use cache';
  cacheLife('days');
  return new Date().getFullYear();
}

const FOOTER_COLUMNS: { id: string; label: string; links: FooterLink[] }[] = [
  {
    id: 'product',
    label: translations.footer.product,
    links: [
      { label: translations.footer.reisplanner, href: '/reisplanner' },
      { label: translations.footer.populaireRoutes, href: '/#inspiratie' },
      { label: translations.footer.prijzen, href: '/prijzen' },
    ],
  },
  {
    id: 'bedrijf',
    label: translations.footer.bedrijf,
    links: [
      { label: translations.footer.overOns, href: '/over-ons' },
      { label: translations.footer.faq, href: '/faq' },
      { label: translations.footer.contact, href: '/contact' },
    ],
  },
  {
    id: 'juridisch',
    label: translations.footer.juridisch,
    links: [
      { label: translations.footer.privacyverklaring, href: '/privacyverklaring' },
      { label: translations.footer.algemeneVoorwaarden, href: '/algemene-voorwaarden' },
      { label: translations.footer.cookieverklaring, href: '/cookieverklaring' },
    ],
  },
];

export default async function Footer() {
  const year = await getCopyrightYear();
  const copyright = translations.footer.copyright.replace('{year}', String(year));

  return (
    <footer className="bg-navy text-sand/70">
      <div className="max-w-[1680px] mx-auto px-4 py-4 pb-14 lg:pb-3">
        <div className="grid gap-3 lg:grid-cols-[auto_1fr] lg:gap-6">
          {/* Left: logo in light chip + tagline */}
          <div>
            <Link
              href="/"
              className="inline-flex items-center justify-center bg-sand/10 rounded-lg p-2 touch-target tap-highlight-none"
            >
                <Image
                  src="/logo.png"
                  alt="RoadXplorer"
                  width={120}
                  height={32}
                  className="h-9 w-auto object-contain"
                  priority
                />
            </Link>
            <p className="mt-1 text-[11px] leading-snug">
              {translations.footer.tagline}
            </p>
          </div>

          {/* Right: 3 link columns, each in its own nav */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            {FOOTER_COLUMNS.map((col) => (
              <nav key={col.id} aria-label={col.label}>
                <h3 className="text-[11px] font-extrabold tracking-wider text-gold uppercase mb-1">
                  {col.label}
                </h3>
                <ul className="space-y-0.5" role="list">
                  {col.links.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className="text-[11px] font-medium hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold tap-highlight-none py-0.5 block"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>

        {/* Divider */}
        <hr className="my-3 border-t border-sand/10" aria-hidden="true" />

        {/* Bottom bar */}
        <div className="flex flex-col sm:flex-row justify-between items-center gap-2 text-xs">
          <p>{copyright}</p>
        </div>
      </div>
    </footer>
  );
}
