'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { 
  Map, 
  Car, 
  MapPin, 
  Tent, 
  Backpack, 
  Calendar, 
  Camera, 
  Heart, 
  HelpCircle,
  Sparkles
} from 'lucide-react';
import { supabase } from '@/lib/supabase';

const reizigerNavItems = [
  { href: '/mijn-account/reiziger/mijn-reis', label: 'Mijn Reis', icon: Map },
  { href: '/reisplanner?chat=true', label: 'ReX Wizard', icon: Sparkles },
  { href: '/mijn-account/reiziger/mijn-voertuig', label: 'Mijn Voertuig', icon: Car },
  { href: '/mijn-account/reiziger/mijn-route', label: 'Mijn Route', icon: MapPin },
  { href: '/mijn-account/reiziger/mijn-campings', label: 'Mijn Campings', icon: Tent },
  { href: '/mijn-account/reiziger/mijn-uitrusting', label: 'Mijn Uitrusting', icon: Backpack },
  { href: '/mijn-account/reiziger/mijn-boekingen', label: 'Mijn Boekingen', icon: Calendar },
  { href: '/mijn-account/reiziger/mijn-reisverhaal', label: 'Mijn Reisverhaal', icon: Camera },
  { href: '/mijn-account/reiziger/favorieten', label: 'Favorieten', icon: Heart },
];

export default function ReizigerLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [currentUser, setCurrentUser] = useState<any>(null);

  useEffect(() => {
    async function getUser() {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) setCurrentUser(session.user);
    }
    getUser();
  }, []);

  return (
    <div className="min-h-[calc(100vh-65px)] bg-[#F4F6F8] text-[#0B2735] font-sans flex relative">
      <style jsx global>{`
        @import url('https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
        .font-handwriting { font-family: 'Caveat', cursive; }
        body { font-family: 'Plus Jakarta Sans', sans-serif; }
      `}</style>

      {/* LINKER ZIJBALK CONFORM DE AFBEELDING */}
      <aside className="w-24 lg:w-28 bg-[#0E2931] text-white hidden md:flex flex-col justify-between shrink-0 border-r border-[#1B404B] z-30 select-none relative overflow-hidden">
        
        {/* Navigatieknoppen */}
        <div className="p-2 space-y-1 relative z-10">
          <nav className="space-y-1.5 text-center">
            {reizigerNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link 
                  key={item.href} 
                  href={item.href} 
                  className={`w-full flex flex-col items-center justify-center py-2.5 px-1 rounded-2xl transition ${
                    isActive 
                      ? 'bg-[#214954] text-white font-bold border border-[#346270] shadow-sm' 
                      : 'text-gray-300 hover:bg-white/5 hover:text-white font-medium'
                  }`}
                >
                  <Icon className={`w-5 h-5 mb-1 ${isActive ? 'text-teal-300' : 'text-gray-300'}`} />
                  <span className="text-[10px] lg:text-[11px] leading-tight text-center">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Onderkant van sidebar met handgeschreven quote & bergachtergrond */}
        <div className="relative p-3 z-10 mt-auto">
          {/* Subtiele bergwatermerk achtergrond onderin */}
          <div 
            className="absolute inset-0 bg-cover bg-bottom opacity-20 pointer-events-none mix-blend-screen"
            style={{ backgroundImage: `url('/homepage background.webp')` }}
          />
          
          <div className="relative z-10 text-center space-y-1">
            <p className="font-handwriting text-lg text-white/90 tracking-wide drop-shadow-sm leading-snug">
              Good<br />Trips<br />Happen<br />Here ♡
            </p>
          </div>
        </div>

      </aside>

      {/* HOOFD CONTENT INHOUD */}
      <div className="flex-1 flex flex-col min-w-0">
        <main className="p-3 sm:p-5 lg:p-6 overflow-y-auto flex-1 max-w-[1600px] w-full">
          {children}
        </main>
      </div>

    </div>
  );
}
