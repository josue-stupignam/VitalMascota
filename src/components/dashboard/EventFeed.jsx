import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Bug,
  ChevronRight,
  Clock,
  MessageSquare,
  Pill,
  Scale,
  Scissors,
  Stethoscope,
  Syringe,
} from 'lucide-react';
import { usePet } from '../../context/PetContext';
import { CATEGORIAS_REGISTRO, normalizarRegistros, ordenarHistorialPeso } from '../../lib/medico';
import { formatearFecha } from '../../lib/fechas';
import WeightChart from '../medical/WeightChart';
import '../../styles/global.css';

const LIMITE_INICIAL = 6;

const ICONO_CATEGORIA = {
  Vacuna: Syringe,
  Alergia: AlertTriangle,
  Cirugía: Scissors,
  Desparasitación: Bug,
  Consulta: Stethoscope,
  Tratamiento: Pill,
  Otro: MessageSquare,
};

function iconoEvento(ev) {
  const texto = `${ev.tipo || ''} ${ev.mensaje || ''}`.toLowerCase();
  if (/vacun|desparasit/.test(texto)) return Syringe;
  if (/peso|báscula|bascula/.test(texto)) return Scale;
  if (/comida|aliment|porci/.test(texto)) return Activity;
  if (/cita|control|revisi/.test(texto)) return Clock;
  return Activity;
}

export default function EventFeed({ eventos = [] }) {
  const { activePet } = usePet();
  const navigate = useNavigate();
  const [mostrarTodo, setMostrarTodo] = useState(false);
  const medico = activePet?.medico || {};

  const registros = useMemo(() => normalizarRegistros(medico), [medico]);
  const historial = medico.historialPeso || [];

  const feed = useMemo(() => {
    const deRegistros = registros.map((registro) => ({
      id: `registro-${registro.id}`,
      fecha: registro.fecha || '',
      mensaje: registro.nombre,
      detalle: registro.categoria,
      estado: registro.estado,
      categoria: registro.categoria,
      esRegistro: true,
    }));

    const dePesos = ordenarHistorialPeso(historial)
      .reverse()
      .map((registro, index) => ({
        id: `peso-${registro.originalIndex ?? index}-${registro.fecha || registro.mes || ''}`,
        fecha: registro.fecha || '',
        mensaje: `Peso registrado: ${registro.peso} kg`,
        detalle: registro.fecha ? 'Control de peso' : registro.mes || 'Control de peso',
        estado: '',
        tipo: 'peso',
        esRegistro: false,
        esPeso: true,
      }));

    const deEventos = (eventos || []).map((evento, index) => ({
      id: evento.id || `evento-${index}`,
      fecha: evento.fecha || '',
      mensaje: evento.mensaje,
      detalle: evento.tiempo || 'Reciente',
      estado: '',
      tipo: evento.tipo || '',
      esRegistro: false,
      esPeso: false,
    }));

    return [...deRegistros, ...dePesos, ...deEventos].sort((a, b) => {
      if (!a.fecha && !b.fecha) return 0;
      if (!a.fecha) return 1;
      if (!b.fecha) return -1;
      return String(b.fecha).localeCompare(String(a.fecha));
    });
  }, [registros, historial, eventos]);

  const feedVisible = mostrarTodo ? feed : feed.slice(0, LIMITE_INICIAL);

  const resumen = useMemo(() => {
    const conteo = CATEGORIAS_REGISTRO.map((categoria) => ({
      categoria,
      total: registros.filter((r) => r.categoria === categoria).length,
    })).filter((fila) => fila.total > 0);
    const mayor = conteo.reduce((max, fila) => Math.max(max, fila.total), 0);
    return { conteo, mayor };
  }, [registros]);

  const abrirExpediente = (categoria) => {
    navigate('/perfil-medico', { state: { tab: 'registros', categoria } });
  };

  return (
    <div className="card activity-card">
      <div className="card-title-row">
        <h3 className="card-title">
          <Clock size={18} /> Actividad reciente
        </h3>
        {registros.length > 0 && (
          <button
            type="button"
            className="activity-link"
            onClick={() => navigate('/perfil-medico')}
          >
            Expediente <ChevronRight size={14} aria-hidden="true" />
          </button>
        )}
      </div>

      {feed.length === 0 ? (
        <p className="empty-hint">
          Aún no hay actividad registrada. Aquí verás vacunas, pesos y rutinas cuando los registres.
        </p>
      ) : (
        <>
          <div className="timeline">
            {feedVisible.map((item) => {
              const Icono = item.esRegistro
                ? ICONO_CATEGORIA[item.categoria] || Activity
                : iconoEvento(item);
              const content = (
                <>
                  <span className="timeline-icon">
                    <Icono size={16} />
                  </span>
                  <div className="timeline-body">
                    <p className="timeline-message">{item.mensaje}</p>
                    <span className="timeline-time">
                      {item.fecha ? formatearFecha(item.fecha) : item.detalle}
                      {item.fecha && item.detalle ? ` • ${item.detalle}` : ''}
                    </span>
                    {item.estado && (
                      <span
                        className={`status-pill ${
                          item.estado === 'Aplicada' ? 'light-ok' : 'light-proximo'
                        }`}
                      >
                        {item.estado}
                      </span>
                    )}
                  </div>
                  {(item.esRegistro || item.esPeso) && (
                    <ChevronRight size={15} className="timeline-chevron" aria-hidden="true" />
                  )}
                </>
              );

              return item.esRegistro || item.esPeso ? (
                <button
                  type="button"
                  key={item.id}
                  className="timeline-item timeline-item-clickable"
                  onClick={() =>
                    item.esPeso
                      ? navigate('/perfil-medico', { state: { tab: 'peso' } })
                      : abrirExpediente(item.categoria)
                  }
                >
                  {content}
                </button>
              ) : (
                <div key={item.id} className="timeline-item">
                  {content}
                </div>
              );
            })}
          </div>

          {feed.length > LIMITE_INICIAL && (
            <button
              type="button"
              className="btn-ghost activity-more"
              onClick={() => setMostrarTodo((prev) => !prev)}
            >
              {mostrarTodo ? 'Ver menos' : `Ver toda la actividad (${feed.length})`}
            </button>
          )}
        </>
      )}

      {resumen.conteo.length > 0 && (
        <div className="activity-section">
          <h4 className="activity-subtitle">Resumen de registros</h4>
          <div className="activity-bars">
            {resumen.conteo.map((fila) => (
              <button
                type="button"
                key={fila.categoria}
                className="activity-bar-row activity-bar-btn"
                onClick={() => abrirExpediente(fila.categoria)}
                title={`Filtrar ${fila.categoria} en el expediente`}
              >
                <span className="activity-bar-label">{fila.categoria}</span>
                <div className="activity-bar-track">
                  <div
                    className="activity-bar-fill"
                    style={{ width: `${(fila.total / resumen.mayor) * 100}%` }}
                  />
                </div>
                <span className="activity-bar-total">{fila.total}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {historial.length > 0 && (
        <div className="activity-section">
          <WeightChart historial={historial} tallaKey={activePet?.talla} embedded />
        </div>
      )}
    </div>
  );
}
