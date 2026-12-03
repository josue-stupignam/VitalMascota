import React from 'react';
import { Hospital, MapPin, Navigation, Phone } from 'lucide-react';
import '../../styles/map.css';

export default function ClinicCard({ clinica, selected = false, onSelect = null }) {
  const { id, nombre, direccion, telefono, abierto, horario, distancia, lat, lng } = clinica;
  const tieneTelefono = telefono && telefono !== 'Teléfono no disponible';
  const estado = abierto === true ? 'open' : abierto === false ? 'closed' : 'unknown';
  const etiquetaEstado =
    estado === 'open'
      ? 'Abierto 24 h'
      : estado === 'closed'
      ? 'Cerrado'
      : horario
      ? 'Confirmar horario'
      : 'Horario no disponible';
  const tieneUbicacion = Number.isFinite(lat) && Number.isFinite(lng);

  return (
    <div
      id={`clinic-card-${id}`}
      className={`clinic-card ${selected ? 'clinic-card-selected' : ''}`}
      onClick={() => onSelect && onSelect(id)}
      role={onSelect ? 'button' : undefined}
      tabIndex={onSelect ? 0 : undefined}
      onKeyDown={(e) => {
        if (onSelect && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onSelect(id);
        }
      }}
    >
      <div className="clinic-card-header">
        <span className="clinic-icon">
          <Hospital size={20} />
        </span>
        <div className="clinic-main">
          <h4 className="clinic-name">{nombre}</h4>
          <p className="clinic-address">{direccion}</p>
        </div>
        {tieneUbicacion && onSelect && (
          <span className="clinic-focus-hint" title="Ver en el mapa">
            <MapPin size={14} aria-hidden="true" />
          </span>
        )}
      </div>

      <div className="clinic-card-footer">
        <div className="clinic-meta">
          <span className={`clinic-status ${estado}`}>{etiquetaEstado}</span>
          {horario && <span className="clinic-hours">{horario}</span>}
          {distancia && <span className="clinic-distance">{distancia}</span>}
        </div>

        <div className="clinic-actions" onClick={(e) => e.stopPropagation()}>
          {tieneUbicacion && (
            <a
              href={`https://www.openstreetmap.org/directions?to=${lat},${lng}`}
              target="_blank"
              rel="noreferrer"
              className="btn btn-ghost clinic-route"
              aria-label={`Ver ruta a ${nombre} en el mapa`}
            >
              <Navigation size={14} /> Ruta
            </a>
          )}

          {tieneTelefono && (
            <a
              href={`tel:${telefono.replace(/\s+/g, '')}`}
              className="btn btn-call"
              aria-label={`Llamar a ${nombre}`}
            >
              <Phone size={14} /> Llamar
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
