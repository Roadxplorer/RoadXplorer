'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MessageCircle, X, Send, Phone, PhoneOff, Mic, MicOff, Volume2 } from 'lucide-react';
import { getClientId, type DeelChatBericht } from '@/lib/realtime-reisplannen';
import { Room, RoomEvent, Track } from 'livekit-client';
import type { RemoteParticipant, RemoteTrack, RemoteTrackPublication } from 'livekit-client';
import { DisconnectReason } from '@livekit/protocol';

function vibrate(pattern: number[]) {
  try {
    const nav = navigator as unknown as { vibrate?: (p: number[]) => boolean };
    if (typeof nav.vibrate === 'function') nav.vibrate(pattern);
  } catch {
  }
}

interface DeelChatProps {
  berichten: DeelChatBericht[];
  eigenNaam: string;
  onVerstuur: (tekst: string) => void | Promise<void>;
  relatieveTijd: (iso?: string | null) => string;
  sharedToken?: string | null;
  belEnabled?: boolean;
  belActiefNaam?: string | null;
  onBelAfwijzen?: () => void;
}

// Zwevende chatknop + uitklapbaar paneel voor de live samenwerking in
// gedeelde modus (lobby, ChatWizard en reisdashboard). Berichten lopen via
// de share-API + realtime-broadcast van de gedeelde reis.
export default function DeelChat({ berichten, eigenNaam, onVerstuur, relatieveTijd, sharedToken, belEnabled = false, belActiefNaam = null, onBelAfwijzen }: DeelChatProps) {
  const [open, setOpen] = useState(false);
  const [invoer, setInvoer] = useState('');
  // Id van het laatst gelezen bericht; bepaalt de ongelezen-teller.
  const [gelezenTot, setGelezenTot] = useState<string | null>(null);
  const [verstuurBezig, setVerstuurBezig] = useState(false);
  const verstuurBezigRef = useRef(false);
  const geinitRef = useRef(false);
  // Tijdstip van het allereerste renderen. Berichten met een tijdstip van
  // vóór dit moment zijn 'geschiedenis' (worden als gelezen gemarkeerd);
  // berichten ná dit moment kwamen live binnen en blijven ongelezen tot
  // het paneel wordt geopend. Zonder deze grens markeerde het
  // initialisatie-effect ook vers binnengekomen berichten als gelezen,
  // waardoor de popup/badge nooit afging voor het eerste bericht.
  const mountTijdRef = useRef<number>(Date.now());
  const lijstRef = useRef<HTMLDivElement>(null);
  // Id van het laatst ongelezen bericht waarvoor de popup is weggeklikt;
  // een nieuwer bericht toont de popup opnieuw (de badge blijft altijd staan).
  const [popupVerbergenId, setPopupVerbergenId] = useState<string | null>(null);
  const [belStatus, setBelStatus] = useState<'idle' | 'laden' | 'in-gesprek'>('idle');
  const [belMelding, setBelMelding] = useState<string | null>(null);
  const [belDeelnemers, setBelDeelnemers] = useState<{ id: string; naam: string }[]>([]);
  const [geluidAan, setGeluidAan] = useState(true);
  const [audioGeblokkeerd, setAudioGeblokkeerd] = useState(false);
  const [actieveSpreker, setActieveSpreker] = useState<string | null>(null);
  const belCallRef = useRef<any>(null);
  const belHeartbeatRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioContainerRef = useRef<HTMLDivElement | null>(null);
  const remoteAudioElsRef = useRef<Map<string, HTMLAudioElement>>(new Map());

  useEffect(() => {
    if (belActiefNaam) vibrate([200, 100, 200]);
  }, [belActiefNaam]);

  // Laatste verdedigingslinie tegen dubbele bubbles: één bericht per server-id.
  const zichtbareBerichten = useMemo(() => {
    const gezien = new Set<string>();
    return berichten.filter((bericht) => {
      if (!bericht.id || gezien.has(bericht.id)) return false;
      gezien.add(bericht.id);
      return true;
    });
  }, [berichten]);

  // Geschiedenis (berichten van vóór het laden van deze pagina) als gelezen
  // markeren bij het laden — geen valse badge. Berichten die pas ná het laden
  // binnenkomen blijven ongelezen, ook als het de allereerste batch is.
  useEffect(() => {
    if (!geinitRef.current && zichtbareBerichten.length > 0) {
      geinitRef.current = true;
      if (!open) {
        const grens = mountTijdRef.current;
        const voorMount = zichtbareBerichten.filter((b) => {
          const t = b.at ? new Date(b.at).getTime() : NaN;
          return Number.isFinite(t) && t <= grens;
        });
        if (voorMount.length > 0) {
          setGelezenTot(voorMount[voorMount.length - 1].id);
        }
      }
    }
  }, [zichtbareBerichten, open]);

  // Open paneel = alles gelezen; blijft meeschuiven bij nieuwe berichten.
  useEffect(() => {
    if (open && zichtbareBerichten.length > 0) {
      setGelezenTot(zichtbareBerichten[zichtbareBerichten.length - 1].id);
    }
  }, [open, zichtbareBerichten]);

  // Automatisch naar beneden scrollen bij nieuwe berichten / openen.
  useEffect(() => {
    if (!open) return;
    const container = lijstRef.current;
    if (container) {
      requestAnimationFrame(() => {
        container.scrollTop = container.scrollHeight;
      });
    }
  }, [open, zichtbareBerichten]);

  // Ongelezen berichten van reisgenoten (paneel dicht). De popup hieronder
  // toont structureel het laatste ongelezen bericht + de teller zolang er
  // iets ongelezen is — hij verdwijnt niet vanzelf.
  const ongelezenLijst = useMemo(() => {
    if (open) return [] as DeelChatBericht[];
    const idx = zichtbareBerichten.findIndex((b) => b.id === gelezenTot);
    const nieuw = idx >= 0 ? zichtbareBerichten.slice(idx + 1) : zichtbareBerichten;
    return nieuw.filter((b) => !eigenNaam || b.by !== eigenNaam);
  }, [zichtbareBerichten, gelezenTot, open, eigenNaam]);

  const ongelezen = ongelezenLijst.length;
  const laatsteOngelezen = ongelezenLijst[ongelezenLijst.length - 1] ?? null;
  const toonPopup = !open && laatsteOngelezen !== null && laatsteOngelezen.id !== popupVerbergenId;

  const verstuur = async (e: React.FormEvent) => {
    e.preventDefault();
    const tekst = invoer.trim();
    if (!tekst || verstuurBezigRef.current) return;
    verstuurBezigRef.current = true;
    setVerstuurBezig(true);
    try {
      await onVerstuur(tekst);
      setInvoer('');
    } catch {
      // Invoer blijft staan, zodat het bericht eenvoudig opnieuw kan worden verstuurd.
    } finally {
      verstuurBezigRef.current = false;
      setVerstuurBezig(false);
    }
  };

  const meldBelSignaal = useCallback((aan: boolean) => {
    if (!sharedToken || !belEnabled) return;
    console.log('[BEL] meldBelSignaal called', { aan, naam: eigenNaam, clientId: getClientId() });
    void fetch(`/api/reisplannen/share/${encodeURIComponent(sharedToken)}/bel`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({ actie: 'signaal', aan, naam: eigenNaam || 'Reisgenoot', clientId: getClientId() }),
    }).then(async (res) => {
      console.log('[BEL] meldBelSignaal fetch response', { aan, ok: res.ok, status: res.status });
    }).catch((err) => {
      console.error('[BEL] meldBelSignaal fetch failed', { aan, error: err?.message || err });
    });
  }, [sharedToken, eigenNaam, belEnabled]);

  const verversBelDeelnemers = (room: Room) => {
  try {
    const deelnemers = Array.from(room.remoteParticipants.values()).map((p: RemoteParticipant) => ({
      id: p.identity,
      naam: p.name || 'Reisgenoot',
    })).filter((d: { id: string }) => d.id);
    setBelDeelnemers(deelnemers);
  } catch {
    // Deelnemerslijst is informatief; een fout mag het gesprek niet breken.
  }
};

const koppelRemoteAudio = (track: RemoteTrack | any, publication?: RemoteTrackPublication | any) => {
    try {
      if (!track || track.kind !== Track.Kind.Audio) return;
      const sleutel = String(publication?.trackSid || track.sid || track.mediaStreamTrack?.id || `${Date.now()}-${Math.random()}`);
      if (remoteAudioElsRef.current.has(sleutel)) return;
      const element = track.attach() as HTMLAudioElement;
      element.autoplay = true;
      element.volume = 1;
      element.setAttribute('playsinline', '');
      audioContainerRef.current?.appendChild(element);
      remoteAudioElsRef.current.set(sleutel, element);
      void element.play()
        .then(() => setAudioGeblokkeerd(false))
        .catch(() => { setAudioGeblokkeerd(true); });
      console.log('[BEL] Remote audio attached', { sleutel, kind: track.kind });
    } catch (e: any) {
      console.warn('[BEL] Remote audio attach mislukt:', e?.message || e);
    }
  };

  const koppelBestaandeRemoteAudio = (room: Room | null) => {
    if (!room) return;
    try {
      room.remoteParticipants.forEach((participant: RemoteParticipant) => {
        participant.audioTrackPublications.forEach((publication: RemoteTrackPublication) => {
          if (publication.track) {
            koppelRemoteAudio(publication.track, publication);
          } else if (publication.isSubscribed) {
            publication.setSubscribed(true);
          }
        });
      });
    } catch { /* informatief */ }
  };

  const ruimRemoteAudioOp = () => {
    remoteAudioElsRef.current.forEach((el) => {
      try { el.pause(); el.srcObject = null; el.remove(); } catch { /* al weg */ }
    });
    remoteAudioElsRef.current.clear();
  };

  const activeerAudio = useCallback(async (roomArg?: Room | null) => {
    const doel = roomArg || (belCallRef.current as Room | null);
    if (!doel) return;
    try {
      await doel.startAudio();
      const kanAfspelen = doel.canPlaybackAudio;
      setAudioGeblokkeerd(!kanAfspelen);
      if (kanAfspelen) {
        remoteAudioElsRef.current.forEach((el) => {
          void el.play().catch(() => { setAudioGeblokkeerd(true); });
        });
      }
    } catch {
      setAudioGeblokkeerd(true);
    }
  }, []);

  // Probeer audio vrij te geven bij de eerstvolgende tik tijdens het gesprek.
  useEffect(() => {
    if (belStatus !== 'in-gesprek') return;
    const ontgrendel = () => { void activeerAudio(); };
    window.addEventListener('pointerdown', ontgrendel, { capture: true });
    return () => window.removeEventListener('pointerdown', ontgrendel, { capture: true });
  }, [belStatus, activeerAudio]);

const stopBelRef = useRef<() => Promise<void>>(async () => {});

const stopBel = useCallback(async () => {
    console.log('[BEL] stopBel called');
    // Alleen afsluiten/signaal sturen als er daadwerkelijk een gesprek loopt;
    // de unmount-cleanup mag bij een inactieve chat geen bel-verzoek doen.
    if (!belCallRef.current && !belHeartbeatRef.current) {
      if (belStatus !== 'idle') setBelStatus('idle');
      return;
    }
    if (belHeartbeatRef.current) {
      clearInterval(belHeartbeatRef.current);
      belHeartbeatRef.current = null;
    }
    meldBelSignaal(false);
    // Parent-staat direct wissen, zodat de inkomende-bell banner weg is
    // voordat het realtime-signaal 'aan: false' binnengekomen is.
    onBelAfwijzen?.();
    const room = belCallRef.current as import('livekit-client').Room | null;
    belCallRef.current = null;
    if (room) {
      try { await room.disconnect(); } catch { /* al weg */ }
    }
    setBelStatus('idle');
    setBelDeelnemers([]);
    setActieveSpreker(null);
    setGeluidAan(true);
    setAudioGeblokkeerd(false);
  }, [meldBelSignaal, onBelAfwijzen, belStatus]);

  // stopBel lezen via een ref: de unmount-cleanup mag NOOIT via de
  // stopBel-identiteit (useCallback-deps) triggeren. Voorheen deed die
  // effect als dependency van stopBel, waardoor de parent's inline
  // onBelAfwijzen-prop de cleanup op elke parent-render uitvoerde →
  // stopBel() spontaan → room.disconnect() + bel_actief 'aan: false'.
  // Daardoor hing het gesprek zelf in de kring en werd de andere kant's
  // 'belt je'-melding meteen opgerold.
  useEffect(() => { stopBelRef.current = stopBel; }, [stopBel]);
  useEffect(() => () => { void stopBelRef.current(); }, []);

const startBel = async () => {
    console.log('[BEL] startBel called', { sharedToken, belStatus, eigenNaam });
    if (!sharedToken || belStatus !== 'idle') {
      console.log('[BEL] startBel aborted', { reason: !sharedToken ? 'no token' : 'status not idle' });
      return;
    }
    setBelStatus('laden');
    setBelMelding(null);
    setGeluidAan(true);
    setAudioGeblokkeerd(false);
    // LiveKit URL vooraf valideren: als deze ontbreekt kan de verbinding
    // nooit tot stand komen en zou het gesprek direct eindigen zonder
    // dat de andere gebruiker een melding krijgt.
    let liveKitUrl = process.env.NEXT_PUBLIC_LIVEKIT_URL || '';
    if (!liveKitUrl) {
      // Fallback naar runtimeconfiguratie (LIVEKIT_URL) zodat een ontbrekende
      // build-time NEXT_PUBLIC_LIVEKIT_URL niet direct bellen blokkeert.
      try {
        const configRes = await fetch('/api/livekit/config');
        const configData = await configRes.json().catch(() => null);
        if (configRes.ok && typeof configData?.url === 'string') {
          liveKitUrl = configData.url;
        }
      } catch {
        /* geen configuratie bereikbaar */
      }
    }
    if (!liveKitUrl) {
      setBelStatus('idle');
      setBelMelding('Bellen is niet ingesteld — de chat blijft gewoon werken.');
      return;
    }
    let room: Room | null = null;
    try {
      const res = await fetch(`/api/reisplannen/share/${encodeURIComponent(sharedToken)}/bel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actie: 'token', naam: eigenNaam || 'Reisgenoot', clientId: getClientId() }),
      });
      const data = await res.json().catch(() => null);
      console.log('[BEL] token response', { ok: res.ok, success: data?.success, hasRoomName: !!data?.roomName, hasToken: !!data?.token, fout: data?.fout });
      if (!res.ok || !data?.success || !data.roomName || !data.token) {
        throw new Error(data?.fout || 'Bellen is nu niet beschikbaar.');
      }
      // Signaal naar andere gebruiker dat er gebeld wordt (redundant met server-side broadcast).
      void meldBelSignaal(true);
      // LiveKit Room instantiëren en joinen (kamer komt via het token-claim).
      room = new Room();
      belCallRef.current = room;
      room.on(RoomEvent.ParticipantConnected, (participant: RemoteParticipant) => {
        console.log('[BEL] RoomEvent.ParticipantConnected', { identity: participant.identity });
        verversBelDeelnemers(room!);
      });
      room.on(RoomEvent.ParticipantDisconnected, (participant: RemoteParticipant, disconnectReason?: DisconnectReason) => {
        console.log('[BEL] RoomEvent.ParticipantDisconnected', { identity: participant.identity, reason: disconnectReason });
        if (belCallRef.current === room) void verversBelDeelnemers(room!);
      });
      room.on(RoomEvent.Disconnected, () => {
        console.log('[BEL] RoomEvent.Disconnected');
      });
      room.on(RoomEvent.ConnectionStateChanged, (state: import('livekit-client').ConnectionState) => {
        console.log('[BEL] RoomEvent.ConnectionStateChanged', { state });
      });
      room.on(RoomEvent.TrackPublished, () => {
        // Remote publicatie; audio wordt gekoppeld zodra de track gesubscribeerd is.
      });
      room.on(RoomEvent.TrackSubscribed, (track: RemoteTrack, publication: RemoteTrackPublication) => {
        console.log('[BEL] TrackSubscribed', { kind: track.kind, sid: track.sid });
        koppelRemoteAudio(track, publication);
        void activeerAudio(room);
      });
      room.on(RoomEvent.AudioPlaybackStatusChanged, () => {
        try { setAudioGeblokkeerd(!room!.canPlaybackAudio); } catch { /* informatief */ }
      });
      room.on(RoomEvent.TrackUnsubscribed, (track: RemoteTrack, publication: RemoteTrackPublication) => {
        const sleutel = String(publication?.trackSid || track?.sid || '');
        const el = remoteAudioElsRef.current.get(sleutel);
        if (el) {
          try { el.pause(); el.remove(); } catch { /* al weg */ }
          remoteAudioElsRef.current.delete(sleutel);
        }
      });
      room.on(RoomEvent.ActiveSpeakersChanged, (speakers: import('livekit-client').Participant[]) => {
        if (speakers && speakers.length > 0) {
          setActieveSpreker(speakers[speakers.length - 1]?.name || null);
        }
      });
      room.on(RoomEvent.MediaDevicesError, (error: Error) => {
        console.error('[BEL] MediaDevices error:', error);
        setBelMelding(`Er ging iets mis met het gesprek. ${error.message}`);
      });
      room.on(RoomEvent.EncryptionError, (error: Error, participant?: import('livekit-client').Participant) => {
        console.error('[BEL] Encryption error:', error);
        setBelMelding(`Er ging iets mis met het gesprek. ${error.message}`);
      });
      console.log('[BEL] LiveKit URL configured:', !!liveKitUrl);
      console.log('🔗 Connecting to LiveKit at:', liveKitUrl);
      console.log('📋 Room:', data.roomName, '| Token preview:', data.token?.slice(0, 40) + '…');
      await room.connect(liveKitUrl, data.token);
      console.log('[BEL] LiveKit connected successfully');
      // Microfoon via de officiële LocalParticipant API zodat mute dezelfde track schakelt.
      await room.localParticipant.setMicrophoneEnabled(true);
      console.log('[BEL] Microphone enabled');
      await activeerAudio(room);
      koppelBestaandeRemoteAudio(room);
      setBelStatus('in-gesprek');
      vibrate([200, 100, 200]);
      verversBelDeelnemers(room!);
      if (belHeartbeatRef.current) clearInterval(belHeartbeatRef.current);
      belHeartbeatRef.current = setInterval(() => meldBelSignaal(true), 60_000);
    } catch (e: any) {
      console.error('[BEL] startBel failed:', e?.message || e);
      belCallRef.current = null;
      ruimRemoteAudioOp();
      if (room) {
        try { await room.disconnect(); } catch { /* al weg */ }
      }
      setBelStatus('idle');
      // Andere gebruiker informeren dat het gesprek is beëindigd (ook bij faal-start).
      void meldBelSignaal(false);
      const reden = typeof e?.errorMsg === 'string' && e.errorMsg
        ? e.errorMsg
        : e?.message || (typeof e === 'string' ? e : '');
      setBelMelding(reden.includes('account-missing-payment-method')
        ? 'Bellen is nog niet geactiveerd — de chat blijft gewoon werken.'
        : reden ? `Bellen lukt nu niet: ${reden}. De chat blijft gewoon werken.` : 'Bellen is nu niet beschikbaar — de chat blijft gewoon werken.');
    }
  };

const wisselGeluid = () => {
    const call = belCallRef.current as import('livekit-client').Room | null;
    if (!call) return;
    void activeerAudio(call);
    call.localParticipant.setMicrophoneEnabled(!geluidAan).catch(() => {});
    setGeluidAan(!geluidAan);
  };

  return (
    <>
      {/* Verborgen container voor remote audio-elementen (LiveKit bellen) */}
      <div
        ref={audioContainerRef}
        aria-hidden="true"
        style={{ position: 'fixed', width: 0, height: 0, overflow: 'hidden', pointerEvents: 'none' }}
      />
      {/* Uitklapbaar chatpaneel */}
      {open && (
        <div className="fixed right-3 sm:right-4 bottom-20 sm:bottom-24 z-[70] w-[min(92vw,350px)] h-[min(65dvh,500px)] flex flex-col bg-white rounded-3xl shadow-2xl border border-[#0B7A7B]/25 overflow-hidden animate-in slide-in-from-bottom-2 fade-in duration-150" role="dialog" aria-label="Chat met reisgenoten">
          <div className="bg-gradient-to-r from-[#0B2735] to-[#0B4455] px-4 py-3 flex items-center gap-3 shrink-0">
            <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center shrink-0">
              <MessageCircle className="w-4 h-4 text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-white font-extrabold text-sm leading-tight">Samen plannen</p>
              <p className="text-teal-200/80 text-[10px] leading-tight">Chat met je reisgenoten</p>
            </div>
            {belEnabled && sharedToken && belStatus === 'idle' && (
              <button
                type="button"
                onClick={() => { void startBel(); }}
                aria-label={belActiefNaam ? `${belActiefNaam} is aan het bellen — klik om mee te doen` : 'Bel met je reisgenoten'}
                title={belActiefNaam ? `${belActiefNaam} is aan het bellen — doe mee` : 'Bel met je reisgenoten'}
                className={`shrink-0 w-9 h-9 rounded-full flex items-center justify-center transition cursor-pointer ${belActiefNaam ? 'bg-amber-400 text-[#0B2735] animate-pulse' : 'bg-white/10 text-white hover:bg-white/20'}`}
              >
                <Phone className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Chat sluiten"
              className="shrink-0 text-white/70 hover:text-white p-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {sharedToken && (belStatus !== 'idle' || (belEnabled && (belMelding || belActiefNaam))) && (
            <div className="px-3 py-2.5 border-b border-teal-100 bg-[#EEF9F9] shrink-0">
              {belMelding && (
                <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 px-2.5 py-2 mb-2">
                  <p className="flex-1 text-[11px] font-semibold text-amber-900 leading-snug">{belMelding}</p>
                  <button type="button" onClick={() => setBelMelding(null)} aria-label="Melding sluiten" className="shrink-0 text-amber-700 hover:text-amber-900 cursor-pointer">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
              {belStatus === 'laden' && (
                <p className="text-[11px] font-bold text-[#0B4455]">Bellen wordt gestart…</p>
              )}
              {belStatus === 'in-gesprek' ? (
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center gap-1.5">
                    <Phone className="w-4 h-4 text-[#0B7A7B]" />
                    <p className="text-[11px] font-bold text-[#0B2735]">In gesprek{belActiefNaam ? ` met ${belActiefNaam}` : ''}</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {belDeelnemers.map((d) => (
                      <span
                        key={d.id}
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold bg-white text-[#0B2735] border border-teal-200 ${actieveSpreker === d.id ? 'ring-2 ring-amber-400' : ''}`}
                      >
                        <span className="w-5 h-5 rounded-full bg-[#0B7A7B] text-white flex items-center justify-center text-[9px] font-black">{d.naam.charAt(0) || '?'}</span>
                        {d.naam}
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center gap-2 mt-2.5">
                    <button
                      type="button"
                      onClick={wisselGeluid}
                      aria-label={geluidAan ? 'Microfoon uitzetten' : 'Microfoon aanzetten'}
                      className={`h-9 px-3 rounded-full flex items-center gap-1.5 text-[11px] font-bold transition cursor-pointer ${geluidAan ? 'bg-[#0B7A7B] text-white hover:bg-[#0B4455]' : 'bg-red-100 text-red-700 hover:bg-red-200'}`}
                    >
                      {geluidAan ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                      {geluidAan ? 'Geluid aan' : 'Gedempt'}
                    </button>
                    {audioGeblokkeerd && (
                      <button
                        type="button"
                        onClick={() => { void activeerAudio(); }}
                        aria-label="Geluid van de andere reiziger aanzetten"
                        className="h-9 px-3 rounded-full bg-amber-400 hover:bg-amber-300 text-[#0B2735] flex items-center gap-1.5 text-[11px] font-extrabold transition cursor-pointer"
                      >
                        <Volume2 className="w-4 h-4" />
                        Geluid aanzetten
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => { void stopBel(); }}
                      aria-label="Gesprek verlaten"
                      className="h-9 px-3 rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center gap-1.5 text-[11px] font-bold transition cursor-pointer"
                    >
                      <PhoneOff className="w-4 h-4" />
                      Ophangen
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          )}

          <div ref={lijstRef} className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5 bg-[#F4F6F7]">
            {zichtbareBerichten.length === 0 ? (
              <p className="text-xs text-gray-500 text-center py-8">
                Nog geen berichten.
                <br />
                Zeg hallo tegen je reisgenoten 👋
              </p>
            ) : (
              zichtbareBerichten.map((bericht) => {
                const isEigen = Boolean(eigenNaam) && bericht.by === eigenNaam;
                return (
                  <div key={bericht.id} className={`flex ${isEigen ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[82%] px-3 py-2 shadow-sm ${isEigen ? 'bg-[#0B7A7B] text-white rounded-2xl rounded-br-sm' : 'bg-white text-[#0B2735] rounded-2xl rounded-bl-sm border border-gray-100'}`}>
                      {!isEigen && (
                        <p className="text-[10px] font-bold text-[#0B7A7B] leading-tight">{bericht.by}</p>
                      )}
                      <p className="text-xs sm:text-[13px] leading-snug whitespace-pre-wrap break-words">{bericht.tekst}</p>
                      <p className={`text-[9px] mt-0.5 leading-tight ${isEigen ? 'text-white/60' : 'text-gray-400'}`}>
                        {relatieveTijd(bericht.at)}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <form onSubmit={(e) => { void verstuur(e); }} className="shrink-0 border-t border-gray-100 px-3 py-2.5 flex items-center gap-2 bg-white">
            <input
              type="text"
              value={invoer}
              onChange={(e) => setInvoer(e.target.value)}
              disabled={verstuurBezig}
              maxLength={500}
              placeholder="Schrijf een bericht…"
              aria-label="Chatbericht"
              className="flex-1 min-w-0 bg-[#F4F6F7] border border-gray-200 rounded-xl px-3 py-2.5 text-xs sm:text-sm font-medium text-[#0B2735] outline-none focus:border-[#0B7A7B]"
            />
            <button
              type="submit"
              disabled={!invoer.trim() || verstuurBezig}
              aria-label="Verstuur bericht"
              className="shrink-0 w-10 h-10 rounded-xl bg-[#0B2735] hover:bg-[#0B4455] disabled:opacity-40 text-white flex items-center justify-center transition cursor-pointer disabled:cursor-not-allowed"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* Popup bij ongelezen berichten van reisgenoten (paneel dicht).
          Blijft staan zolang er iets ongelezen is; wegklikken verbergt alleen
          de popup (tot er een nieuwer bericht komt), de badge blijft staan. */}
      {toonPopup && laatsteOngelezen && (
        <div
          role="button"
          tabIndex={0}
          onClick={() => { setPopupVerbergenId(null); setOpen(true); }}
          onKeyDown={(e) => { if (e.key === 'Enter') { setPopupVerbergenId(null); setOpen(true); } }}
          className="fixed right-3 sm:right-4 bottom-24 sm:bottom-28 z-[70] w-[min(85vw,320px)] text-left bg-white rounded-2xl shadow-2xl border border-[#0B7A7B]/25 px-3.5 py-3 flex items-start gap-2.5 animate-in slide-in-from-bottom-2 fade-in duration-200 cursor-pointer"
          aria-label={`${ongelezen} ongelezen bericht${ongelezen === 1 ? '' : 'en'}, laatste van ${laatsteOngelezen.by}, klik om te openen`}
        >
          <div className="relative shrink-0">
            <div className="w-8 h-8 rounded-full bg-[#0B7A7B] text-white flex items-center justify-center text-xs font-black">
              {laatsteOngelezen.by?.charAt(0) || '?'}
            </div>
            {ongelezen > 1 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-black flex items-center justify-center border border-white">
                {ongelezen > 9 ? '9+' : ongelezen}
              </span>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[10px] font-bold text-[#0B7A7B] leading-tight">
              {ongelezen === 1 ? `Nieuw bericht van ${laatsteOngelezen.by}` : `${ongelezen} nieuwe berichten · laatste van ${laatsteOngelezen.by}`}
            </p>
            <p className="text-xs text-[#0B2735] leading-snug line-clamp-2">{laatsteOngelezen.tekst}</p>
          </div>
          <span
            role="button"
            aria-label="Melding sluiten"
            tabIndex={0}
            onClick={(e) => { e.stopPropagation(); setPopupVerbergenId(laatsteOngelezen.id); }}
            onKeyDown={(e) => { e.stopPropagation(); setPopupVerbergenId(laatsteOngelezen.id); }}
            className="shrink-0 text-gray-400 hover:text-gray-600 p-0.5 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </span>
        </div>
      )}

      {/* Zwevende belknop links van de chatknop: direct bellen/meedoen zonder
          eerst het paneel te openen; het paneel (met gespreksbalk) klapt open. */}
      <button
        type="button"
        onClick={() => { setOpen(true); void startBel(); }}
        aria-label={belActiefNaam ? `${belActiefNaam} is aan het bellen — klik om mee te doen` : 'Bel met je reisgenoten'}
        title={belActiefNaam ? `${belActiefNaam} is aan het bellen — doe mee` : 'Bel met je reisgenoten'}
        className={`fixed right-[4.75rem] sm:right-[5.5rem] bottom-4 sm:bottom-5 z-[70] w-13 h-13 sm:w-14 sm:h-14 rounded-full shadow-2xl border border-white/40 flex items-center justify-center transition cursor-pointer ${belActiefNaam ? 'bg-amber-400 text-[#0B2735] animate-pulse' : 'bg-[#0B7A7B] hover:bg-[#0B4455] text-white'}`}
      >
        <Phone className="w-6 h-6" />
      </button>

      {/* Standalone inkomende bel-banner: zichtbaar ook als het chatpaneel dicht is */}
      {sharedToken && belActiefNaam && belStatus === 'idle' && (
        <div
          role="alertdialog"
          aria-label={`${belActiefNaam} belt je`}
          className="fixed top-4 left-1/2 -translate-x-1/2 z-[90] w-[min(92vw,420px)] bg-[#0B2735]/95 border border-[#0B7A7B]/50 rounded-2xl shadow-2xl px-4 py-3 flex items-center gap-3 animate-in slide-in-from-top-2"
        >
          <div className="flex-1 min-w-0">
            <p className="text-white font-extrabold text-sm leading-tight flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping shrink-0" />
              <span>{belActiefNaam} belt je</span>
            </p>
            <p className="text-teal-200/80 text-[11px] leading-tight">Wil je meegaan?</p>
          </div>
          <button
            type="button"
            onClick={() => { void startBel(); }}
            aria-label="Bell oproep accepteren"
            className="shrink-0 h-9 px-4 rounded-full bg-[#0B7A7B] text-white text-[11px] font-bold flex items-center justify-center transition cursor-pointer hover:bg-[#0B4455]"
          >
            Accepteer
          </button>
          <button
            type="button"
            onClick={() => { onBelAfwijzen?.(); }}
            aria-label="Bell oproep negeren"
            className="shrink-0 h-9 px-4 rounded-full bg-white text-[#0B2735] text-[11px] font-bold flex items-center justify-center transition cursor-pointer hover:bg-gray-100 border border-gray-200"
          >
            Negeer
          </button>
        </div>
      )}

      {/* Zwevende chatknop met ongelezen-teller */}
      <button
        type="button"
        onClick={() => { setPopupVerbergenId(null); setOpen((v) => !v); }}
        aria-label={open ? 'Chat sluiten' : ongelezen > 0 ? `Chat openen, ${ongelezen} ongelezen bericht${ongelezen === 1 ? '' : 'en'}` : 'Chat met reisgenoten openen'}
        aria-expanded={open}
        className={`fixed right-3 sm:right-4 bottom-4 sm:bottom-5 z-[70] w-13 h-13 sm:w-14 sm:h-14 rounded-full bg-[#D6A23A] hover:bg-[#C2902E] text-[#0B2735] shadow-2xl border border-white/40 flex items-center justify-center transition cursor-pointer ${!open && ongelezen > 0 ? 'animate-pulse' : ''}`}
      >
        {open ? <X className="w-6 h-6" /> : <MessageCircle className="w-6 h-6" />}
        {!open && ongelezen > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[24px] h-6 px-1.5 rounded-full bg-red-500 text-white text-[11px] font-black flex items-center justify-center shadow-lg border-2 border-white animate-bounce">
            {ongelezen > 9 ? '9+' : ongelezen}
          </span>
        )}
      </button>
    </>
  );
}
