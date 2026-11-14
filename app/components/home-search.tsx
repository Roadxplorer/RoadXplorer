"use client";

import { useMemo, useState, type FormEvent, useRef, useEffect } from "react";
import { Van, Car, Tent, Backpack, MapPin } from "lucide-react";

type Camper = {
  id: string;
  name: string;
  city: string;
  sleeps: number;
  length: string;
  price: number;
  tag: string;
};

const CAMPERS: Camper[] = [
  {
    id: "lyseo",
    name: "Bürstner Lyseo",
    city: "Amsterdam",
    sleeps: 4,
    length: "7,4 m",
    price: 129,
    tag: "Gezin",
  },
  {
    id: "california",
    name: "VW Grand California",
    city: "Rotterdam",
    sleeps: 2,
    length: "6,0 m",
    price: 149,
    tag: "Compact",
  },
  {
    id: "twin",
    name: "Adria Twin Supreme",
    city: "Utrecht",
    sleeps: 3,
    length: "6,4 m",
    price: 119,
    tag: "Stel",
  },
  {
    id: "hymer",
    name: "Hymer B-MC I 600",
    city: "Groningen",
    sleeps: 4,
    length: "7,0 m",
    price: 159,
    tag: "Gezin",
  },
];

const POPULAIRE_LOCATIES = [
  "Amsterdam",
  "Rotterdam",
  "Utrecht",
  "Den Haag",
  "Eindhoven",
  "Groningen",
  "Arnhem",
  "Zwolle",
  "Maastricht",
  "Venlo",
  "Breda",
  "Nijmegen",
  "Tilburg",
  "Heel Nederland",
];

type Filters = {
  city: string;
  from: string;
  to: string;
  sleeps: string;
};

const EMPTY_FILTERS: Filters = {
  city: "",
  from: "",
  to: "",
  sleeps: "",
};

function formatDate(value: string) {
  if (!value) return "";
  return new Intl.DateTimeFormat("nl-NL", {
    day: "numeric",
    month: "short",
  }).format(new Date(`${value}T00:00:00`));
}

export function HomeSearch() {
  const [activeTab, setActiveTab] = useState<'campers' | 'caravans' | 'campings' | 'uitrusting'>('campers');
  const [draft, setDraft] = useState<Filters>(EMPTY_FILTERS);
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [requested, setRequested] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const wrapperRef = useRef<HTMLDivElement>(null);

  // Sluit suggesties bij klikken buiten de zoekbalk
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const gefilterdeLocaties = useMemo(() => {
    const query = draft.city.toLowerCase().trim();
    if (!query) return POPULAIRE_LOCATIES;
    return POPULAIRE_LOCATIES.filter((locatie) =>
      locatie.toLowerCase().includes(query)
    );
  }, [draft.city]);

  const results = useMemo(() => {
    const minSleeps = filters.sleeps ? Number(filters.sleeps) : 0;
    return CAMPERS.filter((camper) => {
      if (filters.city) {
        const query = filters.city.toLowerCase().trim();
        if (query && query !== "heel nederland" && !camper.city.toLowerCase().includes(query)) {
          return false;
        }
      }
      if (minSleeps && camper.sleeps < minSleeps) return false;
      return true;
    });
  }, [filters]);

  const selected = results.find((camper) => camper.id === selectedId) ?? null;

  const period =
    filters.from && filters.to
      ? `${formatDate(filters.from)} – ${formatDate(filters.to)}`
      : "Flexibele data";

  function updateDraft(key: keyof Filters, value: string) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFilters(draft);
    setSelectedId(null);
    setRequested(false);
    setShowSuggestions(false);
  }

  function choose(id: string) {
    setSelectedId(id);
    setRequested(false);
  }

  return (
    <div>
      {/* Categorie Tabs bovenaan */}
      <div className="flex space-x-1 pl-2 overflow-x-auto pb-1">
        {[
          { id: 'campers', label: 'Campers', icon: Van },
          { id: 'caravans', label: 'Caravans', icon: Car },
          { id: 'campings', label: 'Campings', icon: Tent },
          { id: 'uitrusting', label: 'Uitrusting', icon: Backpack },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button 
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as any)}
              className={`font-semibold text-xs md:text-sm px-4 sm:px-5 py-2.5 rounded-t-xl flex items-center space-x-2 shadow-md transition whitespace-nowrap ${
                activeTab === tab.id 
                  ? 'bg-navy text-white' 
                  : 'bg-white text-navy hover:bg-gray-50 border-t border-x border-gray-100'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Zoekformulier */}
      <form
        onSubmit={search}
        className="grid gap-3 rounded-2xl rounded-tl-none bg-white p-3 shadow-[0_18px_50px_rgba(11,39,53,0.16)] sm:grid-cols-[1.2fr_1fr_1fr_0.8fr_auto] sm:items-end border border-gray-100 relative"
      >
        {/* Vertrekplaats met Maps-achtige autocomplete dropdown */}
        <div className="relative" ref={wrapperRef}>
          <label className="flex flex-col gap-1 px-2 py-1 text-xs font-medium text-navy/70">
            Vertrekplaats
            <div className="flex items-center space-x-2 h-10">
              <MapPin className="w-4 h-4 text-teal shrink-0" />
              <input
                type="text"
                value={draft.city}
                onChange={(event) => {
                  updateDraft("city", event.target.value);
                  setShowSuggestions(true);
                }}
                onFocus={() => setShowSuggestions(true)}
                placeholder="Stad of regio..."
                className="bg-transparent text-base font-medium text-navy outline-none placeholder-gray-400 w-full"
              />
            </div>
          </label>

          {/* Google Maps achtige suggesties lijst */}
          {showSuggestions && (
            <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-2xl shadow-2xl border border-gray-100 z-50 max-h-60 overflow-y-auto py-2">
              <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-gray-400">
                Populaire locaties & steden
              </div>
              {gefilterdeLocaties.length > 0 ? (
                gefilterdeLocaties.map((locatie) => (
                  <button
                    key={locatie}
                    type="button"
                    onClick={() => {
                      updateDraft("city", locatie === "Heel Nederland" ? "" : locatie);
                      setShowSuggestions(false);
                    }}
                    className="w-full text-left px-4 py-2.5 text-xs font-semibold text-navy hover:bg-teal/10 flex items-center space-x-2 transition"
                  >
                    <MapPin className="w-3.5 h-3.5 text-teal" />
                    <span>{locatie}</span>
                  </button>
                ))
              ) : (
                <div className="px-4 py-3 text-xs text-gray-500 italic">
                  Geen locaties gevonden. Druk op zoeken om zelf te typen.
                </div>
              )}
            </div>
          )}
        </div>

        <label className="flex flex-col gap-1 px-2 py-1 text-xs font-medium text-navy/70">
          Ophalen
          <input
            type="date"
            value={draft.from}
            onChange={(event) => updateDraft("from", event.target.value)}
            className="h-10 bg-transparent text-base font-medium text-navy outline-none"
          />
        </label>
        <label className="flex flex-col gap-1 px-2 py-1 text-xs font-medium text-navy/70">
          Inleveren
          <input
            type="date"
            value={draft.to}
            min={draft.from || undefined}
            onChange={(event) => updateDraft("to", event.target.value)}
            className="h-10 bg-transparent text-base font-medium text-navy outline-none"
          />
        </label>
        <label className="flex flex-col gap-1 px-2 py-1 text-xs font-medium text-navy/70">
          Slaapplaatsen
          <select
            value={draft.sleeps}
            onChange={(event) => updateDraft("sleeps", event.target.value)}
            className="h-10 bg-transparent text-base font-medium text-navy outline-none"
          >
            <option value="">Alles</option>
            <option value="2">2+</option>
            <option value="3">3+</option>
            <option value="4">4+</option>
          </select>
        </label>
        <button
          type="submit"
          className="h-12 rounded-xl bg-gold hover:bg-yellow-500 px-6 text-sm font-bold text-navy transition-colors shadow-sm flex items-center justify-center space-x-2"
        >
          <span>Zoeken</span>
          <span>&rarr;</span>
        </button>
      </form>

      <section id="aanbod" className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-navy">
              {results.length}{" "}
              {results.length === 1 ? "camper" : "campers"} beschikbaar
            </h2>
            <p className="mt-1 text-sm text-navy/70">
              {filters.city || "Heel Nederland"} · {period}
            </p>
          </div>
        </div>

        {results.length === 0 ? (
          <p className="mt-6 rounded-2xl border border-navy/10 bg-white px-5 py-8 text-navy/70">
            Geen campers voor deze combinatie. Kies een andere locatie of minder slaapplaatsen.
          </p>
        ) : (
          <ul className="mt-6 grid gap-4 sm:grid-cols-2">
            {results.map((camper) => {
              const active = camper.id === selectedId;
              return (
                <li key={camper.id}>
                  <button
                    type="button"
                    onClick={() => choose(camper.id)}
                    aria-pressed={active}
                    className={`flex w-full flex-col rounded-2xl border bg-white p-5 text-left transition-colors ${
                      active
                        ? "border-teal ring-2 ring-teal/30"
                        : "border-navy/10 hover:border-teal"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-xs font-semibold tracking-wide text-gold uppercase">
                          {camper.tag}
                        </p>
                        <h3 className="mt-1 text-lg font-semibold text-navy">
                          {camper.name}
                        </h3>
                        <p className="mt-1 text-sm text-navy/70">
                          {camper.city} · {camper.sleeps} slaapplaatsen ·{" "}
                          {camper.length}
                        </p>
                      </div>
                      <p className="text-right">
                        <span className="font-heading text-xl font-semibold text-navy">
                          €{camper.price}
                        </span>
                        <span className="block text-xs text-navy/60">
                          per nacht
                        </span>
                      </p>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {selected ? (
          <div className="mt-4 flex flex-col gap-4 rounded-2xl bg-navy px-5 py-5 text-sand sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm text-sand/70">Geselecteerd</p>
              <p className="font-heading text-lg font-semibold">
                {selected.name} · €{selected.price} / nacht
              </p>
              <p className="text-sm text-sand/70">
                Ophalen in {selected.city}
                {filters.from && filters.to ? ` · ${period}` : ""}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRequested(true)}
              className="h-11 rounded-xl bg-gold px-5 text-sm font-semibold text-navy transition-colors hover:bg-gold/90"
            >
              {requested ? "Aanvraag verstuurd" : "Vraag deze camper aan"}
            </button>
          </div>
        ) : null}
      </section>
    </div>
  );
}