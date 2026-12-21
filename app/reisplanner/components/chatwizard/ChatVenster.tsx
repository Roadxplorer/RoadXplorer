import type React from 'react';

interface ChatBericht {
  id?: string | number;
  afzender?: string;
  tekst?: string;
}

interface ChatVensterProps {
  chatContainerRef: React.RefObject<HTMLDivElement | null>;
  zichtbareBerichten: ChatBericht[];
  gebruikersNaam: string;
  rexTypt: boolean;
  gebezigdeTekst: string;
  remoteTyptTekst?: string;
  isSharedMode?: boolean;
  rexTyptRemote?: boolean;
  penHolderTypt?: boolean;
}

export default function ChatVenster({
  chatContainerRef,
  zichtbareBerichten,
  gebruikersNaam,
  rexTypt,
  gebezigdeTekst,
  remoteTyptTekst,
  isSharedMode,
  rexTyptRemote,
  penHolderTypt,
}: ChatVensterProps) {
  return (
              <div ref={chatContainerRef} data-geen-pen className="relative w-full bg-white/90 backdrop-blur-xl rounded-2xl sm:rounded-3xl border border-[#0B7A7B]/10 shadow-[0_10px_40px_-16px_rgba(11,39,53,0.28)] p-3.5 sm:p-5 space-y-3 max-h-[44dvh] sm:max-h-[380px] overflow-y-auto overscroll-contain scroll-smooth-touch">
              <div className="absolute inset-0 rounded-3xl bg-gradient-to-br from-white/40 via-transparent to-transparent pointer-events-none" />
              {zichtbareBerichten.map((msg: any) => (
                <div key={msg.id} className={`flex items-start gap-3 ${msg.afzender === 'gebruiker' ? 'flex-row-reverse' : ''}`}>
                  <div className={`w-9 h-9 sm:w-11 sm:h-11 rounded-full flex items-center justify-center text-xs sm:text-sm font-bold shrink-0 shadow-lg overflow-hidden ${msg.afzender === 'rex' ? 'bg-white' : 'bg-gradient-to-br from-[#D6A23A] to-[#B8892F] text-[#0B2735]'}`}>
                    {msg.afzender === 'rex' ? <img src="/chat-avatar.jpg" alt="ReX" className="w-full h-full object-contain" /> : (gebruikersNaam ? gebruikersNaam.charAt(0).toUpperCase() : 'U')}
                  </div>
                  <div className={`max-w-[85%] rounded-3xl px-4 py-3 text-xs sm:text-sm leading-relaxed shadow-lg ${msg.afzender === 'rex' ? 'bg-white/90 backdrop-blur-sm text-[#0B2735] rounded-tl-sm border border-white/80' : 'bg-gradient-to-br from-[#0B2735] to-[#071F29] text-white rounded-tr-sm'}`}>
                    <p>{msg.tekst}</p>
                  </div>
                </div>
              ))}
    
              {(() => {
                // Eigen typ-animatie (bijv. de persoonlijke intro) gaat altijd
                // vóór een remote typindicator, anders kan de naam van de
                // reisgenoot kort in jouw ReX-bubbel verschijnen.
                const lokaleTypActief = Boolean(rexTypt && gebezigdeTekst);
                const typTekst = String(lokaleTypActief ? gebezigdeTekst : remoteTyptTekst || '').replace(/\s+/g, ' ').trim().toLowerCase();
                const staatAlInChat = typTekst.length > 0 && zichtbareBerichten.some(
                  (m: any) => m?.afzender === 'rex' && String(m?.tekst || '').replace(/\s+/g, ' ').trim().toLowerCase() === typTekst
                );
                const toonLokaleTyp = lokaleTypActief && !staatAlInChat;
                const toonRemoteTyp = !toonLokaleTyp && Boolean(isSharedMode && rexTyptRemote && remoteTyptTekst) && !staatAlInChat;
                if (toonLokaleTyp || toonRemoteTyp) {
                  return (
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-white flex items-center justify-center text-xs sm:text-sm shrink-0 shadow-lg overflow-hidden"><img src="/chat-avatar.jpg" alt="ReX" className="w-full h-full object-contain" /></div>
                      <div className="max-w-[85%] bg-white/90 backdrop-blur-sm text-[#0B2735] rounded-3xl rounded-tl-sm px-4 py-3 text-xs sm:text-sm border border-white/80">
                        <p>{toonLokaleTyp ? gebezigdeTekst : remoteTyptTekst}<span className="inline-block w-1.5 h-3.5 bg-gradient-to-b from-[#0B7A7B] to-[#054849] ml-1 animate-pulse"></span></p>
                      </div>
                    </div>
                  );
                }
                if (!rexTypt && penHolderTypt) {
                  // Viewer in gedeelde modus: ReX typt bij de penhouder (presence-flag),
                  // zodat ook de meekijker ziet dat ReX bezig is.
                  return (
                    <div className="flex items-start gap-3">
                      <div className="w-11 h-11 rounded-full bg-white flex items-center justify-center text-sm shrink-0 shadow-lg overflow-hidden"><img src="/chat-avatar.jpg" alt="ReX" className="w-full h-full object-contain" /></div>
                      <div className="max-w-[85%] bg-white/90 backdrop-blur-sm text-[#0B2735] rounded-3xl rounded-tl-sm px-4 py-3 text-xs sm:text-sm border border-white/80">
                        <p>ReX typt<span className="animate-pulse">.</span><span className="animate-pulse" style={{ animationDelay: '0.2s' }}>.</span><span className="animate-pulse" style={{ animationDelay: '0.4s' }}>.</span></p>
                      </div>
                    </div>
                  );
                }
                return null;
              })()}
            </div>
  );
}
