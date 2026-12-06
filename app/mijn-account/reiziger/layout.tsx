'use client';

import React from 'react';
import AccountSidebar from '../components/account-sidebar';

export default function ReizigerLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-[calc(100vh-65px)] w-full bg-sand font-sans text-navy">
      <style jsx global>{`
        @import url('https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
        .font-handwriting { font-family: 'Caveat', cursive; }
        body { font-family: 'Plus Jakarta Sans', sans-serif; }
      `}</style>

      <AccountSidebar role="reiziger" />

      <div className="flex-1 flex flex-col min-w-0">
        <main className="p-3 sm:p-4 lg:px-5 xl:px-6 overflow-y-auto flex-1 max-w-[2200px] w-full">
          {children}
        </main>
      </div>

    </div>
  );
}
