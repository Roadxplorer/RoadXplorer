'use client';

import React, { useEffect, useState, useRef } from 'react';
import { Compass, ExternalLink, Layers, Navigation, Sparkles } from 'lucide-react';

interface InteractieveKaartProps {
  vertrek: string;
  bestemming: string;
  dagLijst: any[];
  bezienswaardigheden: any[];
}

export default function InteractieveKaart({ vertrek, bestemming, dagLijst, bezienswaardigheden }: InteractieveKaartProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const [kaartStijl, setKaartStijl] = useState<'kaart' | 'satellite' | '3d'>('kaart');
  const [leafletLoaded, setLeafletLoaded] = useState(false);

  // Laad Leaflet dynamisch aan de clientzijde om SSR-fouten in Next.js te voorkomen
  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Controleer of Leaflet al is geladen
    if ((window as any).L) {
      setLeafletLoaded(true);
      return;
    }

    // Laad Leaflet CSS
    if (!document.getElementById('leaflet-css')) {
      const link = document.createElement('link');
      link.id = 'leaflet-css';
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(link);
    }

    // Laad Leaflet JS
    if (!document.getElementById('leaflet-js')) {
      const script = document.createElement('script');
      script.id = 'leaflet-js';
      script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
      script.async = true;
      script.onload = () => setLeafletLoaded(true);
      document.body.appendChild(script);
    } else {
      setLeafletLoaded(true);
    }
  }, []);

  // Initialiseer en update de kaart
  useEffect(() => {
    if (!leafletLoaded || !mapRef.current || typeof window === 'undefined') return;
    const L = (window as any).L;
    if (!L) return;

    // Coördinaten fallback (bijv. van Utrecht/Zwolle naar Noorwegen/Italië)
    const startCoords = [52.0907, 5.1214]; // Utrecht
    const destCoords = bestemming.toLowerCase().includes('noorwegen') ? [60.4720, 8.4689] : [45.4642, 9.1900]; // Italië / Noorwegen

    if (!mapInstanceRef.current) {
      const map = L.map(mapRef.current, {
        zoomControl: false,
        attributionControl: false,
      }).setView(destCoords, 6);

      mapInstanceRef.current = map;
    }

    const map = mapInstanceRef.current;

    // Verwijder oude tile layers
    map.eachLayer((layer: any) => {
      if (layer instanceof L.TileLayer) {
        map.removeLayer(layer);
      }
    });

    // Kies tile layer op basis van stijl (Kaart vs Satellite)
    let tileUrl = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
    if (kaartStijl === 'satellite') {
      tileUrl = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
    } else if (kaartStijl === '3d') {
      tileUrl = 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';
    }

    L.tileLayer(tileUrl, {
      maxZoom: 19,
    }).addTo(map);

    // Verwijder oude markers/polylines
    map.eachLayer((layer: any) => {
      if (layer instanceof L.Marker || layer instanceof L.Polyline) {
        map.removeLayer(layer);
      }
    });

    // Voeg route lijn toe tussen start en bestemming
    const routePoints = [
      startCoords,
      [55.0, 8.0], // Tussenpunt
      destCoords
    ];

    L.polyline(routePoints, {
      color: '#0B7A7B',
      weight: 5,
      opacity: 0.8,
      dashArray: '8, 8',
    }).addTo(map);

    // Start marker
    L.marker(startCoords).addTo(map).bindPopup(`<b>Start:</b> ${vertrek}`);

    // Bestemming marker
    L.marker(destCoords).addTo(map).bindPopup(`<b>Bestemming:</b> ${destCoadsLabel = bestemming}`);

    // Voeg campings en hotspots toe uit de daglijst
    dagLijst.forEach((dag, idx) => {
      if (dag.acsiCamping) {
        // Willekeurige lichte verspreiding rond de route voor demo
        const latOffset = (idx - dagLijst.length / 2) * 0.3;
        const lngOffset = (idx % 2 === 0 ? 1 : -1) * 0.4;
        const campingCoords = [destCoords[0] + latOffset, destCoords[1] + lngOffset];

        const campingIcon = L.divIcon({
          className: 'custom-div-icon',
          html: `<div style="background-color: #10B981; color: white; width: 28px; height: 28px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 12px; box-shadow: 0 2px 6px rgba(0,0,0,0.3); border: 2px solid white;">🏕️</div>`,
          iconSize: [28, 28],
          iconAnchor: [14, 14],
        });

        L.marker(campingCoords, { icon: campingIcon })
          .addTo(map)
          .bindPopup(`<b>${dag.acsiCamping.naam}</b><br>${dag.dagNr}`);
      }
    });

    // Fix map size na render
    setTimeout(() => {
      map.invalidateSize();
    }, 250);

  }, [leafletLoaded, kaartStijl, bestemming, vertrek, dagLijst]);

  const openGoogleMapsDirections = () => {
    const url = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(vertrek)}&destination=${encodeURIComponent(bestemming)}&travelmode=driving`;
    window.open(url, '_blank');
  };

  return (
    <div className="bg-[#0B2735] rounded-3xl border border-[#0B7A7B]/40 shadow-2xl p-5 text-white space-y-4 relative overflow-hidden">
      
      {/* Top Header & Stijl Tabs (Kaart / Satellite / 3D) */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#0B7A7B] flex items-center justify-center shadow">
            <Compass className="w-5 h-5 text-white animate-spin-slow" />
          </div>
          <div>
            <h3 className="font-extrabold text-base tracking-wide">Interactieve Routekaart</h3>
            <p className="text-[11px] text-gray-300">{vertrek || 'Start'} &rarr; {bestemming || 'Bestemming'}</p>
          </div>
        </div>

        {/* Stijl Knoppen (Kaart, Satellite, 3D zoals in jouw afbeelding) */}
        <div className="flex items-center bg-white/10 p-1 rounded-xl text-xs font-bold">
          <button 
            onClick={() => setKaartStijl('kaart')} 
            className={`px-3 py-1.5 rounded-lg transition ${kaartStijl === 'kaart' ? 'bg-[#0B7A7B] text-white shadow' : 'text-gray-300 hover:text-white'}`}
          >
            Kaart
          </button>
          <button 
            onClick={() => setKaartStijl('satellite')} 
            className={`px-3 py-1.5 rounded-lg transition ${kaartStijl === 'satellite' ? 'bg-[#0B7A7B] text-white shadow' : 'text-gray-300 hover:text-white'}`}
          >
            Satellite
          </button>
          <button 
            onClick={() => setKaartStijl('3d')} 
            className={`px-3 py-1.5 rounded-lg transition ${kaartStijl === '3d' ? 'bg-[#0B7A7B] text-white shadow' : 'text-gray-300 hover:text-white'}`}
          >
            3D
          </button>
        </div>
      </div>

      {/* Kaart Container + Legende Overlay */}
      <div className="relative w-full h-[420px] rounded-2xl overflow-hidden border border-white/15 shadow-inner bg-[#071922]">
        
        {/* Echte Leaflet Kaart Div */}
        <div ref={mapRef} className="w-full h-full z-0" />

        {/* Legende Box (Zwevend linksboven zoals op jouw screenshot) */}
        <div className="absolute top-3 left-3 z-[400] bg-white/95 backdrop-blur-md text-[#0B2735] p-3 rounded-2xl shadow-xl border border-gray-200 text-xs space-y-1.5 max-w-[210px]">
          <p className="font-extrabold text-[10px] text-gray-500 uppercase tracking-wider border-b pb-1">Kaart Legende</p>
          <div className="flex items-center gap-2 font-bold"><span className="w-3 h-3 rounded-full bg-[#0B7A7B] inline-block"></span> Hoofdroute</div>
          <div className="flex items-center gap-2 font-bold"><span className="text-sm">🏕️</span> ACSI Campings</div>
          <div className="flex items-center gap-2 font-bold"><span className="w-3 h-3 rounded-full bg-[#D6A23A] inline-block"></span> Highlight &amp; Stop</div>
          <div className="flex items-center gap-2 font-bold"><span className="text-sm">⛴️</span> Ferry / Boot</div>
        </div>

        {/* Open in Google Maps Knop (Rechtsonder zoals in jouw screenshot) */}
        <div className="absolute bottom-3 right-3 z-[400]">
          <button
            onClick={openGoogleMapsDirections}
            className="bg-[#0B7A7B] hover:bg-teal-700 text-white font-extrabold px-4 py-2.5 rounded-xl text-xs shadow-xl flex items-center gap-2 transition border border-white/20"
          >
            <span>Open in Google Maps</span>
            <ExternalLink className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}