import React, { useEffect, useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import {
  Award,
  CheckSquare,
  Clock,
  Pencil,
  Plus,
  Trash2,
  UserRound,
} from 'lucide-react';
import { db } from '../../firebaseConfig';
import { usePet } from '../../context/PetContext';
import { useUser } from '../../context/UserContext';
import { useFamily } from '../../context/FamilyContext';
import { useToast } from '../../context/ToastContext';
import Modal from '../ui/Modal';
import { iconoTarea } from '../../lib/tareaIconos';
import { vibrate, vibrateSuccess } from '../../lib/haptics';
import '../../styles/global.css';

export default function TaskList() {
  const { tareas, toggleTarea, activePet, hoyLocal } = usePet();
  const { members } = useFamily();
  const { profile } = useUser();
  const { showToast } = useToast();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editandoId, setEditandoId] = useState(null);
  const [nuevaTarea, setNuevaTarea] = useState('');
  const [asignadoA, setAsignadoA] = useState('');
  const [horario, setHorario] = useState('');
  const [filtroResponsable, setFiltroResponsable] = useState('todas');
  const [guardando, setGuardando] = useState(false);
  const [eliminandoId, setEliminandoId] = useState('');

  const tareasList = tareas || [];
  const estaCompletada = (tarea) => tarea.lastCompletedDate === hoyLocal;
  const completedCount = tareasList.filter(estaCompletada).length;
  const progressPercent = tareasList.length > 0 ? (completedCount / tareasList.length) * 100 : 0;
  const todoCompletado = tareasList.length > 0 && completedCount === tareasList.length;

  const miNombre = profile?.nombre || '';
  const responsables =
    members.length > 0
      ? members.map((miembro) => ({
          id: miembro.uid,
          nombre: miembro.name || miembro.email || 'Integrante',
        }))
      : miNombre
      ? [{ id: 'yo', nombre: miNombre }]
      : [];

  const tareasVisibles =
    filtroResponsable === 'mias' && miNombre
      ? tareasList.filter((t) => t.asignadoA === miNombre)
      : tareasList;

  useEffect(() => {
    if (!isModalOpen) {
      setEditandoId(null);
      setNuevaTarea('');
      setAsignadoA('');
      setHorario('');
    }
  }, [isModalOpen]);

  const abrirNueva = () => {
    setEditandoId(null);
    setNuevaTarea('');
    setAsignadoA('');
    setHorario('');
    setIsModalOpen(true);
  };

  const abrirEditar = (task) => {
    setEditandoId(task.id);
    setNuevaTarea(task.tarea || '');
    setAsignadoA(task.asignadoA || '');
    setHorario(task.horario || '');
    setIsModalOpen(true);
  };

  const handleSaveTask = async (e) => {
    e.preventDefault();
    if (!nuevaTarea.trim() || !activePet || guardando) return;

    setGuardando(true);
    const actualizadas = editandoId
      ? tareasList.map((t) =>
          t.id === editandoId
            ? {
                ...t,
                tarea: nuevaTarea.trim(),
                asignadoA: asignadoA || '',
                horario: horario || '',
              }
            : t
        )
      : [
          ...tareasList,
          {
            id: Date.now().toString(),
            tarea: nuevaTarea.trim(),
            completada: false,
            lastCompletedDate: null,
            completedBy: null,
            completedAt: null,
            asignadoA: asignadoA || '',
            horario: horario || '',
          },
        ];

    try {
      await updateDoc(doc(db, 'pets', activePet.id), { tareas: actualizadas });
      vibrateSuccess();
      showToast(editandoId ? 'Rutina actualizada' : 'Rutina agregada');
      setIsModalOpen(false);
    } catch (err) {
      console.error('Error al guardar tarea:', err);
      showToast('No se pudo guardar la rutina. Inténtalo de nuevo.', { type: 'error' });
    } finally {
      setGuardando(false);
    }
  };

  const handleToggle = async (id) => {
    vibrate();
    try {
      await toggleTarea(id);
    } catch (err) {
      showToast('No se pudo actualizar la rutina.', { type: 'error' });
    }
  };

  const handleDelete = async (task) => {
    if (!activePet || eliminandoId) return;
    setEliminandoId(task.id);
    const petId = activePet.id;
    const copia = { ...task };
    const restantes = tareasList.filter((t) => t.id !== task.id);

    try {
      await updateDoc(doc(db, 'pets', petId), { tareas: restantes });
      vibrate();
      showToast(`Rutina "${task.tarea}" eliminada`, {
        type: 'info',
        actionLabel: 'Deshacer',
        onAction: async () => {
          try {
            await updateDoc(doc(db, 'pets', petId), { tareas: [...restantes, copia] });
            showToast('Rutina restaurada');
          } catch (err) {
            showToast('No se pudo restaurar la rutina.', { type: 'error' });
          }
        },
      });
    } catch (err) {
      console.error('Error al eliminar tarea:', err);
      showToast('No se pudo eliminar la rutina.', { type: 'error' });
    } finally {
      setEliminandoId('');
    }
  };

  return (
    <div className="card">
      <div className="card-title-row">
        <h3 className="card-title">
          <CheckSquare size={18} /> Rutinas y cuidados diarios
        </h3>
        <span className="task-counter">
          {completedCount} / {tareasList.length}
        </span>
      </div>

      <div className="task-progress-bar">
        <div className="task-progress-fill" style={{ width: `${progressPercent}%` }} />
      </div>

      {todoCompletado && (
        <div className="task-celebration" role="status">
          <Award size={16} aria-hidden="true" />
          <span>Todas las rutinas de hoy están completadas.</span>
        </div>
      )}

      {members.length > 1 && miNombre && tareasList.length > 0 && (
        <div className="task-filter-row" role="group" aria-label="Filtrar rutinas">
          <button
            type="button"
            className={`record-chip ${filtroResponsable === 'todas' ? 'active' : ''}`}
            onClick={() => setFiltroResponsable('todas')}
          >
            Todas ({tareasList.length})
          </button>
          <button
            type="button"
            className={`record-chip ${filtroResponsable === 'mias' ? 'active' : ''}`}
            onClick={() => setFiltroResponsable('mias')}
          >
            Mis tareas ({tareasList.filter((t) => t.asignadoA === miNombre).length})
          </button>
        </div>
      )}

      <p className="field-hint">Las rutinas se reinician automáticamente cada día.</p>

      {tareasVisibles.length === 0 ? (
        <div className="empty-state">
          <p>
            {filtroResponsable === 'mias'
              ? 'No tienes rutinas asignadas directamente.'
              : 'No hay tareas programadas para hoy.'}
          </p>
          {filtroResponsable === 'todas' && (
            <p className="empty-hint">
              Agrega rutinas de alimentación, paseo o medicina y asígnalas a un miembro de la familia.
            </p>
          )}
        </div>
      ) : (
        <ul className="task-list">
          {tareasVisibles.map((task) => {
            const Icono = iconoTarea(task.tarea);
            const hecha = estaCompletada(task);
            return (
              <li key={task.id} className={`task-card ${hecha ? 'task-done' : ''}`}>
                <label className="task-label">
                  <input
                    type="checkbox"
                    className="task-checkbox"
                    checked={hecha}
                    onChange={() => handleToggle(task.id)}
                  />
                  <span className="task-icon">
                    <Icono size={17} />
                  </span>
                  <div className="task-text-block">
                    <span className="task-name">{task.tarea}</span>
                    <span className={`task-meta ${hecha ? 'done' : ''}`}>
                      {hecha
                        ? `Hecho${task.completedAt ? ` · ${task.completedAt}` : ''}${
                            task.completedBy ? ` · ${task.completedBy}` : ''
                          }`
                        : task.horario
                        ? `Por hacer · ${task.horario}`
                        : 'Por hacer'}
                    </span>
                  </div>
                </label>

                <div className="task-right-actions">
                  {task.asignadoA && (
                    <span className="task-assignee">
                      <UserRound size={12} /> {task.asignadoA}
                    </span>
                  )}
                  <button
                    type="button"
                    className="icon-btn icon-btn-neutral"
                    onClick={() => abrirEditar(task)}
                    aria-label={`Editar la tarea ${task.tarea}`}
                    title="Editar tarea"
                  >
                    <Pencil size={14} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="task-delete"
                    onClick={() => handleDelete(task)}
                    disabled={eliminandoId === task.id}
                    aria-label={`Eliminar la tarea ${task.tarea}`}
                    title="Eliminar tarea"
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <button type="button" className="btn-dashed" onClick={abrirNueva}>
        <Plus size={16} /> Añadir tarea diaria
      </button>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editandoId ? 'Editar tarea diaria' : 'Nueva tarea diaria'}
      >
        <form onSubmit={handleSaveTask} className="form-stack">
          <div className="input-group">
            <label className="input-label" htmlFor="task-desc">
              Descripción de la tarea
            </label>
            <input
              id="task-desc"
              type="text"
              className="input-field"
              value={nuevaTarea}
              onChange={(e) => setNuevaTarea(e.target.value)}
              required
              autoFocus
            />
          </div>

          <div className="form-row">
            <div className="input-group">
              <label className="input-label" htmlFor="task-horario">
                <Clock size={13} aria-hidden="true" /> Hora sugerida (opcional)
              </label>
              <input
                id="task-horario"
                type="time"
                className="input-field"
                value={horario}
                onChange={(e) => setHorario(e.target.value)}
              />
            </div>

            <div className="input-group">
              <label className="input-label" htmlFor="task-asignado">
                Asignar a
              </label>
              <select
                id="task-asignado"
                className="input-field"
                value={asignadoA}
                onChange={(e) => setAsignadoA(e.target.value)}
              >
                <option value="">Sin asignar</option>
                {responsables.map((persona) => (
                  <option key={persona.id} value={persona.nombre}>
                    {persona.nombre}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <span className="field-hint">
            Las tareas se sincronizan en tiempo real con los demás dispositivos de la familia.
          </span>

          <button type="submit" className="btn btn-primary" disabled={guardando}>
            {guardando ? 'Guardando…' : editandoId ? 'Guardar cambios' : 'Guardar tarea'}
          </button>
        </form>
      </Modal>
    </div>
  );
}
