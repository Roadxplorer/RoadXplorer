'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart2,
  Backpack,
  Calendar,
  Camera,
  Car,
  Caravan,
  ChevronsLeft,
  ChevronsRight,
  Compass,
  DollarSign,
  FileText,
  Heart,
  HelpCircle,
  LayoutDashboard,
  Map,
  MapPin,
  MessageSquare,
  Sparkles,
  Star,
  Tent,
  User,
  type LucideIcon,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';

type AccountRole = 'reiziger' | 'verhuurder';

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

const navItems: Record<AccountRole, NavItem[]> = {
  reiziger: [
    { href: '/mijn-account/reiziger/mijn-reis', label: 'Mijn Reis', icon: Map },
    { href: '/reisplanner?chat=true', label: 'ReX Wizard', icon: Sparkles },
    { href: '/mijn-account/reiziger/mijn-voertuig', label: 'Mijn Voertuig', icon: Car },
    { href: '/mijn-account/reiziger/mijn-route', label: 'Mijn Route', icon: MapPin },
    { href: '/mijn-account/reiziger/mijn-campings', label: 'Mijn Campings', icon: Tent },
    { href: '/mijn-account/reiziger/mijn-uitrusting', label: 'Mijn Uitrusting', icon: Backpack },
    { href: '/mijn-account/reiziger/mijn-boekingen', label: 'Mijn Boekingen', icon: Calendar },
    { href: '/mijn-account/reiziger/berichten', label: 'Berichten', icon: MessageSquare },
    { href: '/mijn-account/reiziger/mijn-reisverhaal', label: 'Mijn Reisverhaal', icon: Camera },
    { href: '/mijn-account/reiziger/favorieten', label: 'Favorieten', icon: Heart },
  ],
  verhuurder: [
    { href: '/mijn-account/verhuurder/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { href: '/mijn-account/verhuurder/mijn-voertuigen', label: 'Mijn voertuigen', icon: Car },
    { href: '/mijn-account/verhuurder/beschikbaarheid', label: 'Beschikbaarheid', icon: Calendar },
    { href: '/mijn-account/verhuurder/boekingen', label: 'Boekingen', icon: FileText },
    { href: '/mijn-account/verhuurder/mijn-verhuur', label: 'Mijn verhuur', icon: Car },
    { href: '/mijn-account/verhuurder/financien', label: 'Financiën', icon: DollarSign },
    { href: '/mijn-account/verhuurder/reviews', label: 'Reviews', icon: Star },
    { href: '/mijn-account/verhuurder/statistieken', label: 'Statistieken', icon: BarChart2 },
    { href: '/mijn-account/verhuurder/berichten', label: 'Berichten', icon: MessageSquare },
    { href: '/mijn-account/verhuurder/verhuurder-profiel', label: 'Verhuurder profiel', icon: User },
    { href: '/mijn-account/verhuurder/help-support', label: 'Help & support', icon: HelpCircle },
  ],
};

interface AccountSidebarProps {
  role: AccountRole;
}

export default function AccountSidebar({ role }: AccountSidebarProps) {
  const pathname = usePathname();
  const [userName, setUserName] = useState('RoadXplorer');
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem('rx_sidebar_collapsed') === '1');
    } catch {
      /* ignore */
    }
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('rx_sidebar_collapsed', next ? '1' : '0');
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  useEffect(() => {
    let active = true;

    async function loadUserName() {
      const { data, error } = await supabase.auth.getSession();
      if (error) {
        console.error('Kon de accountnaam voor het menu niet ophalen:', error);
        return;
      }

      const user = data.session?.user;
      if (!active || !user) return;

      setUserName(
        user.user_metadata?.full_name ||
        user.user_metadata?.name ||
        user.email?.split('@')[0] ||
        'RoadXplorer'
      );
    }

    void loadUserName();
    return () => {
      active = false;
    };
  }, []);

  return (
    <aside
      className={`relative hidden shrink-0 flex-col justify-between overflow-hidden border-r border-white/10 bg-gradient-to-b from-[#0E3546] via-[#0A2432] to-[#061923] text-white transition-[width] duration-200 lg:flex ${
        collapsed ? 'w-[76px]' : 'w-52'
      }`}
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#E9C16F]/60 to-transparent" />
      <div aria-hidden="true" className="pointer-events-none absolute -top-24 left-1/2 h-48 w-48 -translate-x-1/2 rounded-full bg-[#0B7A7B]/30 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-16 left-1/2 h-44 w-44 -translate-x-1/2 rounded-full bg-[#D6A23A]/20 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute right-[-2.5rem] top-1/3 h-32 w-32 rounded-full bg-[#E9C16F]/10 blur-3xl" />
      <div className="relative z-10">
        <div className={`min-h-[92px] border-b border-white/10 ${collapsed ? 'p-3' : 'p-5'}`}>
          <div className={`flex items-center ${collapsed ? 'justify-center' : 'space-x-3'}`}>
            <div
              className="h-10 w-10 shrink-0 rounded-full border border-[#D6A23A]/60 bg-cover bg-center"
              style={{ backgroundImage: "url('/homepage background.webp')" }}
            />
            {!collapsed && (
              <div className="min-w-0">
                <h4 className="truncate text-xs font-extrabold text-white">{userName}</h4>
                <p className="text-[10px] text-gray-400">
                  RoadXplorer {role === 'verhuurder' ? 'Verhuurder' : 'Reiziger'}
                </p>
                <div className="mt-0.5 flex items-center text-[10px] text-teal">
                  {role === 'verhuurder' ? (
                    <>
                      <Star className="mr-1 h-3 w-3 fill-teal" />
                      <span>4.8 (Verhuurder score)</span>
                    </>
                  ) : (
                    <>
                      <Map className="mr-1 h-3 w-3" />
                      <span>Jouw reisprofiel</span>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="px-2 pb-1 pt-2">
          <button
            type="button"
            onClick={toggleCollapsed}
            title={collapsed ? 'Menu uitklappen' : 'Menu inklappen'}
            aria-label={collapsed ? 'Menu uitklappen' : 'Menu inklappen'}
            className={`flex w-full items-center rounded-lg py-1.5 text-[10px] font-bold text-gray-400 transition hover:bg-white/10 hover:text-white ${
              collapsed ? 'justify-center' : 'justify-end gap-1 px-2'
            }`}
          >
            {collapsed ? (
              <ChevronsRight className="h-4 w-4" />
            ) : (
              <>
                <span>Inklappen</span>
                <ChevronsLeft className="h-4 w-4" />
              </>
            )}
          </button>
        </div>

        <div className={`min-h-[76px] border-b border-white/10 ${collapsed ? 'p-2' : 'p-3'}`}>
          {!collapsed && (
            <span className="mb-1.5 block px-1 text-[10px] font-bold uppercase tracking-wider text-gray-400">
              Modus selecteren
            </span>
          )}
          <div className={`flex items-center rounded-2xl border border-[#D6A23A]/50 bg-gradient-to-r from-black/25 via-[#D6A23A]/20 to-black/25 p-1.5 text-[11px] shadow-inner backdrop-blur-sm ${collapsed ? 'flex flex-col gap-1' : ''}`}>
            {(['reiziger', 'verhuurder'] as const).map((targetRole) => {
              const isActive = role === targetRole;
              const label = targetRole === 'reiziger' ? 'Reiziger' : 'Verhuurder';
              const icoon = targetRole === 'reiziger' ? <Compass className="h-4 w-4 shrink-0" /> : <Caravan className="h-4 w-4 shrink-0" />;
              const className = `flex-1 rounded-2xl py-2.5 px-2 text-center font-bold transition flex items-center justify-center gap-1 min-w-0 ${
                isActive
                  ? targetRole === 'reiziger'
                    ? 'bg-gradient-to-br from-[#55D8CE] to-[#0B7A7B] text-white shadow-lg shadow-[#0B7A7B]/30'
                    : 'bg-gradient-to-br from-[#E9C16F] to-[#D6A637] text-[#0B2735] shadow-lg shadow-[#D6A637]/30'
                  : 'bg-white/5 text-gray-400 hover:bg-white/10 hover:text-white'
              }`;

              return isActive ? (
                <span key={targetRole} aria-current="page" className={className} title={label}>
                  {collapsed ? icoon : <>{icoon}<span className="truncate">{label}</span></>}
                </span>
              ) : (
                <Link
                  key={targetRole}
                  href={`/mijn-account/${targetRole}/${targetRole === 'reiziger' ? 'mijn-reis' : 'dashboard'}`}
                  className={className}
                  title={label}
                >
                  {collapsed ? icoon : <>{icoon}<span className="truncate">{label}</span></>}
                </Link>
              );
            })}
          </div>
        </div>

        <nav className={`space-y-1 text-xs font-medium ${collapsed ? 'p-2' : 'p-3'}`}>
          {navItems[role].map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);

            return (
              <Link
                key={item.href}
                href={item.href}
                title={item.label}
                aria-current={isActive ? 'page' : undefined}
                className={`flex items-center rounded-xl border transition ${
                  collapsed ? 'justify-center px-2 py-2.5' : 'space-x-2.5 px-3 py-2'
                } ${
                  isActive
                    ? 'border-teal/40 bg-teal/20 font-bold text-teal'
                    : 'border-transparent text-gray-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0 text-teal" />
                {!collapsed && <span>{item.label}</span>}
              </Link>
            );
          })}
        </nav>
      </div>

      {!collapsed && (
        <div className="relative z-10 space-y-3 border-t border-white/10 bg-black/20 p-4">
          <p className="font-handwriting text-xs tracking-wide text-teal">
            {role === 'verhuurder' ? 'Deel je passie, verdien onderweg ♡' : 'Plan je reis, ontdek meer ♡'}
          </p>
          <Link href="/" className="block text-[11px] text-gray-400 underline transition hover:text-white">
            &larr; Terug naar RoadXplorer
          </Link>
        </div>
      )}
    </aside>
  );
}
