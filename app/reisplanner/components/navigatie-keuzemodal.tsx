'use client';
/* eslint-disable react-hooks/set-state-in-effect */

import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Check, Compass, Download, Settings, X } from 'lucide-react';
import {
  NAVIGATIE_APPS,
  NAVIGATIE_EVENT,
  bewaarNavigatieStandaard,
  kiesOsmAndDoelPunt,
  kiesWazeDoelPunt,
  laadNavigatieStandaard,
  navigatieAppInfo,
  type NavigatieAppId,
  type NavigatieDoel,
} from '@/lib/navigatie-apps';

export interface NavigatieContext {
  titel: string;
  doel: NavigatieDoel;
  voertuigSamenvatting?: string;
  voertuigWaarschuwing: boolean;
  gpxBeschikbaar: boolean;
}

export function useNavigatieVoorkeur() {
  const [standaard, setStandaard] = useState<NavigatieAppId | null>(null);
  useEffect(() => {
    const laden = () => setStandaard(laadNavigatieStandaard());
    laden();
    const onOpslag = (event: StorageEvent) => {
      if (event.key === 'roadxplorer_navigatie_app') laden();
    };
    window.addEventListener(NAVIGATIE_EVENT, laden);
    window.addEventListener('storage', onOpslag);
    return () => {
      window.removeEventListener(NAVIGATIE_EVENT, laden);
      window.removeEventListener('storage', onOpslag);
    };
  }, []);
  const wijzigStandaard = useCallback((app: NavigatieAppId | null) => {
    bewaarNavigatieStandaard(app);
    setStandaard(app);
  }, []);
  return { standaard, wijzigStandaard };
}

interface NavigatieKeuzeModalProps {
  open: boolean;
  modus?: 'keuze' | 'instellingen';
  context?: NavigatieContext | null;
  standaard: NavigatieAppId | null;
  onStandaardChange: (app: NavigatieAppId | null) => void;
  onNavigeer?: (app: NavigatieAppId) => void;
  onGpx?: () => void;
  onOpenInstellingen?: () => void;
  onClose: () => void;
}

export default function NavigatieKeuzeModal({
  open,
  modus = 'keuze',
  context,
  standaard,
  onStandaardChange,
  onNavigeer,
  onGpx,
  onOpenInstellingen,
  onClose,
}: NavigatieKeuzeModalProps) {
  const [onthoud, setOnthoud] = useState(false);

  useEffect(() => {
    if (!open) return;
    setOnthoud(!standaard);
  }, [open, modus, standaard]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  if (modus === 'instellingen') {
    return (
      <div className="fixed inset-0 z-[10050] flex items-center justify-center bg-black/65 p-3 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="nav-instellingen-titel">
        <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#D9CBB0] bg-[#FBF7EE] shadow-2xl">
          <div className="flex items-start justify-between gap-3 bg-[#0B2735] px-4 py-4 text-white">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#E9C16F]">Navigatie</p>
              <h3 id="nav-instellingen-titel" className="text-base font-black">Navigatie-instellingen</h3>
              <p className="mt-0.5 text-[10px] font-semibold text-white/65">Standaard voor dit apparaat</p>
            </div>
            <button type="button" onClick={onClose} aria-label="Sluiten" className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="space-y-2 p-4">
            <p className="mb-3 text-[11px] font-medium leading-relaxed text-[#5E665F]">
              Kies welke app standaard opent als je op <strong>Navigeer</strong> klikt. Deze keuze geldt alleen op dit apparaat en wordt niet met reisgenoten gedeeld.
            </p>
            <button
              type="button"
              onClick={() => { onStandaardChange(null); onClose(); }}
              className={`flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition cursor-pointer ${standaard === null ? 'border-[#0B7A7B] bg-[#EAF4F1]' : 'border-[#D9CBB0] bg-white hover:bg-[#F7F1E3]'}`}
            >
              <span>
                <span className="block text-xs font-extrabold text-[#0B2735]">Altijd vragen</span>
                <span className="block text-[10px] font-medium text-[#7B6A50]">Geen standaard; toon elke keer het keuzemenu</span>
              </span>
              {standaard === null ? <Check className="h-4 w-4 shrink-0 text-[#0B7A7B]" /> : null}
            </button>
            {NAVIGATIE_APPS.map((app) => (
              <button
                key={app.id}
                type="button"
                onClick={() => { onStandaardChange(app.id); onClose(); }}
                className={`flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition cursor-pointer ${standaard === app.id ? 'border-[#0B7A7B] bg-[#EAF4F1]' : 'border-[#D9CBB0] bg-white hover:bg-[#F7F1E3]'}`}
              >
                <span className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg text-xs font-black text-white" style={{ backgroundColor: app.kleur }}>{app.beginLetter}</span>
                  <span>
                    <span className="block text-xs font-extrabold text-[#0B2735]">{app.label}</span>
                    <span className="block text-[10px] font-medium text-[#7B6A50]">{app.platformHint}</span>
                  </span>
                </span>
                {standaard === app.id ? <Check className="h-4 w-4 shrink-0 text-[#0B7A7B]" /> : null}
              </button>
            ))}
            <div className="rounded-xl border border-[#D9CBB0] bg-white/70 px-3 py-2.5 text-[10px] font-medium leading-relaxed text-[#6E604B]">
              <strong>Let op:</strong> Google Maps, Apple Maps en Waze houden geen rekening met hoogte, breedte, lengte of gewicht. OsmAnd gebruikt je voertuigprofiel in de app (stel hoogte, breedte, lengte en gewicht daar eenmalig in). Voor een vooraf berekende route met jouw afmetingen gebruik je <strong>Voertuigbewuste GPX-route</strong> (TomTom GO Camper, Sygic Truck &amp; Caravan, CoPilot).
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!context) return null;
  const apps = NAVIGATIE_APPS;
  const wazeStop = kiesWazeDoelPunt(context.doel);
  const osmandStop = kiesOsmAndDoelPunt(context.doel);
  const gpxLabel = navigatieAppInfo(standaard || 'google').label;

  return (
    <div className="fixed inset-0 z-[10050] flex items-center justify-center bg-black/65 p-3 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="nav-keuze-titel" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-[#D9CBB0] bg-[#FBF7EE] shadow-2xl">
        <div className="flex items-start justify-between gap-3 bg-[#0B2735] px-4 py-4 text-white">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-[#E9C16F]"><Compass className="h-4 w-4" /></span>
            <div className="min-w-0">
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#E9C16F]">Navigatie</p>
              <h3 id="nav-keuze-titel" className="truncate text-base font-black">Navigeer naar {context.titel}</h3>
              {standaard ? <p className="mt-0.5 text-[10px] font-semibold text-white/65">Huidige standaard: {gpxLabel}</p> : null}
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Sluiten" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[72vh] space-y-2.5 overflow-y-auto p-4">
          {context.voertuigWaarschuwing ? (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3">
              <p className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-amber-800">
                <AlertTriangle className="h-3.5 w-3.5" /> Voertuigafmetingen
              </p>
              {context.voertuigSamenvatting ? (
                <p className="mt-1 text-[11px] font-extrabold text-amber-900">{context.voertuigSamenvatting}</p>
              ) : null}
              <p className="mt-1 text-[10px] font-medium leading-relaxed text-amber-900">
                Google Maps, Apple Maps en Waze houden geen rekening met hoogte, breedte, lengte of gewicht. OsmAnd gebruikt je voertuigprofiel in de app; stel dat daar eenmalig in. De <strong>Voertuigbewuste GPX-route</strong> bevat onze vooraf berekende route met jouw afmetingen.
              </p>
            </div>
          ) : null}

          {apps.map((app) => {
            const isStandaard = standaard === app.id;
            const isOsmAnd = app.id === 'osmand';
            const uitleg = app.id === 'waze'
              ? (context.doel.volledigeRoute ? `Volgende stop: ${wazeStop.label || wazeStop.query}` : 'Enkele bestemming')
              : isOsmAnd
                ? (context.doel.volledigeRoute ? `Volgende stop: ${osmandStop.label || osmandStop.query}` : 'Enkele bestemming met OsmAnd-profiel')
                : (context.doel.volledigeRoute ? 'Volledige route' : 'Enkele bestemming');
            return (
              <button
                key={app.id}
                type="button"
                onClick={() => {
                  if (onthoud) onStandaardChange(app.id);
                  onNavigeer?.(app.id);
                }}
                className={`flex min-h-[56px] w-full items-center justify-between gap-3 rounded-xl border bg-white px-3.5 py-2.5 text-left transition hover:border-[#0B7A7B] hover:bg-[#F7FBFA] cursor-pointer ${isStandaard ? 'border-[#0B7A7B] ring-1 ring-[#0B7A7B]/20' : 'border-[#D9CBB0]'}`}
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-black text-white" style={{ backgroundColor: app.kleur }}>{app.beginLetter}</span>
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-1.5 text-xs font-extrabold text-[#0B2735]">
                      {app.label}
                      {isStandaard ? <span className="rounded-full bg-[#EAF4F1] px-1.5 py-0.5 text-[9px] font-black text-[#0B7A7B]">STANDAARD</span> : null}
                    </span>
                    <span className="mt-0.5 block truncate text-[10px] font-semibold text-[#6E604B]">{uitleg}</span>
                  </span>
                </span>
                <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[9px] font-bold ${isOsmAnd ? 'border-[#FF8800]/35 bg-[#FFF2E0] text-[#8A4A00]' : 'border-[#D9CBB0] bg-[#FBF7EE] text-[#806b4b]'}`}>{isOsmAnd ? 'Profiel in OsmAnd' : 'Geen afmetingen'}</span>
              </button>
            );
          })}

          {context.gpxBeschikbaar ? (
            <button
              type="button"
              onClick={() => onGpx?.()}
              className="flex min-h-[56px] w-full items-center justify-between gap-3 rounded-xl border border-[#0B7A7B]/30 bg-[#EAF4F1] px-3.5 py-2.5 text-left transition hover:border-[#0B7A7B] hover:bg-[#E0F0EC] cursor-pointer"
            >
              <span className="flex min-w-0 items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0B7A7B] text-white"><Download className="h-4 w-4" /></span>
                <span className="min-w-0">
                  <span className="block text-xs font-extrabold text-[#0B2735]">Voertuigbewuste GPX-route</span>
                  <span className="mt-0.5 block text-[10px] font-semibold leading-snug text-[#3E635D]">
                    Download voor TomTom GO Camper, Sygic Truck &amp; Caravan, CoPilot e.d. — inclusief jouw afmetingen.
                  </span>
                </span>
              </span>
              <span className="shrink-0 rounded-full bg-[#0B7A7B] px-2 py-0.5 text-[9px] font-black text-white">Met afmetingen</span>
            </button>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <label className="inline-flex min-h-[32px] items-center gap-2 text-[11px] font-bold text-[#0B2735]">
              <input
                type="checkbox"
                checked={onthoud}
                onChange={(event) => setOnthoud(event.target.checked)}
                className="h-5 w-5 accent-[#0B7A7B]"
              />
              Onthoud als standaard op dit apparaat
            </label>
            {onOpenInstellingen ? (
              <button
                type="button"
                onClick={onOpenInstellingen}
                className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg px-2 py-1 text-[10px] font-extrabold text-[#0B7A7B] hover:bg-[#EAF4F1] cursor-pointer"
              >
                <Settings className="h-3.5 w-3.5" /> Navigatie-instellingen
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
