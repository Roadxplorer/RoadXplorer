'use client';

import React, { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

interface KaartVeiligProps {
  lat: number;
  lng: number;
  locationName: string;
  routePunt1?: [number, number]; // Coördinaten vertreklocatie (bijv. [lat, lng])
  routePunt2?: [number, number]; // Coördinaten eindbestemming (bijv. [lat, lng])
}

export default function KaartVeilig({ lat, lng, locationName, routePunt1, routePunt2 }: KaartVeiligProps) {
  const [klaar, setKlaar] = useState(false);

  useEffect(() => {
    // Leaflet icon fix veilig op de client-side uitvoeren
    delete (L.Icon.Default.prototype as any)._getIconUrl;
    L.Icon.Default.mergeOptions({
      iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
      iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
      shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
    });
    setKlaar(true);
  }, []);

  if (!klaar) {
    return (
      <div className="h-full min-h-[220px] bg-[#F4F6F7] flex items-center justify-center text-xs font-semibold text-gray-400">
        Satellietkaart laden...
      </div>
    );
  }

  // Bepaal de route lijn als beide punten bekend zijn
  const routeLijn: [number, number][] = routePunt1 && routePunt2 ? [routePunt1, routePunt2] : [];

  return (
    <MapContainer
      center={[lat, lng]}
      zoom={6}
      scrollWheelZoom={false}
      style={{ height: '100%', width: '100%' }}
    >
      {/* Esri World Imagery Satellietweergave i.p.v. standaard wegenkaart */}
      <TileLayer
        attribution='Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community'
        url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
      />

      {/* Hoofdmarker / Bestemming */}
      <Marker position={[lat, lng]}>
        <Popup>
          Eindbestemming: <b>{locationName}</b>
        </Popup>
      </Marker>

      {/* Optioneel: Vertrekmarker en de volledige route-lijn */}
      {routePunt1 && (
        <Marker position={routePunt1}>
          <Popup>Vertreklocatie</Popup>
        </Marker>
      )}

      {routeLijn.length > 0 && (
        <Polyline positions={routeLijn} color="#D6A23A" weight={4} opacity={0.85} />
      )}
    </MapContainer>
  );
}