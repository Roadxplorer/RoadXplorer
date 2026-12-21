import { AlertTriangle, Info } from 'lucide-react';
import { PREMIUM_PANE_CLASS } from '../style-utils';

interface MatchWarningModalProps {
  showMatchWarning: boolean;
  pendingVoertuig: any;
  geschikteVoertuigen: any[];
  onAnnuleren: () => void;
  onTochKiezen: () => void;
}

export default function MatchWarningModal({
  showMatchWarning,
  pendingVoertuig,
  geschikteVoertuigen,
  onAnnuleren,
  onTochKiezen,
}: MatchWarningModalProps) {
  if (!showMatchWarning || !pendingVoertuig) return null;
  return (
                  <div className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none">
                    <div className="bg-white rounded-2xl border border-[#0B7A7B] p-6 max-w-md w-full mx-4 shadow-xl pointer-events-auto">
                      <div className="flex items-start gap-3 mb-4">
                        <div className="bg-rose-50 text-rose-600 rounded-full p-2">
                          <AlertTriangle className="w-5 h-5" />
                        </div>
                        <div>
                          <h3 className="font-extrabold text-[#0B2735] text-base">Niet de hoogste Match score</h3>
                          <p className="text-[11px] text-gray-600 mt-1">
                            {pendingVoertuig.title} heeft een match van {pendingVoertuig.matchPct || 80}%, maar er is een betere optie beschikbaar.
                          </p>
                        </div>
                      </div>
                      
                      <div className="space-y-3 mb-4">
                        <div className={`rounded-xl p-3 ${PREMIUM_PANE_CLASS}`}>
                          <p className="text-[10px] font-bold text-gray-500 uppercase mb-1">Jouw keuze:</p>
                          <p className="text-xs font-bold text-[#0B2735]">{pendingVoertuig.title}</p>
                          <p className="text-[10px] text-rose-600 font-semibold mt-1">{pendingVoertuig.matchPct || 80}% match</p>
                        </div>
                        
                        {(() => {
                          const bestMatch = Math.max(...geschikteVoertuigen.map((x: any) => x.matchPct || 0));
                          const bestVoertuig = geschikteVoertuigen.find((x: any) => (x.matchPct || 0) === bestMatch);
                          if (bestVoertuig && bestVoertuig.id !== pendingVoertuig.id) {
                            return (
                              <div className="bg-emerald-50 rounded-xl p-3 border border-emerald-200">
                                <p className="text-[10px] font-bold text-emerald-800 uppercase mb-1">Betere match:</p>
                                <p className="text-xs font-bold text-[#0B2735]">{bestVoertuig.title}</p>
                                <p className="text-[10px] text-emerald-700 font-semibold mt-1">{bestMatch}% match</p>
                                {bestVoertuig.aiReden && (
                                  <p className="text-[10px] text-emerald-700 mt-1">
                                    <Info className="w-3 h-3 inline shrink-0" /> {bestVoertuig.aiReden}
                                  </p>
                                )}
                              </div>
                            );
                          }
                          return null;
                        })()}
                      </div>
    
                      <div className="flex items-center justify-between pt-4 border-t border-gray-100">
                        <button 
                          type="button" 
                          onClick={onAnnuleren}
                          className="px-4 py-2.5 rounded-xl text-xs font-bold text-gray-500 hover:text-[#0B2735] transition"
                        >
                          Annuleren
                        </button>
                        <button 
                          type="button" 
                          onClick={onTochKiezen}
                          className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#0B7A7B] hover:bg-[#0B4455] transition shadow"
                        >
                          Toch kiezen
                        </button>
                      </div>
                    </div>
                  </div>
  );
}
