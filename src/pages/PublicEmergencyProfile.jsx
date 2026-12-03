import React, { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import {
  AlertTriangle,
  ArrowLeft,
  Clock,
  ClipboardList,
  Phone,
  ShieldAlert,
  Stethoscope,
} from 'lucide-react';
import { db } from '../firebaseConfig';
import { expiraAMilisegundos, horasRestantes } from '../lib/accesos';
import { getEspecieIcono } from '../lib/especies';
import { getTalla } from '../lib/pets';
import LoadingSpinner from '../components/ui/LoadingSpinner';
import WeightChart from '../components/medical/WeightChart';
import '../styles/global.css';

export default function PublicEmergencyProfile() {
  const { token: tokenParam } = useParams();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || tokenParam;
  const [ficha, setFicha] = useState(null);
  const [estado, setEstado] = useState('cargando');

  useEffect(() => {
    let activo = true;

    const fetchFicha = async () => {
      if (!token) {
        setEstado('invalido');
        return;
      }
      try {
        const snap = await getDoc(doc(db, 'emergencyLinks', token));
        if (!activo) return;

        if (!snap.exists()) {
          setEstado('invalido');
          return;
        }

        const datos = snap.data();
        const expiraMs = expiraAMilisegundos(datos.expiresAt);
        if (!expiraMs || expiraMs <= Date.now()) {
          setEstado('expirado');
          return;
        }

        setFicha({ id: snap.id, ...datos, expiraMs });
        setEstado('ok');
      } catch (err) {
        if (!activo) return;
        if (err?.code === 'permission-denied') {
          setEstado('expirado');
        } else {
          console.error('Error al obtener ficha pública de emergencia:', err);
          setEstado('invalido');
        }
      }
    };

    fetchFicha();
    return () => {
      activo = false;
    };
  }, [token]);

  if (estado === 'cargando') {
    return <LoadingSpinner message="Cargando ficha médica de emergencia..." />;
  }

  if (estado !== 'ok' || !ficha) {
    return (
      <main className="page not-found">
        <Clock size={48} className="not-found-icon" />
        <h1>{estado === 'expirado' ? 'Enlace expirado o revocado' : 'Enlace no válido'}</h1>
        <p>
          Esta ficha de emergencia solo se abre con un enlace vigente generado por el dueño. Pide
          un nuevo código QR o solicita el acceso directamente.
        </p>
        <Link to="/login" className="btn btn-primary">
          <ArrowLeft size={16} /> Ir a VitalMascota
        </Link>
      </main>
    );
  }

  const contacto = ficha.contacto || {};
  const Icono = getEspecieIcono(ficha.especie);
  const talla = getTalla(ficha.talla);
  const registros = Array.isArray(ficha.registros) ? ficha.registros : [];
  const alergias = registros.filter((r) => r.categoria === 'Alergia');
  const restantes = horasRestantes(ficha.expiraMs);

  return (
    <main className="page">
      <div className="emergency-banner">
        <ShieldAlert size={18} /> Ficha médica de emergencia • Solo lectura • {restantes} h
        restantes
      </div>

      {alergias.length > 0 && (
        <div className="card allergy-alert-box" role="alert">
          <h3 className="card-title allergy-alert-title">
            <AlertTriangle size={18} /> Alergias registradas
          </h3>
          <div className="allergy-tags">
            {alergias.map((alergia) => (
              <span key={alergia.id} className="allergy-tag">
                {alergia.nombre}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="card pet-status-card">
        <div className="pet-status-header">
          {ficha.petFoto ? (
            <img src={ficha.petFoto} alt={ficha.petNombre} className="pet-avatar" />
          ) : (
            <div className="pet-avatar pet-avatar-icon">
              <Icono size={34} />
            </div>
          )}
          <div className="pet-status-info">
            <h1 className="pet-name">{ficha.petNombre}</h1>
            <p className="pet-detail">
              {ficha.raza || ficha.especie} • {ficha.sexo || 'Sin dato'} •{' '}
              {ficha.edad || 'Edad N/A'}
            </p>
            <div className="pet-badges">
              <span className="talla-badge">{talla.label}</span>
              {ficha.peso ? <span className="talla-badge">{ficha.peso} kg</span> : null}
              {ficha.microchip ? (
                <span className="talla-badge">Chip {ficha.microchip}</span>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <h3 className="card-title">
          <Stethoscope size={18} /> Contactos de emergencia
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
        {contacto.telefono && (
          <p>
            <strong>Veterinaria:</strong>{' '}
            <a href={`tel:${contacto.telefono}`} className="link-phone">
              <Phone size={14} /> {contacto.telefono}
            </a>
          </p>
        )}
        {contacto.telefonoDueno && (
          <p>
            <strong>Dueño:</strong>{' '}
            <a href={`tel:${contacto.telefonoDueno}`} className="link-phone">
              <Phone size={14} /> {contacto.telefonoDueno}
            </a>
          </p>
        )}
        {contacto.proximaCita && (
          <p>
            <strong>Próxima cita:</strong> {contacto.proximaCita}
          </p>
        )}
        {!contacto.veterinario &&
          !contacto.clinica &&
          !contacto.telefono &&
          !contacto.telefonoDueno && (
            <p className="empty-state">No se registraron contactos para esta ficha.</p>
          )}
      </div>

      {registros.length > 0 && (
        <div className="card">
          <h3 className="card-title">
            <ClipboardList size={18} /> Registros médicos
          </h3>
          <ul className="allergy-list">
            {[...registros]
              .sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || '')))
              .map((registro) => (
                <li key={registro.id} className="allergy-item">
                  <strong>
                    {registro.nombre}
                    {registro.fecha ? ` (${registro.fecha})` : ''}
                  </strong>
                  <span className="record-category">{registro.categoria}</span>
                  <span
                    className={`status-pill ${
                      registro.estado === 'Aplicada' ? 'light-ok' : 'light-proximo'
                    }`}
                  >
                    {registro.estado}
                  </span>
                  {registro.detalles && (
                    <span className="medical-desc">{registro.detalles}</span>
                  )}
                </li>
              ))}
          </ul>
        </div>
      )}

      <WeightChart historial={ficha.historialPeso || []} tallaKey={ficha.talla} />

      <div className="public-footer">
        <p>Acceso temporal de solo lectura compartido de forma segura por VitalMascota.</p>
        <Link to="/login" className="btn btn-ghost">
          <ArrowLeft size={16} /> Volver
        </Link>
      </div>
    </main>
  );
}
