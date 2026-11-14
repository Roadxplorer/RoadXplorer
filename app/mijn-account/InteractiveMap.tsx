'use client';

import React, { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import 'leaflet/dist/leaflet.css';
import { 
  Tent, 
  Home, 
  MapPin, 
  Ship, 
  ExternalLink,
  Plus,
  Navigation,
  Camera
} from 'lucide-react';

// Dynamisch importeren van react-leaflet componenten (zonder SSR)
const MapContainer = dynamic(() => import('react-leaflet').then((mod) => mod.MapContainer), { ssr: false });
const TileLayer = dynamic(() => import('react-leaflet').then((mod) => mod.TileLayer), { ssr: false });
const Marker = dynamic(() => import('react-leaflet').then((mod) => mod.Marker), { ssr: false });
const Popup = dynamic(() => import('react-leaflet').then((mod) => mod.Popup), { ssr: false });
const Polyline = dynamic(() => import('react-leaflet').then((mod) => mod.Polyline), { ssr: false });

export interface MapPoint {
  position: [number, number];
  title: string;
  desc: string;
  type: 'camping' | 'overnachting' | 'highlight' | 'ferry' | 'tankstation' | 'supermarkt' | 'start';
  image?: string;
  category?: string;
  dagId?: number;
}

interface MapProps {
  routePoints?: [number, number][];
  points?: MapPoint[];
  onAddPointToDag?: (title: string, dagId?: number) => void;
  onStartRoute?: () => void;
}

export default function InteractiveMap({ 
  routePoints = [],
  points = [],
  onAddPointToDag,
  onStartRoute
}: MapProps) {
  const pathname = usePathname();
  const [isMounted, setIsMounted] = useState(false);
  const [mapType, setMapType] = useState<'standard' | 'satellite'>('satellite');
  const [leafletIcon, setLeafletIcon] = useState<any>(null);

  useEffect(() => {
    setIsMounted(true);

    import('leaflet').then((L) => {
      // @ts-ignore
      delete L.Icon.Default.prototype._getIconUrl;
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon-2x.png',
        iconUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon.png',
        shadowUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-shadow.png',
      });

      const createCustomIcon = (type: string) => {
        let bgColor = '#0F766E';
        let iconSvg = '';

        switch (type) {
          case 'overnachting':
            bgColor = '#2563EB';
            iconSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>`;
            break;
          case 'camping':
            bgColor = '#059669';
            iconSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5"><path d="M19 20 10 4 1 20h18z"/><path d="M7 20v-4l3 2 3-2v4"/></svg>`;
            break;
          case 'highlight':
            bgColor = '#0F766E';
            iconSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>`;
            break;
          case 'ferry':
            bgColor = '#0284C7';
            iconSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5"><path d="M2 21c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1 .6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M19.38 20A11.6 11.6 0 0 0 21 14l-9-4-9 4c0 2.9.94 5.34 2.81 7.76"/></svg>`;
            break;
          default:
            bgColor = '#EF4444';
            iconSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5"><path d="M12 2a8 8 0 0 0-8 8c0 5.25 8 12 8 12s8-6.75 8-12a8 8 0 0 0-8-8z"/><circle cx="12" cy="10" r="3"/></svg>`;
            break;
        }

        return L.divIcon({
          className: 'custom-leaflet-marker',
          html: `<div style="background-color: ${bgColor}; width: 32px; height: 32px; border-radius: 50%; display: flex; align-items: center; justify-content: center; border: 2px solid white; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.3);">${iconSvg}</div>`,
          iconSize: [32, 32],
          iconAnchor: [16, 16],
          popupAnchor: [0, -16]
        });
      };

      setLeafletIcon(() => createCustomIcon);
    });
  }, []);

  if (!isMounted || !leafletIcon) {
    return (
      <div className="h-[480px] w-full rounded-3xl bg-slate-100 flex items-center justify-center text-gray-400 text-xs shadow-lg border border-gray-200">
        Kaart wordt geladen...
      </div>
    );
  }

  const defaultPoints: MapPoint[] = [
    { position: [58.1599, 8.0182], title: 'Kristiansand', desc: 'Start van de rondreis', type: 'start' },
    { position: [58.9864, 6.0894], title: 'Preikestolen Camping', desc: 'Prachtige camping bij de fjord', type: 'camping' },
    { position: [59.9833, 6.5833], title: 'Låtefossen', desc: 'Dubbele waterval langs weg 13', type: 'highlight', image: '/homepage background.webp', category: 'Waterval' },
    { position: [60.3913, 5.3221], title: 'Bergen Overnachting', desc: 'Hanzestad & Bryggen', type: 'overnachting' },
    { position: [60.8633, 7.1167], title: 'Flåm Camping', desc: 'Camping aan het water', type: 'camping' },
    { position: [62.1000, 7.2000], title: 'Geiranger Fjord Lodge', desc: 'Uitzicht over het Geirangerfjord', type: 'overnachting' },
    { position: [62.4572, 7.6717], title: 'Trollstigen Resort', desc: 'Haarspeldbochten pas', type: 'overnachting' },
  ];

  const displayPoints = points.length > 0 ? points : defaultPoints;

  return (
    <div className="relative w-full rounded-3xl overflow-hidden shadow-lg border border-gray-200 z-0">
      
      {/* Kaart type knoppen */}
      <div className="absolute top-4 left-4 z-10 bg-white/95 backdrop-blur-md p-1 rounded-2xl shadow-md border border-gray-200 flex space-x-1 text-xs font-semibold">
        <button 
          onClick={() => setMapType('standard')}
          className={`px-3 py-1.5 rounded-xl transition ${mapType === 'standard' ? 'bg-white text-navy font-bold shadow' : 'text-gray-600 hover:text-navy'}`}
        >
          Kaart
        </button>
        <button 
          onClick={() => setMapType('satellite')}
          className={`px-3 py-1.5 rounded-xl transition ${mapType === 'satellite' ? 'bg-navy text-white font-bold shadow' : 'text-gray-600 hover:text-navy'}`}
        >
          Satelliet
        </button>
      </div>

      {/* Legenda Overlay */}
      <div className="absolute top-16 left-4 z-10 bg-white/95 backdrop-blur-md p-3 rounded-2xl shadow-lg border border-gray-100 w-48 space-y-2 text-[11px] text-navy hidden sm:block">
        <div className="flex items-center space-x-2 font-semibold border-b pb-1">
          <div className="w-4 h-0.5 bg-blue-600 rounded-full"></div>
          <span>Legenda & Punten</span>
        </div>
        
        <div className="space-y-1.5 pt-0.5">
          <div className="flex items-center space-x-2">
            <div className="w-4 h-4 rounded-full bg-blue-600 flex items-center justify-center text-white"><Home className="w-2.5 h-2.5" /></div>
            <span className="text-gray-700">Overnachting</span>
          </div>
          <div className="flex items-center space-x-2">
            <div className="w-4 h-4 rounded-full bg-emerald-600 flex items-center justify-center text-white"><Tent className="w-2.5 h-2.5" /></div>
            <span className="text-gray-700">Camping</span>
          </div>
          <div className="flex items-center space-x-2">
            <div className="w-4 h-4 rounded-full bg-teal flex items-center justify-center text-white"><MapPin className="w-2.5 h-2.5" /></div>
            <span className="text-gray-700">Highlight</span>
          </div>
          <div className="flex items-center space-x-2">
            <div className="w-4 h-4 rounded-full bg-teal flex items-center justify-center text-white"><Camera className="w-2.5 h-2.5" /></div>
            <span className="text-gray-700 font-semibold">Foto-punt</span>
          </div>
          <div className="flex items-center space-x-2">
            <div className="w-4 h-4 rounded-full bg-sky-600 flex items-center justify-center text-white"><Ship className="w-2.5 h-2.5" /></div>
            <span className="text-gray-700">Ferry</span>
          </div>
        </div>
      </div>

      {/* Kaart Container met unieke key op basis van pathname om 'reused container' te voorkomen */}
      <div className="h-[480px] w-full z-0">
        <MapContainer 
          key={pathname + '-' + mapType}
          center={[60.2, 6.8]} 
          zoom={7} 
          scrollWheelZoom={true} 
          style={{ height: '100%', width: '100%' }}
        >
          {mapType === 'standard' ? (
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
          ) : (
            <TileLayer
              attribution='Tiles &copy; Esri'
              url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
            />
          )}

          {routePoints.length > 1 && (
            <Polyline 
              positions={routePoints} 
              color="#2563EB" 
              weight={5} 
              opacity={0.85}
            />
          )}

          {displayPoints.map((pt, idx) => (
            <Marker key={idx} position={pt.position} icon={leafletIcon(pt.type)}>
              <Popup className="custom-popup">
                <div className="w-64 p-1 space-y-2">
                  {pt.image && (
                    <div className="h-28 rounded-xl bg-cover bg-center overflow-hidden" style={{ backgroundImage: `url('${pt.image}')` }} />
                  )}
                  <div>
                    <div className="flex justify-between items-start">
                      <h4 className="font-extrabold text-navy text-sm leading-tight">{pt.title}</h4>
                      {pt.category && (
                        <span className="text-[10px] bg-sand font-bold text-gray-600 px-2 py-0.5 rounded-md">{pt.category}</span>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5">{pt.desc}</p>
                  </div>

                  <div className="flex space-x-2 pt-1">
                    <button 
                      onClick={() => onAddPointToDag && onAddPointToDag(pt.title, pt.dagId)}
                      className="flex-1 bg-teal hover:bg-teal/90 text-white font-bold text-xs py-2 rounded-xl transition flex items-center justify-center space-x-1 shadow-sm"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Voeg toe</span>
                    </button>
                  </div>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>

      {/* Onderste Balk */}
      <div className="absolute bottom-4 left-4 right-4 z-10 flex flex-wrap justify-between items-center gap-2 pointer-events-none">
        <div className="bg-white/95 backdrop-blur-md px-3 py-1.5 rounded-2xl shadow-md border border-gray-200 flex items-center space-x-2 text-[11px] font-semibold text-navy pointer-events-auto">
          <span className="px-2 py-1 rounded-lg bg-sand">Noorwegen</span>
          <span className="px-2 py-1 rounded-lg hover:bg-sand cursor-pointer">Campings</span>
          <span className="px-2 py-1 rounded-lg hover:bg-sand cursor-pointer">Fjordroute</span>
        </div>

        <div className="flex items-center space-x-2 pointer-events-auto">
          <button 
            onClick={onStartRoute}
            className="bg-gold hover:bg-yellow-500 text-navy text-xs font-bold px-4 py-2.5 rounded-2xl shadow-lg border border-yellow-400 flex items-center space-x-2 transition transform hover:scale-105"
          >
            <Navigation className="w-3.5 h-3.5 fill-navy" />
            <span>Start route direct</span>
          </button>

          <a 
            href="https://maps.google.com" 
            target="_blank" 
            rel="noreferrer"
            className="bg-navy hover:bg-navy/90 text-white text-xs font-bold px-4 py-2.5 rounded-2xl shadow-md flex items-center space-x-2 transition"
          >
            <span>Google Maps</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

    </div>
  );
}