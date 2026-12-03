import React, { useEffect, useRef, useState } from 'react';
import { QRCodeCanvas as QRCode } from 'qrcode.react';
import { Timestamp, deleteDoc, doc, setDoc } from 'firebase/firestore';
import { Copy, Download, RefreshCw, Share2, ShieldCheck, Timer, X } from 'lucide-react';
import Modal from '../ui/Modal';
import { db } from '../../firebaseConfig';
import { getEspecieIcono } from '../../lib/especies';
import { normalizarRegistros } from '../../lib/medico';
import { usePet } from '../../context/PetContext';
import { useUser } from '../../context/UserContext';
import {
  HORAS_EMERGENCIA,
  accesosVigentes,
  crearAcceso,
  horasRestantes,
  urlEmergencia,
} from '../../lib/accesos';
import { vibrateSuccess } from '../../lib/haptics';
import '../../styles/global.css';

async function borrarEnlaceEmergencia(token) {
  if (!token) return;
  try {
    await deleteDoc(doc(db, 'emergencyLinks', token));
  } catch (err) {
    console.warn('No se pudo borrar el enlace de emergencia anterior:', err);
  }
}

export default function QREmergencyModal({ isOpen, onClose }) {
  const { activePet, updatePet } = usePet();
  const { profile } = useUser();
  const qrWrapperRef = useRef(null);
  const [horas, setHoras] = useState(48);
  const [token, setToken] = useState('');
  const [copiado, setCopiado] = useState(false);
  const [generando, setGenerando] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen || !activePet) return;
    const vigentes = accesosVigentes(activePet.accesos).filter(
      (a) => a.tipo === 'emergencia'
    );
    setToken(vigentes.length > 0 ? vigentes[vigentes.length - 1].token : '');
    setCopiado(false);
    setErrorMsg('');
  }, [isOpen, activePet]);

  if (!activePet) return null;

  const Icono = getEspecieIcono(activePet.especie);
  const publicUrl = token ? urlEmergencia(token) : '';
  const accesoActual = accesosVigentes(activePet.accesos).find((a) => a.token === token);
  const restantes = accesoActual ? horasRestantes(accesoActual.expira) : 0;
  const medico = activePet.medico || {};
  const soportaCompartir = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const generar = async (horasElegidas) => {
    setGenerando(true);
    setErrorMsg('');
    try {
      const nuevo = crearAcceso('emergencia', horasElegidas);
      const previos = accesosVigentes(activePet.accesos).filter((a) => a.tipo === 'emergencia');
      const snapshot = {
        token: nuevo.token,
        petId: activePet.id,
        petNombre: activePet.nombre,
        petFoto: activePet.avatar_url || activePet.foto || '',
        especie: activePet.especie || '',
        raza: activePet.raza || '',
        sexo: activePet.sexo || '',
        edad: activePet.edad || '',
        peso: activePet.peso || 0,
        talla: activePet.talla || 'mediana',
        microchip: medico.microchip || activePet.microchip || '',
        contacto: {
          veterinario: medico.veterinario || '',
          clinica: medico.clinica || '',
          telefono: medico.telefono || '',
          proximaCita: medico.proximaCita || '',
          telefonoDueno: profile?.telefono || '',
        },
        registros: normalizarRegistros(medico),
        historialPeso: medico.historialPeso || [],
        creado: Timestamp.now(),
        expiresAt: Timestamp.fromMillis(nuevo.expira),
      };

      await setDoc(doc(db, 'emergencyLinks', nuevo.token), snapshot);
      await Promise.all(previos.map((a) => borrarEnlaceEmergencia(a.token)));

      const otros = accesosVigentes(activePet.accesos).filter(
        (a) => a.tipo !== 'emergencia'
      );
      await updatePet({ accesos: [...otros, nuevo] });
      setToken(nuevo.token);
      vibrateSuccess();
    } catch (err) {
      console.error('Error al generar el acceso de emergencia:', err);
      setErrorMsg('No se pudo generar el enlace seguro. Revisa tu conexión e inténtalo de nuevo.');
    } finally {
      setGenerando(false);
    }
  };

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2200);
    } catch (err) {
      setErrorMsg('No se pudo copiar. Selecciona el enlace manualmente.');
    }
  };

  const compartir = async () => {
    if (!soportaCompartir || !publicUrl) return;
    try {
      await navigator.share({
        title: `Ficha médica de emergencia — ${activePet.nombre}`,
        text: `Expediente médico temporal de ${activePet.nombre} (válido ${restantes} h):`,
        url: publicUrl,
      });
    } catch (err) {
      if (err?.name !== 'AbortError') {
        setErrorMsg('No se pudo compartir el enlace.');
      }
    }
  };

  const descargarQr = () => {
    const canvas = qrWrapperRef.current?.querySelector('canvas');
    if (!canvas) return;
    const link = document.createElement('a');
    link.href = canvas.toDataURL('image/png');
    link.download = `QR_EMERGENCIA_${(activePet.nombre || 'MASCOTA').toUpperCase()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const revocar = async () => {
    setErrorMsg('');
    try {
      await borrarEnlaceEmergencia(token);
      const otros = accesosVigentes(activePet.accesos).filter((a) => a.token !== token);
      await updatePet({ accesos: otros });
      setToken('');
    } catch (err) {
      console.error('Error al revocar el acceso de emergencia:', err);
      setErrorMsg('No se pudo revocar el acceso. Inténtalo de nuevo.');
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Transferencia de emergencia">
      <div className="qr-modal-content">
        <div className="qr-pet-info">
          {activePet.avatar_url || activePet.foto ? (
            <img
              src={activePet.avatar_url || activePet.foto}
              alt={activePet.nombre}
              className="qr-pet-photo"
            />
          ) : (
            <div className="qr-pet-photo qr-pet-photo-icon">
              <Icono size={34} />
            </div>
          )}
          <h3>{activePet.nombre}</h3>
          <p>
            {activePet.raza || activePet.especie} • {activePet.edad || 'Edad no especificada'}
          </p>
          {(medico.microchip || activePet.microchip) && (
            <p className="qr-chip">Microchip: {medico.microchip || activePet.microchip}</p>
          )}
        </div>

        {errorMsg && (
          <p className="form-error" role="alert">
            {errorMsg}
          </p>
        )}

        {!token ? (
          <>
            <p className="qr-instruction">
              Elige cuánto tiempo estará disponible la ficha médica pública. Al vencer el plazo, el
              servidor bloquea el acceso automáticamente.
            </p>
            <div className="segmented">
              {HORAS_EMERGENCIA.map((h) => (
                <button
                  key={h}
                  type="button"
                  className={horas === h ? 'active' : ''}
                  onClick={() => setHoras(h)}
                >
                  {h} horas
                </button>
              ))}
            </div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => generar(horas)}
              disabled={generando}
            >
              <ShieldCheck size={16} /> {generando ? 'Generando…' : 'Generar enlace seguro'}
            </button>
          </>
        ) : (
          <>
            <div className="qr-code-wrapper" ref={qrWrapperRef}>
              <QRCode value={publicUrl} size={180} level="H" includeMargin={true} />
            </div>

            <span className="qr-expiry">
              <Timer size={13} /> Válido {restantes} h más
            </span>

            <p className="qr-instruction">
              Escanea para abrir la ficha médica de emergencia sin iniciar sesión. Solo comparte
              datos clínicos y de contacto, nunca tu cuenta.
            </p>

            <div className="qr-url">{publicUrl}</div>

            <div className="qr-actions">
              <button type="button" className="btn btn-primary" onClick={copiar}>
                <Copy size={16} /> {copiado ? 'Enlace copiado' : 'Copiar enlace'}
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => generar(horas)}
                disabled={generando}
              >
                <RefreshCw size={16} /> Regenerar
              </button>
            </div>

            <div className="qr-secondary-actions">
              {soportaCompartir && (
                <button type="button" className="btn btn-ghost" onClick={compartir}>
                  <Share2 size={15} /> Compartir
                </button>
              )}
              <button type="button" className="btn btn-ghost" onClick={descargarQr}>
                <Download size={15} /> Descargar QR
              </button>
            </div>

            <button
              type="button"
              className="btn btn-ghost qr-revoke"
              onClick={revocar}
            >
              <X size={16} /> Revocar este acceso
            </button>
          </>
        )}
      </div>
    </Modal>
  );
}
