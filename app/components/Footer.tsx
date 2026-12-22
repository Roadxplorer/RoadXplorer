'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { translations } from '@/lib/translations';

type FooterLink = { label: string; href: string };

const FOOTER_COLUMNS: { id: string; label: string; links: FooterLink[] }[] = [
  {
    id: 'product',
    label: translations.footer.product,
    links: [
      { label: translations.footer.reisplanner, href: '/reisplanner' },
      { label: translations.footer.populaireRoutes, href: '/#inspiratie' },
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
    ],
  },
];

export default function Footer() {
  const pathname = usePathname();

  return (
    <footer className="bg-navy text-sand/70">
      <div className="max-w-[1680px] mx-auto px-4 py-12 pb-18 lg:pb-12">
        <div className="grid gap-8 lg:grid-cols-[auto_1fr] lg:gap-12">
          {/* Left: logo in light chip + tagline */}
          <div>
            <Link
              href="/"
              className="inline-flex items-center justify-center bg-sand/10 rounded-xl p-3 touch-target tap-highlight-none"
            >
              <img
                src="/logo.png"
                alt="RoadXplorer"
                className="h-10 w-auto object-contain"
              />
            </Link>
            <p className="mt-3 text-xs leading-relaxed">
              {translations.footer.tagline}
            </p>
          </div>

          {/* Right: 3 link columns, each in its own nav */}
          <div className="grid grid-cols-2 gap-6 lg:grid-cols-3">
            {FOOTER_COLUMNS.map((col) => (
              <nav key={col.id} aria-label={col.label}>
                <h3 className="text-xs font-extrabold tracking-wider text-gold uppercase mb-3">
                  {col.label}
                </h3>
                <ul className="space-y-2" role="list">
                  {col.links.map((link) => {
                    const isActive = pathname === link.href.replace('#', '');
                    return (
                      <li key={link.href}>
                        <Link
                          href={link.href}
                          className={`text-xs font-medium hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold touch-target tap-highlight-none py-1 block ${isActive ? 'text-white font-bold' : ''}`}
                          aria-current={isActive ? 'page' : undefined}
                        >
                          {link.label}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </nav>
            ))}
          </div>
        </div>

        {/* Divider */}
        <hr className="my-8 border-t border-sand/10" aria-hidden="true" />

        {/* Bottom bar */}
        <div className="flex flex-col sm:flex-row justify-between items-center gap-3 text-xs">
          <p>{translations.footer.copyright.replace('{year}', new Date().getFullYear().toString())}</p>
        </div>
      </div>
    </footer>
  );
}
