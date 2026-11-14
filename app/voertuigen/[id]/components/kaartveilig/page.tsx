'use client';

import React, { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

export default function KaartVeilig({ lat, lng, locationName }: { lat: number; lng: number; locationName: string }) {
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
        Kaart laden...
      </div>
    );
  }

  return (
    <MapContainer
      center={[lat, lng]}
      zoom={13}
      scrollWheelZoom={false}
      style={{ height: '100%', width: '100%' }}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <Marker position={[lat, lng]}>
        <Popup>
          Ophaallocatie: <b>{locationName}</b>
        </Popup>
      </Marker>
    </MapContainer>
  );
}