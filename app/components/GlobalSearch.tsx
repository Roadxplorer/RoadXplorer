'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { searchIndex, SearchResult, SearchIndex } from '../lib/search-index.ts';
import { Search, X, MapPin, FileText, BookOpen } from 'lucide-react';
import Button from '@/app/components/Button';

export default function GlobalSearch() {
  const [index, setIndex] = useState<SearchIndex | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!index) {
      fetch('/search-index.json')
        .then((res) => res.json())
        .then((data: SearchIndex) => setIndex(data))
        .catch((err) => {
          console.warn('Could not load search index:', err);
          setIndex({ version: 1, generatedAt: '', pages: [], faq: [], reizen: [] });
        });
    }
  }, [index]);

  const open = useCallback(() => {
    setIsOpen(true);
  }, []);

  const close = useCallback(() => {
    setIsOpen(false);
    setQuery('');
    setSelectedIndex(-1);
  }, []);

  useEffect(() => {
    const onOpen = () => open();
    window.addEventListener('open-command-palette', onOpen);
    return () => window.removeEventListener('open-command-palette', onOpen);
  }, [open]);

  const filtered = useMemo(() => {
    if (!index || !query.trim()) return [];
    return searchIndex(index, query).slice(0, 20);
  }, [index, query]);

  // Clamp selectedIndex when filtered changes
  const clampedSelectedIndex = filtered.length === 0 ? -1 : Math.min(selectedIndex, filtered.length - 1);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (isOpen) close();
        else open();
        return;
      }
      if (!isOpen) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        close();
        return;
      }

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((i) => (filtered.length ? (i + 1) % filtered.length : -1));
        return;
      }

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((i) => (filtered.length ? (i - 1 + filtered.length) % filtered.length : -1));
        return;
      }

      if (e.key === 'Enter') {
        e.preventDefault();
        const result = filtered[clampedSelectedIndex];
        if (result) {
          window.location.href = result.url;
          close();
        }
      }
    };

    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, filtered, clampedSelectedIndex, open, close]);

  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  const groupedResults = useMemo(() => {
    const groups: Record<string, SearchResult[]> = { reizen: [], faq: [], page: [] };
    for (const r of filtered) {
      if (groups[r.type]) groups[r.type].push(r);
    }
    return groups;
  }, [filtered]);

  const groupLabels: Record<string, string> = {
    reizen: 'Reizen',
    faq: 'Veelgestelde vragen',
    page: "Pagina's",
  };
  const groupIcons: Record<string, React.ComponentType<{ className?: string }>> = {
    reizen: MapPin,
    faq: BookOpen,
    page: FileText,
  };

  if (!isOpen) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-[10000] bg-black/60 backdrop-blur-sm"
        onClick={close}
        aria-hidden="true"
      />
      <div
        className="fixed top-1/2 left-1/2 z-[10001] -translate-x-1/2 -translate-y-1/2 w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden flex flex-col max-h-[80vh]"
        role="dialog"
        aria-modal="true"
        aria-label="Zoeken"
      >
        <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-100 bg-white">
          <Search className="w-4 h-4 text-gray-400" />
          <input
            ref={inputRef}
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Zoek over RoadXplorer…"
            className="flex-1 text-sm outline-none text-[#0B2735] placeholder-sand/60"
            aria-label="Zoekquery"
          />
          <button onClick={close} className="p-1 text-gray-400 hover:text-navy" aria-label="Sluiten">
            <X className="w-4 h-4" />
          </button>
          <kbd className="bg-[#F0F7F8] rounded px-1.5 py-0.5 text-[10px] font-black text-[#0B2735]">⌘K</kbd>
        </div>

        <div className="flex-1 overflow-y-auto p-2" aria-live="polite">
          {query.trim() === '' ? (
            <div className="px-4 py-3 text-xs text-gray-400 text-center">
              Typ om te zoeken over RoadXplorer
            </div>
          ) : filtered.length === 0 ? (
            <div className="px-6 py-12 text-center space-y-3">
              <p className="text-sm text-navy/80">Geen resultaten gevonden voor <strong className="text-gold">{query}</strong></p>
              <Button variant="primary" href="/reisplanner?start=1" className="mx-auto">
                Plan met ReX
              </Button>
            </div>
          ) : (
            <>
              {(['reizen', 'faq', 'page'] as const).map((groupKey) => {
                const group = groupedResults[groupKey];
                if (!group.length) return null;
                const Icon = groupIcons[groupKey];
                return (
                  <section key={groupKey} className="px-3 mb-1">
                    <h3 className="text-[10px] font-extrabold tracking-wider text-gold uppercase mb-1 px-2">
                      {groupLabels[groupKey]}
                    </h3>
                    <div className="space-y-0.5" role="listbox" aria-label={groupLabels[groupKey]}>
                      {group.map((result) => {
                        const globalIdx = filtered.indexOf(result);
                        const isSelected = globalIdx === clampedSelectedIndex;
                        return (
                          <button
                            key={result.id}
                            onClick={() => { window.location.href = result.url; close(); }}
                            className={`w-full flex items-start gap-3 px-3 py-2.5 rounded-xl text-left transition ${isSelected ? 'bg-sand/50' : ''}`}
                            role="option"
                            aria-selected={isSelected}
                          >
                            <Icon className="w-3 h-3 mt-1 shrink-0 text-[#0B2735] flex-shrink-0" />
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-bold text-[#0B2735] truncate">{result.title}</p>
                              <p className="text-[10px] text-gray-500 truncate mt-0.5">
                                {result.snippet || ''}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </>
          )}
        </div>

        <div className="px-3 py-2 border-t border-gray-100 text-[10px] text-gray-400 text-center">
          Esc sluit · ↑↓ navigeert · Enter opent
        </div>
      </div>
    </>
  );
}
