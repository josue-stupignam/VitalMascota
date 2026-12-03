import React, { useRef, useState } from 'react';
import { Megaphone, Pencil, UserRoundCheck } from 'lucide-react';
import { usePet } from '../../context/PetContext';
import { useToast } from '../../context/ToastContext';
import { getEspecieIcono } from '../../lib/especies';
import { getTalla, tallaDesdePeso } from '../../lib/pets';
import { ordenarHistorialPeso } from '../../lib/medico';
import { vibrate } from '../../lib/haptics';
import PetEditModal from './PetEditModal';
import '../../styles/global.css';

export default function PetStatusCard({ onOpenPoster, onOpenSitter }) {
  const { activePet, pets, setActivePet, updatePet } = usePet();
  const { showToast } = useToast();
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [cambiandoEstado, setCambiandoEstado] = useState(false);
  const touchStartX = useRef(null);

  if (!activePet) return null;

  const Icono = getEspecieIcono(activePet.especie);
  const avatarUrl = activePet.avatar_url || activePet.foto;
  const historialPeso = activePet.medico?.historialPeso || [];
  const pesoActual =
    historialPeso.length > 0
      ? ordenarHistorialPeso(historialPeso)[historialPeso.length - 1].peso
      : activePet.peso;
  const talla = getTalla(tallaDesdePeso(pesoActual) || activePet.talla);
  const saludable = activePet.estado !== 'observacion';

  const toggleEstado = async () => {
    if (cambiandoEstado) return;
    const siguiente = saludable ? 'observacion' : 'saludable';
    setCambiandoEstado(true);
    vibrate();
    try {
      await updatePet({ estado: siguiente });
      showToast(
        siguiente === 'saludable'
          ? `${activePet.nombre} marcada como saludable`
          : `${activePet.nombre} marcada en observación`
      );
    } catch (err) {
      showToast('No se pudo actualizar el estado.', { type: 'error' });
    } finally {
      setCambiandoEstado(false);
    }
  };

  const handleTouchStart = (e) => {
    if (pets.length <= 1) return;
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e) => {
    if (pets.length <= 1 || touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? null;
    const diff = endX !== null ? endX - touchStartX.current : 0;
    touchStartX.current = null;
    if (Math.abs(diff) < 55) return;

    const currentIndex = pets.findIndex((p) => p.id === activePet.id);
    if (currentIndex === -1) return;
    const nextIndex =
      diff < 0
        ? (currentIndex + 1) % pets.length
        : (currentIndex - 1 + pets.length) % pets.length;
    setActivePet(pets[nextIndex].id);
    vibrate();
  };

  return (
    <div
      className="card pet-status-card"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div className="pet-status-header">
        {avatarUrl ? (
          <img src={avatarUrl} alt={activePet.nombre} className="pet-avatar" />
        ) : (
          <div className="pet-avatar pet-avatar-icon">
            <Icono size={34} />
          </div>
        )}

        <div className="pet-status-info">
          <div className="pet-name">{activePet.nombre}</div>
          <div className="pet-detail">
            {activePet.raza || activePet.especie} • {activePet.edad || 'Edad N/A'}
            {pesoActual ? ` • ${pesoActual} kg` : ''}
          </div>
          <div className="pet-badges">
            <button
              type="button"
              className={`status-badge status-badge-toggle ${saludable ? 'ok' : 'warn'}`}
              onClick={toggleEstado}
              disabled={cambiandoEstado}
              title="Toca para alternar entre Saludable y En observación"
            >
              {saludable ? 'Saludable' : 'En observación'}
            </button>
            <span className="talla-badge">{talla.label}</span>
            {pesoActual ? <span className="talla-badge">{pesoActual} kg</span> : null}
          </div>
        </div>
      </div>

      <div className="pet-quick-actions">
        <button type="button" onClick={onOpenPoster} className="pet-quick-btn">
          <Megaphone size={16} /> Cartel Extravío
        </button>
        <button type="button" onClick={onOpenSitter} className="pet-quick-btn">
          <UserRoundCheck size={16} /> Modo Cuidador
        </button>
        <button type="button" onClick={() => setIsEditOpen(true)} className="pet-quick-btn">
          <Pencil size={16} /> Editar
        </button>
      </div>

      <PetEditModal isOpen={isEditOpen} onClose={() => setIsEditOpen(false)} />
    </div>
  );
}
