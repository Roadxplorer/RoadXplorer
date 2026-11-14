'use client';

import Link from 'next/link';
import { Search, Heart } from 'lucide-react';

export default function Navbar() {
  return (
    <header className="bg-white border-b border-gray-200 sticky top-0 z-40 shadow-sm">
      <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
        <div className="flex items-center space-x-10">
          <Link href="/" className="flex items-center space-x-2">
            <span className="text-2xl font-black tracking-tight text-[#0B2735]">
              Road<span className="text-[#0B7A7B]">X</span>plorer
            </span>
          </Link>
          <nav className="hidden md:flex items-center space-x-6 text-xs font-semibold text-[#0B2735]">
            <Link href="/" className="hover:text-[#0B7A7B] transition">Home</Link>
            <Link href="/voertuigen" className="text-[#0B7A7B] font-bold">Voertuigen</Link>
            <Link href="/reisplanner" className="hover:text-[#0B7A7B] transition">Reisplanner ReX</Link>
            <Link href="/campings" className="hover:text-[#0B7A7B] transition">Campings</Link>
            <Link href="/uitrusting" className="hover:text-[#0B7A7B] transition">Uitrusting</Link>
            <Link href="/inspiratie" className="hover:text-[#0B7A7B] transition">Inspiratie</Link>
            <Link href="/over-ons" className="hover:text-[#0B7A7B] transition">Over ons</Link>
          </nav>
        </div>

        <div className="flex items-center space-x-4">
          <button className="p-2 text-gray-600 hover:text-[#0B2735] transition">
            <Search className="w-4 h-4" />
          </button>
          <button className="p-2 text-gray-600 hover:text-red-500 transition">
            <Heart className="w-4 h-4" />
          </button>
          <Link href="/inloggen" className="text-xs font-bold text-[#0B2735] px-3 py-2 hover:text-[#0B7A7B] transition">
            Inloggen
          </Link>
          <Link href="/aanmelden" className="bg-[#D6A23A] hover:bg-[#bf8f30] text-[#0B2735] font-extrabold text-xs px-4 py-2.5 rounded-xl transition shadow-sm">
            Aanmelden
          </Link>
          <div className="flex items-center space-x-1 text-xs font-semibold text-gray-600 pl-2 border-l border-gray-200 cursor-pointer">
            <span>NL</span>
            <span className="text-[10px]">▼</span>
          </div>
        </div>
      </div>
    </header>
  );
}