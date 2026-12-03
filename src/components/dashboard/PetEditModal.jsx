import React, { useEffect, useState } from 'react';
import { Camera, Pencil, Trash2 } from 'lucide-react';
import Modal from '../ui/Modal';
import { usePet } from '../../context/PetContext';
import { useToast } from '../../context/ToastContext';
import { TALLAS, tallaDesdePeso } from '../../lib/pets';
import { getTodayLocalDate } from '../../lib/fechas';
import { vibrateSuccess } from '../../lib/haptics';

const ESPECIES = [
  { key: 'perro', label: 'Perro' },
  { key: 'gato', label: 'Gato' },
  { key: 'ave', label: 'Ave' },
  { key: 'conejo', label: 'Conejo' },
  { key: 'hamster', label: 'Hámster' },
  { key: 'exotico', label: 'Otro / Exótico' },
];

export default function PetEditModal({ isOpen, onClose }) {
  const { activePet, updatePet, updateActivePetMedico } = usePet();
  const { showToast } = useToast();
  const [form, setForm] = useState({
    nombre: '',
    especie: 'perro',
    raza: '',
    edad: '',
    peso: '',
    sexo: 'macho',
    foto: '',
  });
  const [errorMsg, setErrorMsg] = useState('');
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!isOpen || !activePet) return;
    setForm({
      nombre: activePet.nombre || '',
      especie: activePet.especie || 'perro',
      raza: activePet.raza || '',
      edad: activePet.edad || '',
      peso: activePet.peso ? String(activePet.peso) : '',
      sexo: activePet.sexo || 'macho',
      foto: activePet.avatar_url || activePet.foto || '',
    });
    setErrorMsg('');
  }, [isOpen, activePet]);

  const talla = tallaDesdePeso(form.peso);

  const set = (campo) => (e) => setForm((prev) => ({ ...prev, [campo]: e.target.value }));

  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      const imagen = new Image();
      imagen.onload = () => {
        const maximo = 640;
        const escala = Math.min(1, maximo / Math.max(imagen.width, imagen.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(imagen.width * escala);
        canvas.height = Math.round(imagen.height * escala);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(imagen, 0, 0, canvas.width, canvas.height);
        setForm((prev) => ({ ...prev, foto: canvas.toDataURL('image/jpeg', 0.75) }));
      };
      imagen.onerror = () => setForm((prev) => ({ ...prev, foto: reader.result }));
      imagen.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const guardar = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!form.nombre.trim()) {
      setErrorMsg('El nombre es obligatorio.');
      return;
    }
    if (!talla) {
      setErrorMsg('Ingresa un peso mayor a 0 kg para calcular la talla.');
      return;
    }

    const nuevoPeso = Number(form.peso);
    const pesoCambio = Number(activePet?.peso || 0) !== nuevoPeso;
    const patch = {
      nombre: form.nombre.trim(),
      especie: form.especie,
      raza: form.raza.trim(),
      edad: form.edad.trim(),
      peso: nuevoPeso,
      talla,
      sexo: form.sexo,
      avatar_url: form.foto,
      foto: form.foto,
    };

    setGuardando(true);
    try {
      if (pesoCambio && !activePet?.medicoError) {
        const hoy = getTodayLocalDate();
        await updateActivePetMedico(
          (prev) => ({
            ...prev,
            historialPeso: [
              ...(prev.historialPeso || []),
              { fecha: hoy, peso: nuevoPeso, creadoEn: Date.now() },
            ],
          }),
          patch
        );
      } else {
        await updatePet(patch);
      }
      vibrateSuccess();
      showToast('Datos de la mascota actualizados');
      onClose();
    } catch (error) {
      setErrorMsg(error?.message || 'No se pudo guardar. Inténtalo de nuevo.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Editar mascota">
      <form className="medical-form" onSubmit={guardar}>
        <div className="edit-photo-row">
          <div className="edit-photo-preview">
            {form.foto ? (
              <img src={form.foto} alt={form.nombre || 'Mascota'} />
            ) : (
              <Camera size={24} aria-hidden="true" />
            )}
          </div>
          <div className="edit-photo-actions">
            <label className="btn btn-ghost edit-photo-btn">
              <Camera size={15} aria-hidden="true" /> {form.foto ? 'Cambiar foto' : 'Agregar foto'}
              <input
                type="file"
                accept="image/*"
                className="photo-input-hidden"
                onChange={handlePhotoUpload}
              />
            </label>
            {form.foto && (
              <button
                type="button"
                className="icon-btn"
                onClick={() => setForm((prev) => ({ ...prev, foto: '' }))}
                title="Quitar foto"
                aria-label="Quitar foto"
              >
                <Trash2 size={15} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <div className="form-row">
          <div className="input-group">
            <label className="input-label" htmlFor="edit-pet-nombre">
              Nombre *
            </label>
            <input
              id="edit-pet-nombre"
              type="text"
              className="input-field"
              value={form.nombre}
              onChange={set('nombre')}
              required
            />
          </div>
          <div className="input-group">
            <label className="input-label" htmlFor="edit-pet-especie">
              Especie
            </label>
            <select
              id="edit-pet-especie"
              className="input-field"
              value={form.especie}
              onChange={set('especie')}
            >
              {ESPECIES.map((sp) => (
                <option key={sp.key} value={sp.key}>
                  {sp.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="form-row">
          <div className="input-group">
            <label className="input-label" htmlFor="edit-pet-raza">
              Raza
            </label>
            <input
              id="edit-pet-raza"
              type="text"
              className="input-field"
              value={form.raza}
              onChange={set('raza')}
            />
          </div>
          <div className="input-group">
            <label className="input-label" htmlFor="edit-pet-edad">
              Edad
            </label>
            <input
              id="edit-pet-edad"
              type="text"
              className="input-field"
              value={form.edad}
              onChange={set('edad')}
            />
          </div>
        </div>

        <div className="form-row">
          <div className="input-group">
            <label className="input-label" htmlFor="edit-pet-peso">
              Peso (kg) *
            </label>
            <input
              id="edit-pet-peso"
              type="number"
              step="0.1"
              min="0"
              className="input-field"
              value={form.peso}
              onChange={set('peso')}
              required
            />
          </div>
          <div className="input-group">
            <label className="input-label" htmlFor="edit-pet-sexo">
              Sexo
            </label>
            <select
              id="edit-pet-sexo"
              className="input-field"
              value={form.sexo}
              onChange={set('sexo')}
            >
              <option value="macho">Macho</option>
              <option value="hembra">Hembra</option>
            </select>
          </div>
        </div>

        <div className="talla-auto">
          <span className="talla-auto-label">Talla asignada automáticamente</span>
          {talla ? (
            <>
              <strong className="talla-auto-value">{TALLAS[talla].label}</strong>
              <span className="talla-auto-meta">
                {TALLAS[talla].rango} · {TALLAS[talla].porcionDiaria} g al día
              </span>
            </>
          ) : (
            <span className="talla-auto-meta">Escribe el peso para calcularla</span>
          )}
        </div>

        {errorMsg && <p className="form-error">{errorMsg}</p>}

        <button type="submit" className="btn-submit-medical" disabled={guardando}>
          <Pencil size={16} /> {guardando ? 'Guardando…' : 'Guardar cambios'}
        </button>
      </form>
    </Modal>
  );
}
