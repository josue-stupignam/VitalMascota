import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import {
  AlertTriangle,
  ArrowLeft,
  CheckSquare,
  Clock,
  Eye,
  Phone,
  Stethoscope,
  Utensils,
} from 'lucide-react';
import { db } from '../firebaseConfig';
import { expiraAMilisegundos, horasRestantes } from '../lib/accesos';
import { getEspecieIcono } from '../lib/especies';
import { getTodayLocalDate } from '../lib/fechas';
import { getTalla } from '../lib/pets';
import { iconoTarea } from '../lib/tareaIconos';
import { vibrate } from '../lib/haptics';
import LoadingSpinner from '../components/ui/LoadingSpinner';
import '../styles/global.css';

export default function SitterView() {
  const { token } = useParams();
  const [enlace, setEnlace] = useState(null);
  const [estado, setEstado] = useState('cargando');
  const [hechasLocal, setHechasLocal] = useState({});

  const hoy = getTodayLocalDate();
  const storageKey = token ? `vitalmascota_sitter_check_${token}_${hoy}` : '';

  useEffect(() => {
    if (!storageKey) return;
    try {
      const guardado = localStorage.getItem(storageKey);
      setHechasLocal(guardado ? JSON.parse(guardado) : {});
    } catch (e) {
      setHechasLocal({});
    }
  }, [storageKey]);

  const toggleLocal = (taskKey) => {
    vibrate();
    setHechasLocal((prev) => {
      const siguiente = { ...prev, [taskKey]: !prev[taskKey] };
      if (storageKey) {
        try {
          localStorage.setItem(storageKey, JSON.stringify(siguiente));
        } catch (e) {
          // Storage no disponible
        }
      }
      return siguiente;
    });
  };

  useEffect(() => {
    let activo = true;

    const cargar = async () => {
      if (!token) {
        setEstado('invalido');
        return;
      }
      try {
        const snapshot = await getDoc(doc(db, 'sitterLinks', token));
        if (!activo) return;

        if (!snapshot.exists()) {
          setEstado('invalido');
          return;
        }

        const datos = snapshot.data();
        const expiraMs = expiraAMilisegundos(datos.expiresAt);
        if (!expiraMs || expiraMs <= Date.now()) {
          setEnlace(datos);
          setEstado('expirado');
          return;
        }

        setEnlace({ ...datos, expiraMs });
        setEstado('ok');
      } catch (err) {
        if (!activo) return;
        if (err?.code === 'permission-denied') {
          setEstado('expirado');
        } else {
          console.error('Error cargando el enlace de cuidador:', err);
          setEstado('invalido');
        }
      }
    };

    cargar();
    return () => {
      activo = false;
    };
  }, [token]);

  if (estado === 'cargando') return <LoadingSpinner message="Cargando perfil para cuidador..." />;

  if (estado !== 'ok' || !enlace) {
    return (
      <main className="page not-found">
        <Clock size={48} className="not-found-icon" />
        <h1>{estado === 'expirado' ? 'Enlace expirado o revocado' : 'Enlace no válido'}</h1>
        <p>
          Este acceso temporal de cuidador{' '}
          {estado === 'expirado' ? 'caducó o fue revocado' : 'no existe'}. Solicita al dueño un
          nuevo enlace de 48 horas.
        </p>
        <Link to="/login" className="btn btn-primary">
          <ArrowLeft size={16} /> Volver
        </Link>
      </main>
    );
  }

  const tareas = enlace.tareas || [];
  const alergias = Array.isArray(enlace.alergias) ? enlace.alergias : [];
  const contacto = enlace.contacto || {};
  const Icono = getEspecieIcono(enlace.especie);
  const talla = getTalla(enlace.talla);
  const porcion = enlace.racion;
  const tareasComida = tareas.filter((t) =>
    /comer|aliment|comida|agua|porcion|porción/i.test(t.tarea || '')
  );
  const otrasTareas = tareas.filter((t) => !tareasComida.includes(t));
  const foto = enlace.petFoto;
  const totalHechas = tareas.filter((t, idx) => hechasLocal[t.id || `t-${idx}`]).length;

  const renderTareaItem = (t, idx) => {
    const key = t.id || `t-${idx}`;
    const marcada = Boolean(hechasLocal[key]);
    const TareaIcono = iconoTarea(t.tarea);
    return (
      <li key={key} className={`task-card ${marcada ? 'task-done' : ''}`}>
        <label className="task-label">
          <input
            type="checkbox"
            className="task-checkbox"
            checked={marcada}
            onChange={() => toggleLocal(key)}
          />
          <span className="task-icon">
            <TareaIcono size={17} />
          </span>
          <span className="task-name">
            {t.tarea}
            {t.horario ? ` · ${t.horario}` : ''}
          </span>
        </label>
        {t.asignadoA && <span className="task-assignee">{t.asignadoA}</span>}
      </li>
    );
  };

  return (
    <main className="page">
      <div className="sitter-banner">
        <Eye size={16} /> Modo cuidador · solo lectura · {horasRestantes(enlace.expiraMs)} h
        restantes
      </div>

      {alergias.length > 0 && (
        <div className="card allergy-alert-box" role="alert">
          <h3 className="card-title allergy-alert-title">
            <AlertTriangle size={18} /> Atención: alergias de {enlace.petNombre}
          </h3>
          <div className="allergy-tags">
            {alergias.map((alergia, idx) => (
              <span key={`${alergia.nombre}-${idx}`} className="allergy-tag">
                {alergia.nombre}
                {alergia.detalles ? ` (${alergia.detalles})` : ''}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="card pet-status-card">
        <div className="pet-status-header">
          {foto ? (
            <img src={foto} alt={enlace.petNombre} className="pet-avatar" />
          ) : (
            <div className="pet-avatar pet-avatar-icon">
              <Icono size={34} />
            </div>
          )}
          <div className="pet-status-info">
            <h2 className="pet-name">{enlace.petNombre}</h2>
            <p className="pet-detail">
              {enlace.raza || enlace.especie} • {enlace.edad || 'Edad no registrada'}
            </p>
            <div className="pet-badges">
              <span className="talla-badge">{talla.label}</span>
              <span className="talla-badge">A cargo del cuidador</span>
            </div>
          </div>
        </div>
      </div>

      {tareas.length > 0 && (
        <div className="sitter-checklist-note">
          <CheckSquare size={15} />
          <span>
            Tu avance hoy: <strong>{totalHechas} / {tareas.length}</strong> (se guarda solo en este
            dispositivo)
          </span>
        </div>
      )}

      <div className="card">
        <h3 className="card-title">
          <Utensils size={18} /> Alimentación
        </h3>
        <div className="feeding-summary">
          <span className="feeding-portion">{porcion} g</span>
          <span className="feeding-label">
            {enlace.racionNota || `ración diaria recomendada para talla ${talla.label}`}
          </span>
        </div>
        {tareasComida.length > 0 ? (
          <ul className="task-list">{tareasComida.map(renderTareaItem)}</ul>
        ) : (
          <p className="empty-state">El dueño no definió rutinas de comida específicas.</p>
        )}
      </div>

      {otrasTareas.length > 0 && (
        <div className="card">
          <h3 className="card-title">Rutinas asignadas</h3>
          <ul className="task-list">{otrasTareas.map(renderTareaItem)}</ul>
        </div>
      )}

      <div className="card">
        <h3 className="card-title">
          <Stethoscope size={18} /> Teléfonos de emergencia
        </h3>
        {contacto.veterinario && (
          <p>
            <strong>Veterinario:</strong> {contacto.veterinario}
          </p>
        )}
        {contacto.clinica && (
          <p>
            <strong>Clínica:</strong> {contacto.clinica}
          </p>
        )}
        {contacto.telefono ? (
          <p>
            <strong>Veterinaria:</strong>{' '}
            <a href={`tel:${contacto.telefono}`} className="link-phone">
              <Phone size={14} /> {contacto.telefono}
            </a>
          </p>
        ) : null}
        {contacto.telefonoDueno ? (
          <p>
            <strong>Dueño:</strong>{' '}
            <a href={`tel:${contacto.telefonoDueno}`} className="link-phone">
              <Phone size={14} /> {contacto.telefonoDueno}
            </a>
          </p>
        ) : null}
        {!contacto.telefono && !contacto.telefonoDueno && (
          <p className="empty-state">
            El dueño aún no registró un teléfono de emergencia para este enlace.
          </p>
        )}
      </div>
    </main>
  );
}
