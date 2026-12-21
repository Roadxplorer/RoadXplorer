import type { Metadata } from 'next';
import Link from 'next/link';
import { Mail, HelpCircle, Handshake } from 'lucide-react';
import ContactCard from '@/app/components/ContactCard';
import CopyEmailButton from './CopyEmailButton';
import Button from '@/app/components/Button';
import { translations } from '@/lib/translations';

export const metadata: Metadata = {
  title: 'Contact | RoadXplorer',
  description: 'Neem contact op met RoadXplorer voor vragen, ideeën of samenwerking.',
};

export default function ContactPage() {
  return (
    <main className="max-w-3xl mx-auto px-4 py-12">
      <section className="bg-navy text-white py-8 sm:py-12 px-4 sm:px-6 lg:px-8 text-center rounded-2xl mb-12">
        <h1 className="text-3xl sm:text-4xl font-extrabold mb-4">{translations.contact.title}</h1>
        <p className="text-lg sm:text-xl max-w-2xl mx-auto text-sand/90">{translations.contact.intro}</p>
      </section>

      <section className="bg-sand py-8 sm:py-12 px-4 sm:px-6 lg:px-8 rounded-2xl mb-8">
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
          <ContactCard
            icon={Mail}
            title={translations.contact.mailUsTitle}
            description={
              <>
                {translations.contact.mailUsText}{' '}
                <a href="mailto:info@roadxplorer.com" className="underline hover:text-teal transition">
                  info@roadxplorer.com
                </a>
              </>
            }
            action={
              <CopyEmailButton email="info@roadxplorer.com" />
            }
          />
          <ContactCard
            icon={HelpCircle}
            title={translations.contact.faqTitle}
            description={translations.contact.faqText}
            action={
              <Link
                href="/faq"
                className="inline-flex items-center gap-1 text-teal hover:text-teal/80 underline underline-offset-4"
              >
                {translations.contact.faqAction}
                <span>&rarr;</span>
              </Link>
            }
          />
          <ContactCard
            icon={Handshake}
            title={translations.contact.collaborationTitle}
            description={
              <>
                {translations.contact.collaborationText}{' '}
                <a
                  href="mailto:info@roadxplorer.com?subject=Samenwerking"
                  className="underline hover:text-teal transition"
                >
                  info@roadxplorer.com
                </a>
              </>
            }
          />
        </div>
      </section>

      <p className="text-center text-sm text-gray-500 mb-8">{translations.contact.responseTime}</p>

      <div className="bg-gray-100 rounded-xl p-6 sm:p-8 text-navy text-sm sm:text-base leading-relaxed mb-12">
        {translations.contact.tip}
      </div>

      <section className="bg-navy text-white py-8 sm:py-12 px-4 sm:px-6 lg:px-8 text-center rounded-2xl">
        <Button variant="primary" size="lg" href="/reisplanner?start=1">
          {translations.cta.planWithRex}
        </Button>
      </section>
    </main>
  );
}
