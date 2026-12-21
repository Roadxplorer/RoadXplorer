import { Info } from 'lucide-react';
import { PREMIUM_PANE_CLASS } from '../style-utils';
import { zonderMatchPunten } from '../helpers';

interface MatchDetailModalProps {
  matchDetailVoertuig: any;
  onClose: () => void;
}

export default function MatchDetailModal({ matchDetailVoertuig, onClose }: MatchDetailModalProps) {
  if (!matchDetailVoertuig) return null;
  return (
                  <div className="fixed inset-0 z-[60] flex items-center justify-center pointer-events-none p-4">
                    <div className="bg-white rounded-2xl border border-[#0B7A7B] p-6 max-w-md w-full max-h-[80vh] overflow-y-auto shadow-xl pointer-events-auto animate-slide-up">
                      <div className="flex items-start justify-between mb-4">
                        <div className="flex items-center gap-3">
                          <div className="bg-[#0B7A7B]/10 text-[#0B7A7B] rounded-full p-2">
                            <Info className="w-5 h-5" />
                          </div>
                          <div>
                            <h3 className="font-extrabold text-[#0B2735] text-base">Match Score Details</h3>
                            <p className="text-[11px] text-gray-600 mt-0.5">{matchDetailVoertuig.title}</p>
                          </div>
                        </div>
                        <button 
                          type="button" 
                          onClick={() => onClose()} 
                          className="text-gray-400 hover:text-gray-600 text-xl leading-none p-1"
                        >
                          &times;
                        </button>
                      </div>
                      
                      <div className="space-y-3 mb-4">
                            <div className="rounded-xl border border-[#0B7A7B]/15 bg-gradient-to-br from-white to-[#F4FAF9] p-3">
                          <p className="text-[10px] font-bold text-[#0B7A7B] uppercase mb-1">AI Match Score</p>
                          <p className="text-3xl font-extrabold text-[#0B7A7B]">{matchDetailVoertuig.matchPct || 0}%</p>
                          <p className="text-[11px] text-gray-500 mt-1">{zonderMatchPunten(matchDetailVoertuig.aiReden || 'Geen toelichting beschikbaar')}</p>
                        </div>
                        
                        {(matchDetailVoertuig.alleRedenen && matchDetailVoertuig.alleRedenen.length > 0) && (
                          <div className="space-y-2">
                            <p className="text-[10px] font-bold text-gray-500 uppercase">Waarom deze score?</p>
                            {matchDetailVoertuig.alleRedenen.map((redenering: string, idx: number) => (
                              <div key={idx} className={`rounded-xl p-3 ${PREMIUM_PANE_CLASS}`}>
                                <p className="text-[10px] text-[#0B2735] leading-relaxed">{zonderMatchPunten(redenering)}</p>
                              </div>
                            ))}
                          </div>
                        )}
                        
                        {(!matchDetailVoertuig.alleRedenen || matchDetailVoertuig.alleRedenen.length === 0) && (
                          <div className={`rounded-xl p-3 ${PREMIUM_PANE_CLASS}`}>
                            <p className="text-[10px] text-gray-500 text-center">Geen gedetailleerde redeneringen beschikbaar voor dit voertuig.</p>
                          </div>
                        )}
                      </div>
    
                      <div className="flex items-center justify-end pt-4 border-t border-gray-100">
                        <button 
                          type="button" 
                          onClick={() => onClose()} 
                          className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#0B7A7B] hover:bg-[#0B4455] transition shadow"
                        >
                          Sluiten
                        </button>
                      </div>
                    </div>
                  </div>
  );
}
