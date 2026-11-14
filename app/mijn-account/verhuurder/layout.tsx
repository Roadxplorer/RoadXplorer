'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { 
  LayoutDashboard, 
  Car, 
  Calendar, 
  FileText, 
  DollarSign, 
  Star, 
  BarChart2, 
  MessageSquare, 
  User, 
  HelpCircle 
} from 'lucide-react';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || 'JOUW_SUPABASE_URL',
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'JOUW_SUPABASE_ANON_KEY'
);

const verhuurderNavItems = [
  { href: '/mijn-account/verhuurder/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/mijn-account/verhuurder/mijn-voertuigen', label: 'Mijn voertuigen', icon: Car },
  { href: '/mijn-account/verhuurder/beschikbaarheid', label: 'Beschikbaarheid', icon: Calendar },
  { href: '/mijn-account/verhuurder/boekingen', label: 'Boekingen', icon: FileText },
  { href: '/mijn-account/verhuurder/min-verhuur', label: 'Mijn verhuur', icon: Car },
  { href: '/mijn-account/verhuurder/financien', label: 'Financiën', icon: DollarSign },
  { href: '/mijn-account/verhuurder/reviews', label: 'Reviews', icon: Star },
  { href: '/mijn-account/verhuurder/statistieken', label: 'Statistieken', icon: BarChart2 },
  { href: '/mijn-account/verhuurder/berichten', label: 'Berichten', icon: MessageSquare },
  { href: '/mijn-account/verhuurder/verhuurder-profiel', label: 'Verhuurder profiel', icon: User },
  { href: '/mijn-account/verhuurder/help-support', label: 'Help & support', icon: HelpCircle },
];

export default function VerhuurderLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [currentUser, setCurrentUser] = useState<any>(null);

  useEffect(() => {
    async function getUser() {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) setCurrentUser(session.user);
    }
    getUser();
  }, []);

  const userName = currentUser?.user_metadata?.full_name || currentUser?.email?.split('@')[0] || 'Jan de Vries';

  return (
    <div className="min-h-screen bg-sand text-navy font-sans flex relative m-0 p-0 w-full">
      <style jsx global>{`
        @import url('https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
        .font-handwriting { font-family: 'Caveat', cursive; }
        body { font-family: 'Plus Jakarta Sans', sans-serif; margin: 0; padding: 0; }
      `}</style>

      {/* VASTE LINKER ZIJBALK VOOR VERHUURDER */}
      <aside className="w-64 bg-navy text-white hidden lg:flex flex-col justify-between shrink-0 border-r border-navy/25 z-30 m-0">
        <div>
          <div className="p-5 border-b border-white/10 flex items-center space-x-3">
            <div className="w-10 h-10 rounded-full bg-cover bg-center border border-teal" style={{ backgroundImage: `url('/homepage background.webp')` }} />
            <div>
              <h4 className="font-extrabold text-xs text-white">{userName}</h4>
              <p className="text-[10px] text-gray-400">RoadXplorer Verhuurder</p>
              <div className="flex items-center text-[10px] text-teal mt-0.5">
                <Star className="w-3 h-3 fill-teal mr-1" />
                <span>4.8 (Verhuurder score)</span>
              </div>
            </div>
          </div>

          <div className="p-3 border-b border-white/10">
            <span className="text-[10px] uppercase font-bold text-gray-400 block mb-1.5 px-1 tracking-wider">Modus selecteren</span>
            <div className="flex items-center bg-slate-950 p-1 rounded-2xl border border-white/10 text-xs">
              <Link href="/mijn-account/reiziger/mijn-reis" className="flex-1 py-1.5 rounded-xl font-bold text-gray-300 hover:text-white text-center transition">
                Reiziger
              </Link>
              <span className="flex-1 py-1.5 rounded-xl font-bold bg-teal text-white shadow-sm text-center">
                Verhuurder
              </span>
            </div>
          </div>

          <nav className="p-3 space-y-1 text-xs font-medium">
            {verhuurderNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link 
                  key={item.href} 
                  href={item.href} 
                  className={`w-full flex items-center space-x-2.5 px-3 py-2 rounded-xl transition ${isActive ? 'bg-teal/20 text-teal font-bold border border-teal/40' : 'text-gray-300 hover:bg-white/5 hover:text-white'}`}
                >
                  <Icon className="w-4 h-4 text-teal" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-white/10 space-y-3 bg-slate-950/50">
          <p className="font-handwriting text-teal text-xs tracking-wide">Deel je passie, verdien onderweg ♡</p>
          <Link href="/" className="block text-[11px] text-gray-400 hover:text-white transition underline">
            &larr; Terug naar RoadXplorer
          </Link>
        </div>
      </aside>

      {/* HOOFDDEEL ZONDER EXTRA PADDING (p-0 i.p.v. p-6) */}
      <div className="flex-1 flex flex-col min-w-0 m-0 p-0">
        <main className="p-0 m-0 space-y-0 overflow-y-auto flex-1 w-full">
          {children}
        </main>
      </div>
    </div>
  );
}