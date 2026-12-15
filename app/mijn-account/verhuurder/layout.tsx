'use client';

import React from 'react';
import AccountSidebar from '../components/account-sidebar';

export default function VerhuurderLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative m-0 flex min-h-[calc(100vh-65px)] w-full p-0 bg-sand font-sans text-navy">
      <style jsx global>{`
        @import url('https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
        .font-handwriting { font-family: 'Caveat', cursive; }
        body { font-family: 'Plus Jakarta Sans', sans-serif; margin: 0; padding: 0; }
      `}</style>

      <AccountSidebar role="verhuurder" />

      <div className="flex-1 flex flex-col min-w-0 m-0 p-0">
        <main className="p-0 m-0 space-y-0 overflow-y-auto flex-1 w-full">
          {children}
        </main>
      </div>
    </div>
  );
}