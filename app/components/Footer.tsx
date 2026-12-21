import Link from 'next/link';
import Button from '@/app/components/Button';
import { translations } from '@/lib/translations';

export default function Footer() {
  return (
    <footer className="border-t border-gray-200 bg-white py-10 mt-12">
      <div className="max-w-[1680px] mx-auto px-4 sm:px-8 lg:px-12 xl:px-16">
        <nav className="flex flex-col sm:flex-row justify-between gap-4 text-xs sm:text-sm font-medium text-navy">
          <Link href="/" className="hover:text-teal transition">
            Home
          </Link>
          <Link href="/#inspiratie" className="hover:text-teal transition">
            Populaire routes
          </Link>
          <Link href="/faq" className="hover:text-teal transition">
            FAQ
          </Link>
          <Link href="/over-ons" className="hover:text-teal transition">
            {translations.nav.overOns}
          </Link>
        </nav>
        <div className="mt-6 pt-6 border-t border-gray-100">
          <h4 className="text-xs font-bold text-navy mb-2">{translations.nav.contact}</h4>
          <Button
            variant="secondary"
            size="md"
            href="/contact"
            withArrow={false}
            className="w-full sm:w-auto"
          >
            {translations.nav.contact}
          </Button>
          <p className="text-[11px] text-gray-500 mt-2">
            <a href="mailto:info@roadxplorer.com" className="underline hover:text-teal transition">
              info@roadxplorer.com
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
