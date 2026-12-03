import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Scale, Trash2, TrendingDown, TrendingUp, Minus } from 'lucide-react';
import { getTalla } from '../../lib/pets';
import { pesoFueraDeRango, rangoSaludable } from '../../lib/medico';
import { formatearFecha } from '../../lib/fechas';
import '../../styles/global.css';

function claveOrden(item) {
  if (item.fecha) return String(item.fecha).slice(0, 10);
  return item.mes || '';
}

function etiquetaCorta(item) {
  if (item.fecha) {
    const [, mes, dia] = String(item.fecha).slice(0, 10).split('-');
    if (mes && dia) return `${dia}/${mes}`;
    return String(item.fecha).slice(0, 10);
  }
  return item.mes || '';
}

export default function WeightChart({
  historial = [],
  tallaKey = 'mediana',
  embedded = false,
  onDeletePoint = null,
}) {
  const claseContenedor = embedded ? 'weight-embed' : 'card';

  const ordenado = useMemo(
    () =>
      (historial || [])
        .map((item, originalIndex) => ({ ...item, originalIndex }))
        .sort((a, b) => String(claveOrden(a)).localeCompare(String(claveOrden(b)))),
    [historial]
  );

  const [selectedIdx, setSelectedIdx] = useState(() => Math.max(0, ordenado.length - 1));

  useEffect(() => {
    setSelectedIdx(Math.max(0, ordenado.length - 1));
  }, [ordenado.length]);

  if (!ordenado.length) {
    return (
      <div className={claseContenedor}>
        <h3 className="card-title">
          <Scale size={18} /> Historial de peso
        </h3>
        <p className="empty-state">No hay registros de peso disponibles.</p>
      </div>
    );
  }

  const pesos = ordenado.map((h) => Number(h.peso) || 0);
  const { min, max } = rangoSaludable(tallaKey);
  const ultimo = pesos[pesos.length - 1];
  const fuera = pesoFueraDeRango(ultimo, tallaKey);

  const valores = [...pesos, min, max === null ? min * 2 : max];
  const minPeso = Math.min(...valores) * 0.9;
  const maxPeso = Math.max(...valores) * 1.1;
  const rango = maxPeso - minPeso || 1;

  const y = (peso) => 86 - ((peso - minPeso) / rango) * 64;
  const x = (i) =>
    ordenado.length === 1 ? 150 : 24 + i * (252 / (ordenado.length - 1));

  const puntos = ordenado.map((h, i) => ({
    x: x(i),
    y: y(Number(h.peso) || 0),
    peso: Number(h.peso) || 0,
    fecha: h.fecha || '',
    mes: h.mes || '',
    label: etiquetaCorta(h),
    originalIndex: h.originalIndex,
  }));

  const safeIdx = Math.min(selectedIdx, puntos.length - 1);
  const activo = puntos[safeIdx];
  const anterior = safeIdx > 0 ? puntos[safeIdx - 1] : null;
  const delta = anterior ? Number((activo.peso - anterior.peso).toFixed(1)) : null;

  // Evitar superposición de etiquetas en el eje X cuando hay muchos registros
  const pasoEtiquetas = puntos.length > 5 ? Math.ceil(puntos.length / 4) : 1;

  const bandaY = max === null ? 18 : y(max);
  const bandaAlto = Math.max(12, bandaY);
  const bandaBajo = Math.min(82, y(min));

  return (
    <div className={claseContenedor}>
      <div className="card-title-row">
        <h3 className="card-title">
          <Scale size={18} /> Historial de peso
        </h3>
        <span className="weight-current">{ultimo} kg</span>
      </div>

      <p className="weight-range-note">
        Rango saludable para talla {getTalla(tallaKey).label}: {min}
        {max === null ? '+' : `–${max}`} kg
      </p>

      <div className="weight-readout" aria-live="polite">
        <div className="weight-readout-main">
          <strong className="weight-readout-value">{activo.peso} kg</strong>
          <span className="weight-readout-date">
            {activo.fecha ? formatearFecha(activo.fecha) : activo.mes || 'Registro'}
          </span>
          {delta !== null && (
            <span
              className={`weight-delta ${
                delta > 0 ? 'delta-up' : delta < 0 ? 'delta-down' : 'delta-flat'
              }`}
            >
              {delta > 0 ? (
                <TrendingUp size={13} aria-hidden="true" />
              ) : delta < 0 ? (
                <TrendingDown size={13} aria-hidden="true" />
              ) : (
                <Minus size={13} aria-hidden="true" />
              )}
              {delta > 0 ? `+${delta}` : delta} kg
            </span>
          )}
        </div>
        {onDeletePoint && (
          <button
            type="button"
            className="icon-btn"
            onClick={() => onDeletePoint(activo.originalIndex)}
            title="Eliminar este registro de peso"
            aria-label={`Eliminar peso de ${activo.peso} kg`}
          >
            <Trash2 size={15} aria-hidden="true" />
          </button>
        )}
      </div>

      <svg viewBox="0 0 300 104" className="weight-chart" role="img" aria-label="Curva de peso">
        <rect
          x="0"
          y={bandaAlto}
          width="300"
          height={Math.max(0, bandaBajo - bandaAlto)}
          className="weight-band"
        />
        <line
          x1={activo.x}
          y1="14"
          x2={activo.x}
          y2="88"
          className="weight-guide"
        />
        {puntos.length > 1 && (
          <polyline
            fill="none"
            className="weight-line"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={puntos.map((p) => `${p.x},${p.y}`).join(' ')}
          />
        )}
        {puntos.map((p, idx) => {
          const esActivo = idx === safeIdx;
          const mostrarEje =
            idx === 0 || idx === puntos.length - 1 || idx % pasoEtiquetas === 0 || esActivo;
          return (
            <g
              key={`${p.label}-${idx}`}
              className="weight-point-group"
              tabIndex={0}
              role="button"
              aria-label={`${p.peso} kg el ${p.fecha ? formatearFecha(p.fecha) : p.label}`}
              onClick={() => setSelectedIdx(idx)}
              onMouseEnter={() => setSelectedIdx(idx)}
              onFocus={() => setSelectedIdx(idx)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelectedIdx(idx);
                }
              }}
            >
              <circle cx={p.x} cy={p.y} r="12" fill="transparent" />
              {esActivo && <circle cx={p.x} cy={p.y} r="7.5" className="weight-dot-ring" />}
              <circle
                cx={p.x}
                cy={p.y}
                r={esActivo ? '5' : '3.8'}
                className={`weight-dot ${esActivo ? 'active' : ''}`}
              />
              {(esActivo || puntos.length <= 5) && (
                <text
                  x={p.x}
                  y={Math.max(11, p.y - 9)}
                  fontSize="9"
                  textAnchor="middle"
                  className="weight-value"
                >
                  {p.peso}kg
                </text>
              )}
              {mostrarEje && (
                <text x={p.x} y="100" fontSize="7.5" textAnchor="middle" className="weight-label">
                  {p.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {puntos.length > 1 && (
        <p className="field-hint">Toca o pasa el cursor sobre cualquier punto para ver el detalle.</p>
      )}

      {fuera === 'bajo' && (
        <p className="weight-warning">
          <AlertTriangle size={14} /> El último peso está por debajo del rango saludable. Consulta a
          tu veterinario.
        </p>
      )}
      {fuera === 'alto' && (
        <p className="weight-warning">
          <AlertTriangle size={14} /> El último peso supera el rango saludable. Ajusta la ración con
          tu veterinario.
        </p>
      )}
      {fuera === 'ok' && (
        <p className="weight-ok">El último peso está dentro del rango saludable.</p>
      )}
    </div>
  );
}
