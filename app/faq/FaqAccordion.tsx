'use client';

import React, { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { FAQ_CATEGORIES, FAQ_ITEMS, type FaqCategoryFilter } from './faq-data';

export default function FaqAccordion() {
  const [activeCategory, setActiveCategory] = useState<FaqCategoryFilter>('alle');
  const [openId, setOpenId] = useState<string | null>(null);

  const filtered = activeCategory === 'alle' ? FAQ_ITEMS : FAQ_ITEMS.filter((item) => item.category === activeCategory);

  return (
    <div>
      <div className="flex flex-wrap justify-center gap-2 mb-8" role="group" aria-label="FAQ-categorieën">
        {FAQ_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => { setActiveCategory(cat.id); setOpenId(null); }}
            aria-pressed={activeCategory === cat.id}
            className={`px-4 py-2 rounded-full text-xs font-bold transition cursor-pointer touch-target tap-highlight-none ${
              activeCategory === cat.id
                ? 'bg-navy text-white shadow-sm'
                : 'bg-white text-gray-600 border border-gray-200 hover:border-teal hover:text-navy'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {filtered.map((item) => {
          const open = openId === item.id;
          return (
            <div key={item.id} className="rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden">
              <button
                type="button"
                onClick={() => setOpenId(open ? null : item.id)}
                aria-expanded={open}
                className="w-full flex items-center justify-between gap-3 px-4 sm:px-5 py-4 text-left text-navy hover:text-[#0B7A7B] transition cursor-pointer touch-target tap-highlight-none"
              >
                <span className="text-sm font-bold">{item.question}</span>
                <ChevronRight className={`w-4 h-4 shrink-0 text-gold transition-transform ${open ? 'rotate-90' : ''}`} />
              </button>
              {open && (
                <div className="px-4 sm:px-5 pb-4 text-sm text-gray-600 leading-relaxed">
                  <p>{item.answer}</p>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
