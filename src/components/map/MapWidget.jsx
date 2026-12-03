import React, { useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import '../../styles/map.css';

const userIcon = L.divIcon({
  className: 'user-marker-dot',
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

const clinicIcon = L.divIcon({
  className: 'clinic-marker-pin',
  html: '<span class="clinic-pin-glyph"></span>',
  iconSize: [26, 26],
  iconAnchor: [13, 26],
  popupAnchor: [0, -26],
});

const clinicIconSelected = L.divIcon({
  className: 'clinic-marker-pin clinic-marker-selected',
  html: '<span class="clinic-pin-glyph selected"></span>',
  iconSize: [30, 30],
  iconAnchor: [15, 30],
  popupAnchor: [0, -30],
});

function MapController({ userPosition, selectedClinic, markerRefs }) {
  const map = useMap();

  useEffect(() => {
    const t1 = setTimeout(() => map.invalidateSize(), 120);
    const t2 = setTimeout(() => map.invalidateSize(), 450);
    const container = map.getContainer();
    let observer = null;
    if (typeof ResizeObserver !== 'undefined' && container) {
      observer = new ResizeObserver(() => map.invalidateSize());
      observer.observe(container);
    }
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      if (observer) observer.disconnect();
    };
  }, [map]);

  useEffect(() => {
    if (userPosition?.[0] && userPosition?.[1]) {
      map.setView(userPosition, map.getZoom(), { animate: true });
    }
  }, [map, userPosition]);

  useEffect(() => {
    if (selectedClinic && Number.isFinite(selectedClinic.lat) && Number.isFinite(selectedClinic.lng)) {
      map.flyTo([selectedClinic.lat, selectedClinic.lng], Math.max(map.getZoom(), 15), {
        duration: 0.45,
      });
      const marker = markerRefs.current.get(selectedClinic.id);
      if (marker) {
        marker.openPopup();
      }
    }
  }, [map, selectedClinic, markerRefs]);

  useEffect(() => {
    const alRedimensionar = () => map.invalidateSize();
    window.addEventListener('resize', alRedimensionar);
    return () => window.removeEventListener('resize', alRedimensionar);
  }, [map]);

  return null;
}

function MapClickHandler({ onPickLocation }) {
  useMapEvents({
    click(evento) {
      if (onPickLocation) {
        onPickLocation({ lat: evento.latlng.lat, lng: evento.latlng.lng });
      }
    },
  });
  return null;
}

export default function MapWidget({
  userPosition,
  clinicas = [],
  selectedClinicId = null,
  onSelectClinic = null,
  onPickLocation,
}) {
  const markerRefs = useRef(new Map());

  if (!userPosition || !userPosition[0] || !userPosition[1]) return null;

  const selectedClinic = clinicas.find((c) => c.id === selectedClinicId) || null;

  return (
    <div className="map-wrapper">
      <MapContainer
        center={userPosition}
        zoom={14}
        scrollWheelZoom={false}
        className="map-container"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />

        <MapController
          userPosition={userPosition}
          selectedClinic={selectedClinic}
          markerRefs={markerRefs}
        />
        <MapClickHandler onPickLocation={onPickLocation} />

        <Marker position={userPosition} icon={userIcon}>
          <Popup>Punto de búsqueda</Popup>
        </Marker>

        {clinicas.map((c) => {
          const isSelected = c.id === selectedClinicId;
          return (
            <Marker
              key={c.id}
              position={[c.lat, c.lng]}
              icon={isSelected ? clinicIconSelected : clinicIcon}
              ref={(instance) => {
                if (instance) {
                  markerRefs.current.set(c.id, instance);
                } else {
                  markerRefs.current.delete(c.id);
                }
              }}
              eventHandlers={{
                click: () => {
                  if (onSelectClinic) onSelectClinic(c.id, { fromMap: true });
                },
              }}
            >
              <Popup className="clinic-popup">
                <div>
                  <strong>{c.nombre}</strong>
                  <p>{c.direccion}</p>
                  {c.telefono && c.telefono !== 'Teléfono no disponible' && <p>{c.telefono}</p>}
                  {c.horario && <p>{c.horario}</p>}
                  <span
                    className={`clinic-status ${
                      c.abierto === null ? 'unknown' : c.abierto ? 'open' : 'closed'
                    }`}
                  >
                    {c.abierto === true
                      ? 'Abierto 24 h'
                      : c.abierto === false
                      ? 'Cerrado'
                      : c.horario
                      ? 'Confirmar horario'
                      : 'Horario no disponible'}
                  </span>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
}
