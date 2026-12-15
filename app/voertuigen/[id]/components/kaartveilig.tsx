'use client';

import React, { useEffect } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

interface KaartVeiligProps {
  lat: number; // Bestemming lat
  lng: number; // Bestemming lng
  locationName: string;
  vertrekLat?: number; // Vertrek lat (optioneel, anders schatting op basis van NL)
  vertrekLng?: number; // Vertrek lng (optioneel)
}

export default function KaartVeilig({ lat, lng, locationName, vertrekLat = 52.0907, vertrekLng = 5.1214 }: KaartVeiligProps) {
  useEffect(() => {
    const mapContainer = document.getElementById('leaflet-map-container');
    if (!mapContainer) return;

    if ((mapContainer as any)._leaflet_id) {
      (mapContainer as any)._leaflet_id = null;
    }

    // Initialiseer kaart
    const map = L.map('leaflet-map-container', {
      zoomControl: false,
    });

    // Voeg Esri World Imagery SATELLIET tegelsteigers toe
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
      attribution: 'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP',
      maxZoom: 18,
    }).addTo(map);

    L.control.zoom({ position: 'topright' }).addTo(map);

    // Punten voor vertrek en bestemming
    const startPunt: [number, number] = [vertrekLat, vertrekLng];
    const eindPunt: [number, number] = [lat, lng];

    // Markers toevoegen
    L.marker(startPunt).addTo(map).bindPopup('<b>Vertreklocatie</b>');
    const eindMarker = L.marker(eindPunt).addTo(map);
    eindMarker.bindPopup(`<div style="font-family:sans-serif; font-size:12px; font-weight:bold; color:#0B2735;">🏁 Bestemming: ${locationName}</div>`).openPopup();

    // Volledige route lijn (Polyline) tussen vertrek en bestemming
    const routeLijn = L.polyline([startPunt, eindPunt], {
      color: '#D6A23A',
      weight: 4,
      opacity: 0.9,
      dashArray: '8, 8', // Stijlvolle stippellijn voor de roadtrip route
    }).addTo(map);

    // Laat de kaart automatisch zoomen en centreren zodat de HELE route zichtbaar is
    map.fitBounds(routeLijn.getBounds(), { padding: [50, 50] });

    return () => {
      map.remove();
    };
  }, [lat, lng, locationName, vertrekLat, vertrekLng]);

  return (
    <div className="w-full h-full relative rounded-2xl overflow-hidden shadow-inner">
      <div id="leaflet-map-container" className="w-full h-full min-h-[350px] z-10" />
    </div>
  );
}