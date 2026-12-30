import React, { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import { supabase } from '../services/supabase';
import 'leaflet/dist/leaflet.css';
import './ChileMap.css';

// Custom Logo Icon for the pins (48x48px for perfect touch target size)
const logoIcon = new L.Icon({
  iconUrl: '/logo.webp',
  iconSize: [48, 48],
  iconAnchor: [24, 48],
  popupAnchor: [0, -48],
  className: 'custom-logo-marker'
});

export const regionesChile = [
  { id: 1, nombre: 'Arica y Parinacota', lat: -18.4746, lng: -70.2979, guias: 12 },
  { id: 2, nombre: 'Tarapacá', lat: -20.2307, lng: -70.1357, guias: 15 },
  { id: 3, nombre: 'Antofagasta', lat: -23.6509, lng: -70.3975, guias: 28 },
  { id: 4, nombre: 'Atacama', lat: -27.3671, lng: -70.3322, guias: 10 },
  { id: 5, nombre: 'Coquimbo', lat: -29.9533, lng: -71.2519, guias: 35 },
  { id: 6, nombre: 'Valparaíso', lat: -33.0472, lng: -71.6127, guias: 42 },
  { id: 7, nombre: 'Metropolitana', lat: -33.4489, lng: -70.6693, guias: 156 },
  { id: 8, nombre: 'O\'Higgins', lat: -34.1708, lng: -70.7444, guias: 22 },
  { id: 9, nombre: 'Maule', lat: -35.4264, lng: -71.6554, guias: 18 },
  { id: 10, nombre: 'Ñuble', lat: -36.6063, lng: -72.1033, guias: 14 },
  { id: 11, nombre: 'Biobío', lat: -36.8201, lng: -73.0447, guias: 25 },
  { id: 12, nombre: 'Araucanía', lat: -38.7359, lng: -72.5904, guias: 38 },
  { id: 13, nombre: 'Los Ríos', lat: -39.8196, lng: -73.2452, guias: 30 },
  { id: 14, nombre: 'Los Lagos', lat: -41.4693, lng: -72.9421, guias: 45 },
  { id: 15, nombre: 'Aysén', lat: -45.5712, lng: -72.0685, guias: 20 },
  { id: 16, nombre: 'Magallanes', lat: -53.1638, lng: -70.9171, guias: 33 },
];

const ChileMap = ({ onSelectRegion = null, selectedRegion = null }) => {
  const [regiones, setRegiones] = useState(regionesChile);
  const chileCenter = [-35.6751, -71.543]; // Center of Chile
  const isTouchDevice =
    typeof window !== 'undefined' &&
    Boolean(L.Browser.mobile || window.matchMedia?.('(pointer: coarse)')?.matches);

  useEffect(() => {
    const fetchRealData = async () => {
      try {
        // Obtenemos todos los registros para que el mapa se actualice apenas se registran (como pidió el usuario)
        const { data: guias, error: errG } = await supabase.from('postulaciones_guias').select('ciudad_residencia');
        const { data: ests, error: errE } = await supabase.from('postulaciones_estudiantes').select('ciudad_residencia');

        if (errG || errE) throw errG || errE;

        const allRecords = [...(guias || []), ...(ests || [])];
        


        // Contamos por región
        const counts = allRecords.reduce((acc, curr) => {
          const regionName = curr.ciudad_residencia;
          if (regionName) {
            acc[regionName] = (acc[regionName] || 0) + 1;
          }
          return acc;
        }, {});

        // Actualizamos el estado con los datos reales
        setRegiones(prev => prev.map(r => ({
          ...r,
          guias: counts[r.nombre] || 0
        })));
      } catch (error) {
        console.error("Error cargando datos del mapa:", error);
      }
    };

    fetchRealData();
  }, []);
  
  return (
    <MapContainer 
      center={chileCenter} 
      zoom={4} 
      scrollWheelZoom={false}
      dragging={!isTouchDevice}
      tap={false}
      className="leaflet-map-custom"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; Esri'
        url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}"
      />
      <TileLayer
        url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}"
      />
      
      {regiones.map((region) => {
        const isSelected = selectedRegion && selectedRegion.toLowerCase() === region.nombre.toLowerCase();
        return (
          <Marker 
            key={region.id} 
            position={[region.lat, region.lng]} 
            icon={logoIcon}
            eventHandlers={{
              click: () => {
                if (onSelectRegion) onSelectRegion(region.nombre);
              }
            }}
          >
            <Popup>
              <div className="map-popup-content">
                <h4 className={isSelected ? 'is-selected' : undefined}>{region.nombre}</h4>
                <p className="guide-count">
                  <strong>{region.guias}</strong> guías registrados
                </p>
                {onSelectRegion ? (
                  <button
                    type="button"
                    className="popup-link popup-link-btn"
                    onClick={() => onSelectRegion(region.nombre)}
                  >
                    Filtrar guías de esta región →
                  </button>
                ) : (
                  <a href="/guias" className="popup-link">Ver directorio</a>
                )}
              </div>
            </Popup>
          </Marker>
        );
      })}
    </MapContainer>
  );
};

export default ChileMap;
