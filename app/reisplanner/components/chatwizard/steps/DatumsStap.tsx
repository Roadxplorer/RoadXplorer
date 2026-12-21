import type React from 'react';
import { DayPicker } from 'react-day-picker';
import { parseISO, format } from 'date-fns';
import { nl } from 'date-fns/locale';
import { Calendar, Sparkles, AlertTriangle } from 'lucide-react';
import { PREMIUM_PANE_CLASS, bevestigKnopClass } from '../style-utils';
import type { ReisProfiel } from '../types';

interface DatumsStapProps {
  profiel: ReisProfiel;
  setProfiel: React.Dispatch<React.SetStateAction<any>>;
  visibleMonth?: Date | null;
  setVisibleMonth?: (maand: Date | null) => void;
  isSharedMode?: boolean;
  sharedToken?: string | null;
  broadcastKalenderMaand?: (token: string, maand: Date) => Promise<void>;
  seizoenKaarten: React.ReactNode;
  landenBlokkade: string | null;
  meerlandenLijst: string[];
  meerlandenWaarschuwingenLijst: { id?: string; titel?: string; tekst?: string }[];
  heeftWeinigNachten: boolean;
  meerlandenAkkoord: boolean;
  setMeerlandenAkkoord: (value: boolean) => void;
  handleBevestigDatums: () => void;
}

export default function DatumsStap({
  profiel,
  setProfiel,
  visibleMonth,
  setVisibleMonth,
  isSharedMode,
  sharedToken,
  broadcastKalenderMaand,
  seizoenKaarten,
  landenBlokkade,
  meerlandenLijst,
  meerlandenWaarschuwingenLijst,
  heeftWeinigNachten,
  meerlandenAkkoord,
  setMeerlandenAkkoord,
  handleBevestigDatums,
}: DatumsStapProps) {
  return (
                  <div className="space-y-4">
                    <div className={`p-4 ${PREMIUM_PANE_CLASS}`}>
                      <div className="flex items-center gap-2 mb-3">
                        <Calendar className="w-4 h-4 text-[#0B7A7B]" />
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-[#0B7A7B]/80 mb-0 shrink-0">Reisdatum</label>
                      </div>
                      <label className="mb-3 flex items-start gap-3 rounded-xl border border-[#0B2735]/10 bg-white p-3 cursor-pointer shadow-[0_8px_20px_-18px_rgba(11,39,53,0.4)]">
                        <input
                          type="checkbox"
                          checked={Boolean(profiel.datumsFlexibel)}
                          onChange={(e) => {
                            const flexibel = e.currentTarget.checked;
                            setProfiel((p: Record<string, unknown>) => ({
                              ...p,
                              datumsFlexibel: flexibel,
                              startDatum: flexibel ? '' : p.startDatum,
                              eindDatum: flexibel ? '' : p.eindDatum,
                              totaalNachten: flexibel ? p.totaalNachten : 0,
                            }));
                          }}
                          className="mt-0.5 h-4 w-4 accent-[#0B7A7B]"
                        />
                        <span>
                          <span className="block text-xs font-bold text-[#0B2735]">Mijn reisdata zijn flexibel</span>
                          <span className="mt-0.5 block text-[11px] text-gray-500">Kies dan alleen een geschatte reisduur.</span>
                        </span>
                      </label>
    
                      {profiel.datumsFlexibel ? (
                        <div className="rounded-2xl border border-[#0B2735]/10 bg-white p-4">
                          <label htmlFor="geschatte-reisduur" className="mb-2 block text-xs font-bold text-[#0B2735]">
                            Hoeveel nachten willen jullie ongeveer reizen?
                          </label>
                          <div className="flex items-center gap-2">
                            <input
                              id="geschatte-reisduur"
                              type="number"
                              min={1}
                              max={60}
                              step={1}
                              value={profiel.totaalNachten || ''}
                              onChange={(e) => {
                                const nachten = Number(e.currentTarget.value) || 0;
                                setProfiel((p: Record<string, unknown>) => ({
                                  ...p,
                                  totaalNachten: Math.min(60, Math.max(0, Math.floor(nachten))),
                                }));
                              }}
                              className="w-24 rounded-xl border border-[#0B2735]/10 bg-white px-3 py-2 text-sm font-bold text-[#0B2735] outline-none transition-colors focus:border-[#0B7A7B]/50"
                            />
                            <span className="text-xs font-medium text-gray-600">nachten (1–60)</span>
                          </div>
                          <p className="mt-2 text-[11px] text-gray-500">De route wordt alvast op deze geschatte duur afgestemd; exacte data kun je later toevoegen.</p>
                        </div>
                      ) : (
                        <div className="bg-white rounded-2xl border border-[#0B2735]/10 p-3 shadow-[0_10px_26px_-20px_rgba(11,39,53,0.4)] overflow-x-auto">
                        <DayPicker
                          mode="range"
                          numberOfMonths={1}
                          month={visibleMonth ?? (profiel.startDatum ? parseISO(profiel.startDatum) : new Date())}
                          onMonthChange={(maand) => {
                            setVisibleMonth?.(maand);
                            if (isSharedMode && sharedToken && broadcastKalenderMaand) {
                              void broadcastKalenderMaand(sharedToken, maand);
                            }
                          }}
                          locale={nl}
                          weekStartsOn={1}
                          formatters={{
                            formatWeekdayName: (date) => ['Zo', 'Ma', 'Di', 'Wo', 'Do', 'Vr', 'Za'][date.getDay()],
                          }}
                          selected={{
                            from: profiel.startDatum ? parseISO(profiel.startDatum) : undefined,
                            to: profiel.eindDatum ? parseISO(profiel.eindDatum) : undefined,
                          }}
                          onSelect={(range) => {
                            setProfiel((p: any) => ({
                              ...p,
                              datumsFlexibel: false,
                              startDatum: range?.from ? format(range.from, 'yyyy-MM-dd') : '',
                              eindDatum: range?.to ? format(range.to, 'yyyy-MM-dd') : '',
                              totaalNachten: range?.from && range?.to ? p.totaalNachten : 0,
                            }));
                          }}
                          disabled={{ before: new Date() }}
                          showOutsideDays={false}
                          classNames={{
                            root: 'rdp',
                            month: 'space-y-2',
                            months: 'relative flex flex-row gap-4 justify-center',
                            month_caption: 'flex items-center justify-center py-1 px-16',
                            caption_label: 'font-bold text-sm text-[#0B2735]',
                            nav: 'absolute top-0 left-0 z-10 flex items-center gap-1',
                            button_previous: 'p-1.5 rounded-lg hover:bg-gray-100 text-[#0B7A7B] transition',
                            button_next: 'p-1.5 rounded-lg hover:bg-gray-100 text-[#0B7A7B] transition',
                            weeks: 'flex flex-col gap-1.5 min-h-[15rem]',
                            week: 'flex gap-[2px]',
                            weekdays: 'flex gap-[2px]',
                            weekday: 'w-[1.75rem] sm:w-[2rem] md:w-[2.2rem] text-center text-[10px] font-bold text-gray-500 uppercase',
                            day: 'w-[1.75rem] sm:w-[2rem] md:w-[2.2rem] h-[1.75rem] sm:h-[2rem] md:h-[2.2rem] flex items-center justify-center text-xs font-medium text-[#0B2735] rounded-lg hover:bg-[#0B7A7B]/10 transition',
                            day_button: 'w-full h-full flex items-center justify-center',
                            selected: 'bg-[#0B7A7B] text-white hover:bg-[#0B4455]',
                            range_start: 'bg-[#0B7A7B] text-white rounded-l-lg',
                            range_end: 'bg-[#0B7A7B] text-white rounded-r-lg',
                            range_middle: 'bg-[#0B7A7B]/20 text-[#0B7A7B] rounded-none',
                            today: 'ring-2 ring-[#D6A23A]',
                            outside: 'text-gray-300',
                            disabled: 'text-gray-300 cursor-not-allowed opacity-50 line-through',
                          }}
                        />
                      </div>
                      )}
                    </div>
    
                    {/* Live calculation preview */}
                    {profiel.totaalNachten > 0 && (
                      <div className="bg-[#EEF9F9] border border-teal-200 rounded-2xl px-4 py-3 flex items-center gap-3">
                        <Sparkles className="w-4 h-4 text-[#0B7A7B] shrink-0" />
                        <div>
                          <p className="text-xs font-extrabold text-[#0B2735]">{profiel.datumsFlexibel ? 'Circa ' : ''}{profiel.totaalNachten} nachten — {profiel.totaalNachten >= 14 ? 'een volwaardige rondreis!' : profiel.totaalNachten >= 7 ? 'een mooie vakantielengte.' : 'compact en krachtig.'}</p>
                          <p className="text-[11px] text-[#0B7A7B] font-medium">ReX plant ca. {Math.max(Math.round(profiel.totaalNachten * 0.75), 3)} etappes voor deze reisduur.</p>
                        </div>
                      </div>
                    )}
    
                    {seizoenKaarten}
    
                    {landenBlokkade && (
                      <div className="rounded-2xl border border-rose-300/80 bg-rose-50 p-4 space-y-1.5" role="alert">
                        <p className="text-xs font-extrabold text-rose-900 flex items-center gap-1.5">
                          <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" /> Landen niet combineerbaar
                        </p>
                        <p className="text-[11px] font-semibold text-rose-900/90 leading-snug">{landenBlokkade}</p>
                      </div>
                    )}
    
                    {!landenBlokkade && meerlandenLijst.length >= 2 && meerlandenWaarschuwingenLijst.length > 0 && (
                      <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 space-y-2.5">
                        <p className="text-xs font-extrabold text-[#0B2735]">Let op: reisduur en landen</p>
                        <ul className="space-y-1.5">
                          {meerlandenWaarschuwingenLijst.map((w) => (
                            <li key={w.id} className="text-[11px] text-amber-950 flex items-start gap-2">
                              <span className="mt-1 w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                              <span><strong>{w.titel}:</strong> {w.tekst}</span>
                            </li>
                          ))}
                        </ul>
                        {heeftWeinigNachten && (
                          <label className="flex items-start gap-2.5 rounded-xl bg-white/80 border border-amber-200 p-2.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={meerlandenAkkoord}
                              onChange={(e) => setMeerlandenAkkoord(e.target.checked)}
                              className="mt-0.5 w-4 h-4 accent-[#0B2735]"
                            />
                            <span className="text-[11px] font-bold text-[#0B2735] leading-snug">
                              Ik begrijp dat er weinig nachten per land zijn; ReX plant kortere stops en verdeelt de dagen zo goed mogelijk.
                            </span>
                          </label>
                        )}
                      </div>
                    )}
    
                    <button 
                      onClick={handleBevestigDatums} 
                      disabled={Boolean(landenBlokkade) || (heeftWeinigNachten && !meerlandenAkkoord)}
                      className={bevestigKnopClass()}
                    >
                      Bevestig reisperiode &rarr;
                    </button>
                  </div>
  );
}
