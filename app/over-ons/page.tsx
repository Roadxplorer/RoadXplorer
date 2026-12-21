import type { Metadata } from 'next';
import Image from 'next/image';
import type { ComponentType } from 'react';
import { Van, Users2, Compass, ShieldCheck } from 'lucide-react';
import PageHero from '@/app/components/PageHero';
import ValueCard from '@/app/components/ValueCard';
import StepList from '@/app/components/StepList';
import TeamMember from '@/app/components/TeamMember';
import StatBlock from '@/app/components/StatBlock';
import Footer from '@/app/components/Footer';
import Button from '@/app/components/Button';
import { OVER_ONS_CONTENT } from './over-ons-data';
import { translations } from '@/lib/translations';

export const metadata: Metadata = {
  title: 'Over RoadXplorer | RoadXplorer',
  description: 'Over RoadXplorer, de AI-reisplanner voor camper, caravan en auto. Lees ons verhaal, missie, waarden en ontdek hoe ReX werkt.',
  openGraph: {
    title: 'Over RoadXplorer | RoadXplorer',
    description: 'Over RoadXplorer, de AI-reisplanner voor camper, caravan en auto.',
    type: 'website',
    url: 'https://roadxplorer.com/over-ons',
    images: [{ url: 'https://roadxplorer.com/logo.png' }],
  },
};

const organizationJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: 'RoadXplorer',
  url: 'https://roadxplorer.com',
  logo: 'https://roadxplorer.com/logo.png',
  email: 'contact@roadxplorer.com',
  description: 'AI-reisplanner voor camper, caravan en auto.',
};

const ICONS: Record<string, ComponentType<{ className?: string }>> = {
  Van,
  Users2,
  Compass,
  ShieldCheck,
};

export default function OverOnsPage() {
  const {
    hero,
    verhaal,
    missie,
    waarden,
    stappen,
    transparantie,
    cijfers,
    team,
    contact,
    cta,
  } = OVER_ONS_CONTENT;

  const showStats = cijfers.length > 0;

  return (
    <main className="max-w-3xl mx-auto px-4 py-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(organizationJsonLd).replace(/</g, '\\u003c'),
        }}
      />

      <PageHero title={hero.title} intro={hero.intro} tagline={hero.tagline} />

      <section className="my-16">
        <h2 className="text-2xl font-bold text-navy mb-8">{verhaal.title}</h2>
        <div className="grid lg:grid-cols-2 gap-8 items-start">
          <div className="space-y-6">
            {verhaal.paragraphs.map((p, i) => (
              <p key={i} className="text-gray-700 leading-relaxed">
                {p}
              </p>
            ))}
          </div>
          <div>
            <Image
              src="/globe.svg"
              alt="Placeholder afbeelding voor ons verhaal"
              width={400}
              height={300}
              className="rounded-2xl border border-gray-200 bg-sand object-cover"
            />
          </div>
        </div>
      </section>

      <section className="bg-sand py-16">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold text-navy mb-8 text-center">Missie</h2>
          <p className="text-gray-700 leading-relaxed text-center mb-12 max-w-xl mx-auto">
            {missie}
          </p>
          <h2 className="text-2xl font-bold text-navy mb-8 text-center">Waarden</h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {waarden.map((w, i) => (
              <ValueCard
                key={i}
                title={w.title}
                text={w.text}
                icon={ICONS[w.icon]}
              />
            ))}
          </div>
        </div>
      </section>

      <section className="my-16">
        <h2 className="text-2xl font-bold text-navy mb-8">Zo werkt ReX</h2>
        <StepList steps={stappen} />
      </section>

      <section className="my-16">
        <h2 className="text-2xl font-bold text-navy mb-4">Transparantie over AI</h2>
        <p className="text-gray-700 leading-relaxed">{transparantie}</p>
      </section>

      {showStats && (
        <section className="my-16">
          <h2 className="text-2xl font-bold text-navy mb-8">Cijfers</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {cijfers.map((stat, i) => (
              <StatBlock key={i} stat={stat} />
            ))}
          </div>
        </section>
      )}

      <section className="my-16">
        <h2 className="text-2xl font-bold text-navy mb-8">Team</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {team.map((member) => (
            <TeamMember key={member.id} member={member} />
          ))}
        </div>
      </section>

      <section className="my-16">
        <h2 className="text-2xl font-bold text-navy mb-4">Contact en pers</h2>
        <p className="text-gray-700 leading-relaxed mb-2">
          Vragen, samenwerking of persaanvragen? Mail ons op{' '}
          <a href="mailto:info@roadxplorer.com" className="underline hover:text-teal transition">
            info@roadxplorer.com
          </a>{' '}
          of gebruik het{' '}
          <a href={contact.contactForm} className="underline hover:text-teal transition">
            contactformulier
          </a>
          .
        </p>
      </section>

      <section className="bg-navy text-white py-16 px-4 sm:px-6 lg:px-8 text-center rounded-2xl">
        <h2 className="text-2xl sm:text-3xl font-bold mb-6">{cta.title}</h2>
        <div className="flex flex-col sm:flex-row justify-center gap-4">
          <Button variant="primary" size="lg" href="/reisplanner?start=1">
            {translations.cta.planWithRex}
          </Button>
          <Button
            variant="tertiary"
            href="/#inspiratie"
            withArrow={false}
          >
            {translations.nav.populaireRoutes}
          </Button>
        </div>
      </section>

      <Footer />
    </main>
  );
}
