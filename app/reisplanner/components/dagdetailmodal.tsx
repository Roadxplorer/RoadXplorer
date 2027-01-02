'use client';

import React, { useEffect, useState } from 'react';
import { getConcreteWandelingen } from '../wandelingen';
import { fetchPlaceImage, fallbackImage } from './destination-images';
import { toonFerryWaarschuwing } from '../ferry-match';
import NavigatieKeuzeModal, { useNavigatieVoorkeur, type NavigatieContext } from './navigatie-keuzemodal';
import {
  bouwNavigatieUrl,
  heeftVoertuigBeperkingen,
  navigatieAppInfo,
  voertuigAfmetingenSamenvatting,
  type NavigatieDoel,
  type NavigatiePunt,
} from '@/lib/navigatie-apps';
import { bepaalVerblijfType, isHotelVerblijf } from '@/lib/verblijf';
import { 
  X, 
  Footprints, 
  Car, 
  Tent, 
  CheckCircle2, 
  Navigation, 
  ChevronDown,
  Star, 
  Clock, 
  MapPin, 
  ExternalLink, 
  Compass, 
  ArrowRight, 
  Sun, 
  Sunrise,
  Edit3,
  Save,
  Plus,
  Trash2,
  CalendarCheck
} from 'lucide-react';

interface DagDetailModalProps {
  dag?: any;
  isOpen?: boolean;
  onClose?: () => void;
  actieveDagDetail?: any;
  setActieveDagDetail?: React.Dispatch<any>;
  onUpdateDag?: (bijgewerkteDag: any) => void;
  onOpenHighlightsSelector?: () => void;
  beschikbareHighlights?: any[];
  profiel?: any;
}

const REGIO_ACSI_CAMPINGS = [
  { naam: 'Camping Fjord Panorama', kenmerk: 'ACSI Geverifieerd • Aan het water • Zwemsteiger ✓' },
  { naam: 'Camping Naturpark & Hytter', kenmerk: 'ACSI Geverifieerd • Rustige bosparking • Ruime plaatsen ✓' },
  { naam: 'Camping River Adventure', kenmerk: 'ACSI Geverifieerd • Kano- & kajakverhuur • Huisdiervriendelijk ✓' },
  { naam: 'Camping Alpiene Vallei', kenmerk: 'ACSI Geverifieerd • Uitzicht op bergtoppen • Verwarmd sanitair ✓' }
];

export default function DagDetailModal({ 
  dag, 
  isOpen, 
  onClose, 
  actieveDagDetail, 
  setActieveDagDetail,
  onUpdateDag,
  beschikbareHighlights = [],
  profiel,
}: DagDetailModalProps) {
  const { standaard: navStandaard, wijzigStandaard: wijzigNavStandaard } = useNavigatieVoorkeur();
  const [navModalOpen, setNavModalOpen] = useState(false);
  const [navModalModus, setNavModalModus] = useState<'keuze' | 'instellingen'>('keuze');
  const [navContext, setNavContext] = useState<NavigatieContext | null>(null);
  const huidigeDag = dag || actieveDagDetail;
  const isGelijkOpen = isOpen !== undefined ? isOpen : !!actieveDagDetail;
  const sluitHandler = onClose || (() => setActieveDagDetail?.(null));

  const [isEditing, setIsEditing] = useState(false);
  const [showCampingPicker, setShowCampingPicker] = useState(false);
  const [showHighlightPicker, setShowHighlightPicker] = useState(false);
  const [hlQuery, setHlQuery] = useState('');

  // Bewerkbare lokale velden
  const [editTitel, setEditTitel] = useState(huidigeDag?.titel || '');
  const [editBeschrijving, setEditBeschrijving] = useState(huidigeDag?.beschrijving || '');
  const [editOchtend, setEditOchtend] = useState(huidigeDag?.ochtendActiviteit || '');
  const [editMiddag, setEditMiddag] = useState(huidigeDag?.middagActiviteit || '');
  const [editKm, setEditKm] = useState(huidigeDag?.rijAfstandKm || 150);
  const [editUren, setEditUren] = useState(huidigeDag?.rijUren || 2.5);
  const [editCampingNaam, setEditCampingNaam] = useState(huidigeDag?.acsiCamping?.naam || '');
  const [editNachten, setEditNachten] = useState(huidigeDag?.aantalNachten || 1);

  // Als de dag (nog) geen passende foto heeft, zoek er één op basis van de locatie.
  const [heroFoto, setHeroFoto] = useState<string | null>(null);
  useEffect(() => {
    const foto = typeof huidigeDag?.foto === 'string' ? huidigeDag.foto : '';
    const isGeneriek = !foto || /1506744038136|picsum|homepage background/i.test(foto);
    if (!isGeneriek) {
      setHeroFoto(null);
      return;
    }
    const naam = String(
      (Array.isArray(huidigeDag?.extraHighlights)
        ? huidigeDag.extraHighlights.map((h: any) => h?.naam || h?.titel).find((n: any) => typeof n === 'string' && n.trim().length > 1)
        : null)
      || huidigeDag?.eindpunt
      || huidigeDag?.startpunt
      || ''
    )
      .split(/[(,/·–-]|→/)[0]
      .trim();
    if (naam.length < 2) return;

    let actief = true;
    fetchPlaceImage(naam).then((src) => {
      if (actief && src) setHeroFoto(src);
    });
    return () => {
      actief = false;
    };
  }, [huidigeDag?.foto, huidigeDag?.eindpunt, huidigeDag?.startpunt, huidigeDag?.extraHighlights]);

  if (!isGelijkOpen || !huidigeDag) return null;

  const openDagNavigatie = (bestemmingNaam: string, forceerKeuze = false, extra?: { lat?: number | null; lng?: number | null }) => {
    const naam = String(bestemmingNaam || '').trim();
    if (!naam) return;
    const camping = huidigeDag?.acsiCamping && typeof huidigeDag.acsiCamping === 'object' ? huidigeDag.acsiCamping : {};
    const latRuw = extra?.lat ?? camping.lat ?? camping.latitude ?? huidigeDag?.eindpuntLat ?? huidigeDag?.eindpuntCoords?.lat;
    const lngRuw = extra?.lng ?? camping.lng ?? camping.lon ?? camping.longitude ?? huidigeDag?.eindpuntLng ?? huidigeDag?.eindpuntCoords?.lng;
    const lat = Number(latRuw);
    const lng = Number(lngRuw);
    const punt: NavigatiePunt = {
      ...(Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0) ? { lat, lng } : {}),
      query: naam,
      label: naam,
    };
    const doel: NavigatieDoel = { destination: punt, volledigeRoute: false };
    const waarschuwing = heeftVoertuigBeperkingen(profiel);
    setNavContext({
      titel: naam,
      doel,
      voertuigSamenvatting: voertuigAfmetingenSamenvatting(profiel),
      voertuigWaarschuwing: waarschuwing,
      gpxBeschikbaar: false,
    });
    if (!forceerKeuze && navStandaard && (!waarschuwing || navStandaard === 'osmand')) {
      window.open(bouwNavigatieUrl(navStandaard, doel), '_blank', 'noopener,noreferrer');
      return;
    }
    setNavModalModus('keuze');
    setNavModalOpen(true);
  };

  const startNavigatie = (bestemmingNaam: string) => {
    openDagNavigatie(bestemmingNaam, false);
  };

  const extraHighlights: any[] = Array.isArray(huidigeDag.extraHighlights) ? huidigeDag.extraHighlights : [];
  const verblijfType = huidigeDag?.acsiCamping
    ? (typeof huidigeDag.acsiCamping === 'string' ? 'camping' : bepaalVerblijfType(huidigeDag.acsiCamping))
    : 'camping';
  const isHotelVerblijfType = isHotelVerblijf(verblijfType);
  const dagTitel = huidigeDag.titel || `Etappe ${huidigeDag.dagNr || '1'}`;
  const dagNummer = huidigeDag.dagNr || 'DAG 1';
  const dagFoto = heroFoto || huidigeDag.foto || huidigeDag.afbeelding || fallbackImage(dagTitel, 1200, 600);
  const km = huidigeDag.rijAfstandKm || 200;
  const uren = huidigeDag.rijUren || 3;
  const wandelingen = getConcreteWandelingen(huidigeDag.wandeling);

  const handleOpslaanWijzigingen = () => {
    const bijgewerkt = {
      ...huidigeDag,
      titel: editTitel,
      beschrijving: editBeschrijving,
      ochtendActiviteit: editOchtend,
      middagActiviteit: editMiddag,
      rijAfstandKm: Number(editKm),
      rijUren: Number(editUren),
      aantalNachten: Number(editNachten),
      acsiCamping: {
        ...(huidigeDag.acsiCamping || {}),
        naam: editCampingNaam || huidigeDag.acsiCamping?.naam || 'Geselecteerde Camping',
      }
    };

    if (onUpdateDag) {
      onUpdateDag(bijgewerkt);
    }
    if (setActieveDagDetail) {
      setActieveDagDetail(bijgewerkt);
    }
    setIsEditing(false);
  };

  const verwijderHighlight = (hlIndex: number) => {
    const nieuweHighlights = extraHighlights.filter((_, i) => i !== hlIndex);
    const bijgewerkt = {
      ...huidigeDag,
      extraHighlights: nieuweHighlights,
    };
    if (onUpdateDag) onUpdateDag(bijgewerkt);
    if (setActieveDagDetail) setActieveDagDetail(bijgewerkt);
  };

  const voegHighlightToe = (h: any) => {
    const naam = h?.naam || h?.titel || 'Highlight';
    if (extraHighlights.some((x: any) => (x?.naam || x?.titel) === naam)) {
      setShowHighlightPicker(false);
      setHlQuery('');
      return;
    }
    const item = {
      naam,
      categorie: h?.categorie || 'Highlight',
      beschrijving: h?.beschrijving || h?.omschrijving || '',
      foto: h?.foto,
      lat: h?.lat,
      lng: h?.lng,
    };
    const bijgewerkt = { ...huidigeDag, extraHighlights: [...extraHighlights, item] };
    if (onUpdateDag) onUpdateDag(bijgewerkt);
    if (setActieveDagDetail) setActieveDagDetail(bijgewerkt);
    setShowHighlightPicker(false);
    setHlQuery('');
  };

  const kiesAndereCamping = (camping: any) => {
    setEditCampingNaam(camping.naam);
    const bijgewerkt = {
      ...huidigeDag,
      acsiCamping: {
        naam: camping.naam,
        kenmerk: camping.kenmerk,
        affiliateUrl: 'https://www.acsi.eu'
      }
    };
    if (onUpdateDag) onUpdateDag(bijgewerkt);
    if (setActieveDagDetail) setActieveDagDetail(bijgewerkt);
    setShowCampingPicker(false);
  };

  const veranderNachten = (aantal: number) => {
    setEditNachten(aantal);
    const bijgewerkt = {
      ...huidigeDag,
      aantalNachten: aantal,
    };
    if (onUpdateDag) onUpdateDag(bijgewerkt);
    if (setActieveDagDetail) setActieveDagDetail(bijgewerkt);
  };

  return (
    <div 
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto animate-fadeIn"
      onClick={(e) => {
        if (e.target === e.currentTarget) sluitHandler();
      }}
    >
      <NavigatieKeuzeModal
        open={navModalOpen}
        modus={navModalModus}
        context={navContext}
        standaard={navStandaard}
        onStandaardChange={wijzigNavStandaard}
        onNavigeer={(app) => {
          if (navContext) window.open(bouwNavigatieUrl(app, navContext.doel), '_blank', 'noopener,noreferrer');
          setNavModalOpen(false);
        }}
        onOpenInstellingen={() => setNavModalModus('instellingen')}
        onClose={() => setNavModalOpen(false)}
      />
      <div className="relative bg-white rounded-3xl max-w-2xl sm:max-w-3xl w-full shadow-2xl border border-gray-150 overflow-hidden my-auto max-h-[92vh] flex flex-col">
        
        {/* HIGH END HERO HEADER MET FOTO EN STATS */}
        <div className="relative min-h-[170px] sm:min-h-[190px] p-5 sm:p-7 flex flex-col justify-between text-white overflow-hidden shrink-0">
          <div 
            className="absolute inset-0 bg-cover bg-center" 
            style={{ backgroundImage: `url('${dagFoto}')` }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B2735] via-[#0B2735]/70 to-[#0B2735]/40" />
          
          {/* Bovenste rij van header */}
          <div className="relative z-10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="bg-[#D6A23A] text-[#0B2735] text-[10px] sm:text-xs font-black uppercase px-3 py-1 rounded-full shadow-sm tracking-wider">
                {dagNummer}
              </span>
              {huidigeDag.datum && (
                <span className="bg-white/20 backdrop-blur-md text-white text-[11px] font-bold px-3 py-1 rounded-full border border-white/20">
                  {huidigeDag.datum}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button 
                onClick={sluitHandler}
                className="w-9 h-9 rounded-full bg-black/40 hover:bg-black/60 backdrop-blur-md border border-white/20 flex items-center justify-center transition text-white cursor-pointer shadow-md"
                title="Sluiten"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Onderste titel en kerngegevens */}
          <div className="relative z-10 space-y-1 mt-3">
            {isEditing ? (
              <input
                type="text"
                value={editTitel}
                onChange={(e) => setEditTitel(e.target.value)}
                className="text-lg sm:text-xl font-black text-white bg-black/50 border border-white/30 rounded-xl px-3 py-1.5 w-full outline-none"
              />
            ) : (
              <h2 className="text-xl sm:text-2xl font-black text-white drop-shadow-md leading-tight">
                {dagTitel}
              </h2>
            )}

            <div className="flex flex-wrap items-center gap-3 text-xs text-gray-200 pt-1">
              <span className="flex items-center gap-1 font-semibold bg-white/15 backdrop-blur-md px-2.5 py-1 rounded-xl">
                <Car className="w-3.5 h-3.5 text-teal-300" /> {km} km
              </span>
              <span className="flex items-center gap-1 font-semibold bg-white/15 backdrop-blur-md px-2.5 py-1 rounded-xl">
                <Clock className="w-3.5 h-3.5 text-amber-300" /> ± {uren} uur rijden
              </span>
              {huidigeDag.acsiCamping?.naam && (
                <span className="flex items-center gap-1 font-semibold bg-white/15 backdrop-blur-md px-2.5 py-1 rounded-xl truncate max-w-[200px]">
                  <Tent className="w-3.5 h-3.5 text-emerald-300 shrink-0" /> {huidigeDag.acsiCamping.naam}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* SCROLLABLE BODY */}
        <div className="p-5 sm:p-7 space-y-5 overflow-y-auto text-[#0B2735]">
          
          {/* BEWERKMODUS FORMULIER */}
          {isEditing && (
            <div className="bg-amber-50/70 border border-amber-200 p-4 sm:p-5 rounded-2xl space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-black text-amber-900 uppercase tracking-wider flex items-center gap-1.5">
                  <Edit3 className="w-4 h-4 text-amber-700" /> Etappe aanpassen
                </h4>
                <button
                  type="button"
                  onClick={handleOpslaanWijzigingen}
                  className="px-4 py-1.5 rounded-xl bg-[#0B7A7B] hover:bg-teal-700 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Opslaan</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Kilometers (km)</label>
                  <input
                    type="number"
                    value={editKm}
                    onChange={(e) => setEditKm(Number(e.target.value))}
                    className="w-full bg-white border border-gray-200 rounded-xl px-3 py-1.5 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Rij-uren</label>
                  <input
                    type="number"
                    step="0.5"
                    value={editUren}
                    onChange={(e) => setEditUren(Number(e.target.value))}
                    className="w-full bg-white border border-gray-200 rounded-xl px-3 py-1.5 text-xs font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Overzicht van de dag</label>
                <textarea
                  rows={2}
                  value={editBeschrijving}
                  onChange={(e) => setEditBeschrijving(e.target.value)}
                  className="w-full bg-white border border-gray-200 rounded-xl p-2.5 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">🌅 Ochtendactiviteit</label>
                  <input
                    type="text"
                    value={editOchtend}
                    onChange={(e) => setEditOchtend(e.target.value)}
                    className="w-full bg-white border border-gray-200 rounded-xl px-3 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">☀️ Middagactiviteit</label>
                  <input
                    type="text"
                    value={editMiddag}
                    onChange={(e) => setEditMiddag(e.target.value)}
                    className="w-full bg-white border border-gray-200 rounded-xl px-3 py-1.5 text-xs"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Overzicht van de dag */}
          {!isEditing && huidigeDag.beschrijving && (
            <div className="bg-[#F8FAFB] p-4 sm:p-5 rounded-2xl border border-gray-200/80">
              <h4 className="text-[10px] font-extrabold text-[#0B7A7B] uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5" /> Overzicht van de dag
              </h4>
              <p className="text-xs sm:text-sm leading-relaxed text-gray-700">
                {huidigeDag.beschrijving}
              </p>
            </div>
          )}

          {/* Dagprogramma: Ochtend & Middag */}
          {!isEditing && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="bg-gradient-to-br from-teal-50/60 to-white p-4 rounded-2xl border border-teal-200/70 space-y-1.5 shadow-2xs">
                <span className="text-[10px] font-extrabold text-[#0B7A7B] uppercase tracking-wider flex items-center gap-1.5">
                  <Sunrise className="w-3.5 h-3.5 text-[#0B7A7B]" /> Ochtendprogramma
                </span>
                <p className="text-xs sm:text-sm text-gray-700 leading-relaxed font-normal">
                  {huidigeDag.ochtendActiviteit || 'Ontspannen ontbijt bij het vertrekpunt en rustig opstarten van de route.'}
                </p>
              </div>

              <div className="bg-gradient-to-br from-amber-50/60 to-white p-4 rounded-2xl border border-amber-200/70 space-y-1.5 shadow-2xs">
                <span className="text-[10px] font-extrabold text-amber-800 uppercase tracking-wider flex items-center gap-1.5">
                  <Sun className="w-3.5 h-3.5 text-amber-600" /> Middagprogramma
                </span>
                <p className="text-xs sm:text-sm text-gray-700 leading-relaxed font-normal">
                  {huidigeDag.middagActiviteit || 'Aankomst bij het volgende overnachtingspunt, lokale wandeling en relaxen.'}
                </p>
              </div>
            </div>
          )}

          {/* Wandeling / Trail (indien aanwezig) */}
          {wandelingen.length > 0 ? (
            <section className="space-y-2.5">
              <h4 className="text-[10px] font-extrabold text-amber-800 uppercase tracking-wider flex items-center gap-1.5">
                <Footprints className="w-3.5 h-3.5" />
                Wandelroutes voor deze dag
              </h4>
              {wandelingen.map((wandeling, index) => {
                const locatie = wandeling.startpunt || wandeling.locatie || huidigeDag.eindpunt;
                const afstand = wandeling.afstandKm;
                const bestemmingRoute = [wandeling.naam, locatie].filter(Boolean).join(', ');

                return (
                  <div key={`${wandeling.naam}-${index}`} className="bg-white border border-amber-200/80 p-4 rounded-2xl shadow-xs flex items-start justify-between gap-3 flex-col sm:flex-row">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-amber-100/70 flex items-center justify-center shrink-0 text-[#0B2735]">
                        <Footprints className="w-5 h-5 text-amber-700" />
                      </div>
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[10px] font-extrabold text-amber-800 uppercase tracking-wider">
                            Wandelroute {index + 1}
                          </span>
                          {wandeling.intensiteit && (
                            <span className="text-[10px] bg-amber-50 text-amber-900 font-bold px-2 py-0.5 rounded-full border border-amber-200">
                              {wandeling.intensiteit}
                            </span>
                          )}
                        </div>
                        <h5 className="font-extrabold text-sm text-[#0B2735] leading-snug">{wandeling.naam}</h5>
                        {locatie && (
                          <p className="text-xs text-gray-600 flex items-start gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-[#0B7A7B] shrink-0 mt-0.5" />
                            <span>{locatie}</span>
                          </p>
                        )}
                        {wandeling.beschrijving && (
                          <p className="text-xs text-gray-600 leading-relaxed">{wandeling.beschrijving}</p>
                        )}
                        {(wandeling.duur || Number.isFinite(afstand)) && (
                          <p className="text-xs text-gray-500 flex items-center gap-2 flex-wrap">
                            {wandeling.duur && <span>⏱ {wandeling.duur}</span>}
                            {wandeling.duur && Number.isFinite(afstand) && <span>•</span>}
                            {Number.isFinite(afstand) && <span>📏 {afstand} km</span>}
                          </p>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => startNavigatie(bestemmingRoute)}
                      className="self-end sm:self-center shrink-0 px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-[#0B2735] text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                    >
                      <Navigation className="w-3.5 h-3.5 text-[#0B7A7B]" />
                      <span>Bekijk route</span>
                    </button>
                  </div>
                );
              })}
            </section>
          ) : (
            <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
              ReX heeft voor deze dag nog geen concrete wandelroute met naam opgenomen.
            </p>
          )}

          {/* TOEGEVOEGDE HIGHLIGHTS MET VERWIJDEROPTIE */}
          <div className="bg-amber-50/70 border border-amber-200 p-4 rounded-2xl space-y-2.5">
            <div className="flex items-center justify-between">
                <span className="text-[10px] font-extrabold text-amber-900 uppercase tracking-wider flex items-center gap-1.5">
                  <Star className="w-3.5 h-3.5 text-amber-600 fill-amber-400" /> Hoogtepunten op deze dag ({extraHighlights.length})
                </span>
              
              <button
                type="button"
                onClick={() => setShowHighlightPicker((v) => !v)}
                aria-expanded={showHighlightPicker}
                className="text-[11px] font-bold text-[#0B7A7B] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3 h-3" /> Highlight toevoegen
              </button>
            </div>

            {showHighlightPicker && (
              <div className="bg-white border border-amber-200 rounded-xl p-2.5 space-y-2">
                <input
                  value={hlQuery}
                  onChange={(e) => setHlQuery(e.target.value)}
                  placeholder="Zoek een bezienswaardigheid…"
                  className="w-full bg-gray-50 border border-gray-200 rounded-lg px-3 py-1.5 text-[11px] outline-none focus:border-[#0B7A7B]"
                />
                <div className="max-h-44 overflow-y-auto space-y-1">
                  {beschikbareHighlights
                    .filter((h: any) => {
                      const n = (h?.naam || h?.titel || '').toLowerCase();
                      if (hlQuery && !n.includes(hlQuery.toLowerCase())) return false;
                      return !extraHighlights.some((x: any) => (x?.naam || x?.titel) === (h?.naam || h?.titel));
                    })
                    .slice(0, 40)
                    .map((h: any, i: number) => {
                      const naam = h?.naam || h?.titel || 'Highlight';
                      return (
                        <button
                          key={`${naam}-${i}`}
                          type="button"
                          onClick={() => voegHighlightToe(h)}
                          className="w-full text-left flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-amber-50 transition"
                        >
                          <span className="min-w-0">
                            <span className="block text-[11px] font-bold text-[#0B2735] truncate">{naam}</span>
                            {h?.categorie && <span className="block text-[10px] text-gray-400 truncate">{h.categorie}</span>}
                          </span>
                          <Plus className="w-3.5 h-3.5 text-[#0B7A7B] shrink-0" />
                        </button>
                      );
                    })}
                  {beschikbareHighlights.length === 0 && (
                    <p className="text-[11px] text-gray-400 px-2 py-1">Geen bezienswaardigheden beschikbaar.</p>
                  )}
                </div>
              </div>
            )}

            {extraHighlights.length === 0 ? (
              <p className="text-xs text-gray-500 italic">Nog geen specifieke highlights toegevoegd aan deze etappe.</p>
            ) : (
              <div className="space-y-2">
                {extraHighlights.map((h, i) => {
                  const naam = h?.naam || h?.titel || h?.name || String(h);
                  const desc = h?.beschrijving || h?.omschrijving || '';
                  return (
                    <div key={`${naam}-${i}`} className="bg-white p-3 rounded-xl border border-amber-200/80 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="text-xs font-extrabold text-[#0B2735] truncate">{naam}</p>
                          {toonFerryWaarschuwing(h) && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-900 px-1.5 py-0.5 text-[9px] font-extrabold">
                              Eilandhighlight · veerboot nodig
                            </span>
                          )}
                        </div>
                        {h?.ferryNaam && (
                          <p className="text-[10px] font-semibold text-orange-800 mt-0.5">
                            Ferry: {h.ferryNaam}{h.ferryVertrekhaven || h.ferryAankomsthaven ? ` (${[h.ferryVertrekhaven, h.ferryAankomsthaven].filter(Boolean).join(' → ')})` : ''}
                          </p>
                        )}
                        {desc && <p className="text-[11px] text-gray-500 truncate">{desc}</p>}
                      </div>
                      
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => startNavigatie(naam)}
                          className="text-[11px] font-bold text-[#0B7A7B] hover:underline flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-teal-50 cursor-pointer"
                        >
                          <Navigation className="w-3 h-3" /> Route
                        </button>
                        <button
                          type="button"
                          onClick={() => verwijderHighlight(i)}
                          className="p-1 rounded-lg text-gray-400 hover:text-rose-600 transition cursor-pointer"
                          title="Highlight verwijderen van deze dag"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

{/* AANBEVOLEN ACSI CAMPING & VERBLIJFSDUUR SELECTIE */}
          {huidigeDag.acsiCamping && (
            <div className="bg-[#F0F7F7] border border-[#0B7A7B]/30 p-4 sm:p-5 rounded-2xl space-y-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-[#0B7A7B] text-white flex items-center justify-center shrink-0 shadow-sm">
                    <Tent className="w-6 h-6" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[10px] font-black text-[#0B7A7B] uppercase tracking-wider block">
                      {isHotelVerblijfType ? 'Aanbevolen accommodatie (einde van de dag)' : 'Aanbevolen verblijf (einde van de dag)'}
                    </span>
                    <h4 className="font-extrabold text-sm sm:text-base text-[#0B2735] truncate">{huidigeDag.acsiCamping.naam}</h4>
                    <p className="text-[11px] text-emerald-700 font-bold flex items-center gap-1 mt-0.5">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>{huidigeDag.acsiCamping.kenmerk || 'ACSI Geverifieerd • Geschikt voor campers ✓'}</span>
                    </p>
                  </div>
                </div>

                {/* Duidelijke niet-overlappende actieknoppen */}
                <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-end pt-1 sm:pt-0">
                  <button
                    type="button"
                    onClick={() => setShowCampingPicker(!showCampingPicker)}
                    className="px-3.5 py-2 rounded-xl bg-white border border-gray-200 hover:bg-gray-100 text-[#0B2735] text-xs font-bold transition flex items-center gap-1.5 shadow-2xs cursor-pointer"
                  >
                    <span>{isHotelVerblijfType ? 'Ander verblijf' : 'Andere camping'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => startNavigatie(huidigeDag.acsiCamping.naam)}
                    className="px-3.5 py-2 rounded-xl bg-[#0B2735] hover:bg-black text-white text-xs font-bold transition flex items-center gap-1.5 shadow-sm cursor-pointer"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    <span>Navigeer</span>
                  </button>
                  <a
                    href={huidigeDag.acsiCamping.affiliateUrl || 'https://www.acsi.eu'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3.5 py-2 rounded-xl bg-[#0B7A7B] hover:bg-teal-700 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-sm cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Boek</span>
                  </a>
                </div>
              </div>

              {/* INTERACTIEVE VERBLIJFSDUUR SELECTOR PER CAMPING */}
              <div className="pt-3 border-t border-[#0B7A7B]/20 flex flex-wrap items-center justify-between gap-3 text-xs">
                <span className="font-bold text-[#0B2735] flex items-center gap-1.5">
                  <CalendarCheck className="w-4 h-4 text-[#0B7A7B]" /> Aantal nachten op deze camping:
                </span>

                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4].map((nachten) => (
                    <button
                      key={nachten}
                      type="button"
                      onClick={() => veranderNachten(nachten)}
                      className={`px-3 py-1 rounded-xl font-bold transition text-xs cursor-pointer ${
                        (huidigeDag.aantalNachten || 1) === nachten 
                          ? 'bg-[#0B7A7B] text-white shadow-xs' 
                          : 'bg-white text-gray-700 hover:bg-gray-100 border border-gray-200'
                      }`}
                    >
                      {nachten} {nachten === 1 ? 'nacht' : 'nachten'}
                    </button>
                  ))}
                </div>
              </div>

              {/* ANDERE CAMPING KIEZEN DRAWER */}
              {showCampingPicker && (
                <div className="bg-white p-3.5 rounded-2xl border border-gray-200 shadow-sm space-y-2.5 animate-fadeIn">
                  <p className="text-[11px] font-black text-gray-500 uppercase">Kies een alternatieve ACSI-camping in de regio:</p>
                  <div className="space-y-1.5">
                    {REGIO_ACSI_CAMPINGS.map((c, i) => (
                      <div key={i} className="p-2.5 rounded-xl border border-gray-200 hover:border-[#0B7A7B] flex items-center justify-between gap-2 text-xs transition">
                        <div>
                          <p className="font-extrabold text-[#0B2735]">{c.naam}</p>
                          <p className="text-[10px] text-gray-500">{c.kenmerk}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => kiesAndereCamping(c)}
                          className="px-3 py-1 rounded-lg bg-[#0B7A7B] text-white text-[11px] font-bold hover:bg-teal-700 transition cursor-pointer"
                        >
                          Selecteer
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

                  </div>

        {/* HIGH END FOOTER MET DIRECTE GOOGLE MAPS ROUTE KNOP */}
        <div className="p-4 sm:px-7 sm:py-4 bg-gray-50 border-t border-gray-150 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          <div className="flex w-full sm:w-auto sm:flex-1 items-center gap-1.5">
            <button
              type="button"
              onClick={() => startNavigatie(huidigeDag.acsiCamping?.naam || huidigeDag.eindpunt || huidigeDag.titel)}
              className="flex-1 bg-[#0B7A7B] hover:bg-teal-700 text-white py-3 px-5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 shadow-md transition cursor-pointer"
            >
              <Navigation className="w-4 h-4" />
              <span>{navStandaard ? `Navigeer met ${navigatieAppInfo(navStandaard).label}` : 'Navigeer'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => openDagNavigatie(
                huidigeDag.acsiCamping?.naam || huidigeDag.eindpunt || huidigeDag.titel,
                true,
                huidigeDag.acsiCamping && typeof huidigeDag.acsiCamping === 'object'
                  ? { lat: huidigeDag.acsiCamping.lat, lng: huidigeDag.acsiCamping.lng ?? huidigeDag.acsiCamping.lon }
                  : undefined
              )}
              aria-label="Kies navigatie-app"
              title="Kies navigatie-app"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-[#0B2735] border border-gray-200 hover:bg-gray-100 shadow-sm transition cursor-pointer"
            >
              <ChevronDown className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={sluitHandler}
            className="w-full sm:w-auto px-5 py-3 rounded-xl bg-white hover:bg-gray-100 text-[#0B2735] text-xs font-bold border border-gray-200 transition cursor-pointer text-center"
          >
            Sluiten
          </button>
        </div>

      </div>
    </div>
  );
}
