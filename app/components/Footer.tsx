'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { translations } from '@/lib/translations';

const LINK_GROUPS = [
  {
    id: 'product',
    title: translations.footer.groups.product.title,
    links: [
      { label: translations.footer.groups.product.links.reisplanner, href: '/reisplanner?start=1' },
      { label: translations.footer.groups.product.links.populaireRoutes, href: '/#inspiratie' },
    ],
  },
  {
    id: 'bedrijf',
    title: translations.footer.groups.bedrijf.title,
    links: [
      { label: translations.footer.groups.bedrijf.links.overOns, href: '/over-ons' },
      { label: translations.footer.groups.bedrijf.links.faq, href: '/faq' },
      { label: translations.footer.groups.bedrijf.links.contact, href: '/contact' },
    ],
  },
  {
    id: 'juridisch',
    title: translations.footer.groups.juridisch.title,
    links: [
      { label: translations.footer.groups.juridisch.links.privacy, href: '/privacyverklaring' },
    ],
  },
];

export default function Footer() {
  const pathname = usePathname();
  const year = new Date().getFullYear();
  const copyright = translations.footer.copyright.replace('{year}', String(year));

  const isActive = (href: string) => {
    const path = href.split(/[?#]/)[0];
    return pathname === path;
  };

  return (
    <footer className="bg-navy text-sand">
      <div className="max-w-[1680px] mx-auto px-4 sm:px-8 lg:px-12 xl:px-16 py-10 lg:py-14 pb-24 lg:pb-14">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_2fr] gap-10 lg:gap-16 items-start">
          {/* Merkblok */}
          <div>
            <div className="inline-flex bg-white rounded-xl p-2.5 shrink-0">
              <img
                src="/logo.png"
                alt="RoadXplorer"
                className="h-9 sm:h-10 w-auto object-contain"
              />
            </div>
            <p className="mt-4 text-[13px] text-sand/70 leading-relaxed">
              {translations.footer.tagline}
            </p>
          </div>
          {/* Linkkolommen */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-8">
            {LINK_GROUPS.map((group) => (
              <nav key={group.id} aria-label={group.title}>
                <h3 className="text-xs font-bold uppercase tracking-wider text-gold mb-6">
                  {group.title}
                </h3>
                <ul className="space-y-2">
                  {group.links.map((link) => {
                    const active = isActive(link.href);
                    return (
                      <li key={link.href}>
                        <Link
                          href={link.href}
                          className={`block touch-target p-2 text-[13px] leading-none text-sand/70 hover:text-sand focus-visible:text-gold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold transition-colors ${active ? 'text-gold font-semibold' : ''}`}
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

        {/* Scheidingslijn + onderbalk */}
        <div className="mt-10 pt-8 border-t border-sand/20 flex flex-col sm:flex-row justify-between gap-2 text-[13px] text-sand/70">
          <p>{copyright}</p>
        </div>
      </div>
    </footer>
  );
}
