'use client';

import { Check, X, Loader2, KeyRound, Copy, Mail, Phone, Link2 } from 'lucide-react';
import type { Dispatch, SetStateAction } from 'react';

interface ReiscodeModalProps {
  deelReiscodeWhatsApp: () => void;
  kopieerReiscode: (soort: "code" | "link") => Promise<void>;
  reisCode: string | null;
  reiscodeBezig: boolean;
  reiscodeEmails: string;
  reiscodeGekopieerd: string | null;
  reiscodeGroep: string;
  reiscodeMelding: string | null;
  reiscodeOwnerEmail: string;
  reiscodeResultaten: { email: string; ok: boolean; fout?: string | undefined; }[];
  reiscodeUrl: string;
  setReiscodeEmails: Dispatch<SetStateAction<string>>;
  setReiscodeOwnerEmail: Dispatch<SetStateAction<string>>;
  setShowReiscodeModal: Dispatch<SetStateAction<boolean>>;
  showReiscodeModal: boolean;
  stuurReiscodeBevestigingen: () => Promise<void>;
}

export default function ReiscodeModal({ deelReiscodeWhatsApp, kopieerReiscode, reisCode, reiscodeBezig, reiscodeEmails, reiscodeGekopieerd, reiscodeGroep, reiscodeMelding, reiscodeOwnerEmail, reiscodeResultaten, reiscodeUrl, setReiscodeEmails, setReiscodeOwnerEmail, setShowReiscodeModal, showReiscodeModal, stuurReiscodeBevestigingen }: ReiscodeModalProps) {
  return (
    <>
      {/* ============================================================== */}
      {/* MODAL: REISCODE DELEN & BEVESTIGEN                             */}
      {/* ============================================================== */}
      {showReiscodeModal && reisCode && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md p-3 sm:p-6 overflow-y-auto print:hidden" data-html2canvas-ignore="true">
          <div className="bg-white rounded-2xl max-w-lg w-full mx-auto shadow-2xl border border-gray-200 overflow-hidden">
            <div className="p-5 bg-gradient-to-r from-[#0E2931] via-[#0B2735] to-[#0E2931] text-white flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] uppercase font-extrabold tracking-[0.16em] text-[#E9C16F]">Opslaan &amp; bevestigen</p>
                <h3 className="text-lg font-black flex items-center gap-2"><KeyRound className="w-4 h-4 text-[#E9C16F]" /> Reiscode &amp; reizigers</h3>
                <p className="text-[11px] text-teal-100/80 mt-1">Deel de code of stuur een bevestiging per e-mail.</p>
              </div>
              <button type="button" onClick={() => setShowReiscodeModal(false)} aria-label="Reiscode sluiten" className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer shrink-0"><X className="w-4 h-4 text-white" /></button>
            </div>
            <div className="p-4 sm:p-5 space-y-4 max-h-[70vh] overflow-y-auto">
              <div className="rounded-2xl bg-[#FAF6EC] border-2 border-dashed border-[#D6A23A]/60 p-4 text-center">
                <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#9A7F4C]">Reiscode</p>
                <p className="text-3xl font-black tracking-[0.2em] font-mono text-[#0B2735] mt-1">{reiscodeGroep}</p>
                <p className="text-[10px] text-gray-500 mt-1 break-all">{reiscodeUrl}</p>
                <div className="flex flex-wrap justify-center gap-2 mt-3">
                  <button type="button" onClick={() => void kopieerReiscode('code')} className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-gray-200 hover:bg-gray-50 px-3 py-2 text-[11px] font-bold text-[#0B2735] cursor-pointer min-h-10">
                    {reiscodeGekopieerd === 'code' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    {reiscodeGekopieerd === 'code' ? 'Gekopieerd' : 'Kopieer code'}
                  </button>
                  <button type="button" onClick={() => void kopieerReiscode('link')} className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-gray-200 hover:bg-gray-50 px-3 py-2 text-[11px] font-bold text-[#0B2735] cursor-pointer min-h-10">
                    {reiscodeGekopieerd === 'link' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Link2 className="w-3.5 h-3.5" />}
                    {reiscodeGekopieerd === 'link' ? 'Gekopieerd' : 'Kopieer link'}
                  </button>
                  <button type="button" onClick={deelReiscodeWhatsApp} className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 px-3 py-2 text-[11px] font-black text-white cursor-pointer min-h-10 shadow-sm">
                    <Phone className="w-3.5 h-3.5" /> Deel via WhatsApp
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border border-gray-200 p-4 space-y-2.5">
                <p className="text-xs font-black text-[#0B2735] flex items-center gap-1.5"><Mail className="w-3.5 h-3.5 text-[#0B7A7B]" /> Bevestiging per e-mail</p>
                <p className="text-[10px] text-gray-500">Vul e-mailadressen van je reisgenoten in (gescheiden door komma's, max. 5). Zij ontvangen de reiscode en een directe link.</p>
                <textarea
                  rows={2}
                  value={reiscodeEmails}
                  onChange={(e) => setReiscodeEmails(e.target.value)}
                  placeholder="naam@voorbeeld.nl, partner@voorbeeld.nl"
                  className="w-full rounded-xl border border-gray-200 bg-[#F8FAFB] px-3 py-2 text-xs font-semibold outline-none focus:border-[#0B7A7B]"
                />
                <input
                  type="email"
                  value={reiscodeOwnerEmail}
                  onChange={(e) => setReiscodeOwnerEmail(e.target.value)}
                  placeholder="Je eigen e-mail (optioneel, voor herstel als je de code kwijt bent)"
                  className="w-full rounded-xl border border-gray-200 bg-[#F8FAFB] px-3 py-2 text-xs font-semibold outline-none focus:border-[#0B7A7B]"
                />
                <button
                  type="button"
                  disabled={reiscodeBezig}
                  onClick={() => void stuurReiscodeBevestigingen()}
                  className="w-full rounded-xl bg-[#0B2735] hover:bg-[#0B4455] text-white text-xs font-black py-3 disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2"
                >
                  {reiscodeBezig ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
                  {reiscodeBezig ? 'Bezig met versturen…' : 'Stuur bevestigingsmails'}
                </button>
                {reiscodeMelding && <p className="text-[11px] font-bold text-[#0B4455]">{reiscodeMelding}</p>}
                {reiscodeResultaten.length > 0 && (
                  <ul className="space-y-1.5 pt-1">
                    {reiscodeResultaten.map((r, i) => (
                      <li key={i} className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-semibold text-gray-700 truncate">{r.email}</span>
                        <span className={`font-black ${r.ok ? 'text-emerald-600' : 'text-rose-600'}`}>{r.ok ? '✓ verzonden' : `mislukt${r.fout ? ': ' + r.fout : ''}`}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <p className="text-[10px] leading-relaxed text-gray-500">
                E-mails worden server-side via Resend verstuurd. Bewaar de reiscode goed of laat hem naar je eigen e-mail sturen.
              </p>
            </div>
            <div className="px-5 py-3 bg-gray-50 border-t border-gray-200 flex justify-end">
              <button type="button" onClick={() => setShowReiscodeModal(false)} className="bg-[#0B7A7B] hover:bg-teal-700 text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer">Sluiten</button>
            </div>
          </div>
        </div>
      )}

    </>
  );
}
