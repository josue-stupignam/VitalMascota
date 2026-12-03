import React, { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Activity,
  CalendarDays,
  Check,
  ClipboardList,
  FileDown,
  Pencil,
  Phone,
  Plus,
  Scale,
  Search,
  ShieldAlert,
  Stethoscope,
  Trash2,
} from 'lucide-react';
import PageHeader from '../components/layout/PageHeader';
import Modal from '../components/ui/Modal';
import QREmergencyModal from '../components/medical/QREmergencyModal';
import WeightChart from '../components/medical/WeightChart';
import { usePet } from '../context/PetContext';
import { useToast } from '../context/ToastContext';
import {
  CATEGORIAS_REGISTRO,
  ESTADOS_REGISTRO,
  normalizarRegistros,
  ordenarHistorialPeso,
  pesoFueraDeRango,
  registrosPendientes,
} from '../lib/medico';
import { getTalla, tallaDesdePeso } from '../lib/pets';
import { formatearFecha, getTodayLocalDate } from '../lib/fechas';
import { vibrate, vibrateSuccess } from '../lib/haptics';
import '../styles/medical-dashboard.css';

const TABS = [
  { key: 'registros', label: 'Registros', icon: ClipboardList },
  { key: 'peso', label: 'Peso', icon: Scale },
  { key: 'contactos', label: 'Contactos', icon: Phone },
];

const formRegistroVacio = () => ({
  nombre: '',
  categoria: 'Vacuna',
  estado: 'Aplicada',
  fecha: getTodayLocalDate(),
  detalles: '',
});

const formPesoVacio = () => ({
  fecha: getTodayLocalDate(),
  peso: '',
});

export default function MedicalDashboard() {
  const location = useLocation();
  const { activePet, activePetId, pets, setActivePet, updateActivePetMedico } = usePet();
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState(location.state?.tab || 'registros');
  const [filtro, setFiltro] = useState(location.state?.categoria || 'Todas');
  const [busqueda, setBusqueda] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [editandoId, setEditandoId] = useState(null);
  const [formData, setFormData] = useState(formRegistroVacio());
  const [pesoData, setPesoData] = useState(formPesoVacio());
  const [errorMsg, setErrorMsg] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [contacto, setContacto] = useState({
    veterinario: '',
    clinica: '',
    telefono: '',
    proximaCita: '',
    microchip: '',
  });

  const medico = activePet?.medico || {};
  const registros = useMemo(() => normalizarRegistros(medico), [medico]);
  const pendientes = useMemo(() => registrosPendientes(medico), [medico]);
  const talla = getTalla(activePet?.talla);
  const hoy = getTodayLocalDate();

  useEffect(() => {
    if (location.state?.tab) setActiveTab(location.state.tab);
    if (location.state?.categoria) setFiltro(location.state.categoria);
  }, [location.state]);

  useEffect(() => {
    setContacto({
      veterinario: medico.veterinario || '',
      clinica: medico.clinica || '',
      telefono: medico.telefono || '',
      proximaCita: medico.proximaCita || '',
      microchip: medico.microchip || '',
    });
  }, [
    activePet?.id,
    medico.veterinario,
    medico.clinica,
    medico.telefono,
    medico.proximaCita,
    medico.microchip,
  ]);

  useEffect(() => {
    setErrorMsg('');
    setFiltro('Todas');
    setBusqueda('');
  }, [activePetId]);

  const historialPeso = useMemo(() => medico.historialPeso || [], [medico]);
  const ultimoPeso = useMemo(() => {
    if (historialPeso.length === 0) return activePet?.peso;
    const ordenado = ordenarHistorialPeso(historialPeso);
    return ordenado[ordenado.length - 1].peso;
  }, [historialPeso, activePet]);

  const registrosFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    const lista = registros.filter((r) => {
      if (filtro !== 'Todas' && r.categoria !== filtro) return false;
      if (!q) return true;
      return (
        String(r.nombre || '').toLowerCase().includes(q) ||
        String(r.detalles || '').toLowerCase().includes(q) ||
        String(r.categoria || '').toLowerCase().includes(q)
      );
    });
    return [...lista].sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || '')));
  }, [registros, filtro, busqueda]);

  const salud = useMemo(() => {
    if (registros.length === 0) {
      return { estado: 'sin-datos', mensaje: 'Aún no hay registros médicos' };
    }
    if (pendientes.length > 0) {
      return {
        estado: 'proximo',
        mensaje: `${pendientes.length} ${
          pendientes.length === 1 ? 'registro pendiente' : 'registros pendientes'
        } de aplicar`,
      };
    }
    return { estado: 'ok', mensaje: 'No hay registros pendientes de aplicar' };
  }, [registros, pendientes]);

  if (!activePet) return null;

  const abrirModal = () => {
    setErrorMsg('');
    setEditandoId(null);
    setFormData(formRegistroVacio());
    setPesoData(formPesoVacio());
    setIsModalOpen(true);
  };

  const abrirEditar = (registro) => {
    setErrorMsg('');
    setEditandoId(registro.id);
    setFormData({
      nombre: registro.nombre || '',
      categoria: CATEGORIAS_REGISTRO.includes(registro.categoria) ? registro.categoria : 'Otro',
      estado: ESTADOS_REGISTRO.includes(registro.estado) ? registro.estado : 'Aplicada',
      fecha: registro.fecha || hoy,
      detalles: registro.detalles || '',
    });
    setActiveTab('registros');
    setIsModalOpen(true);
  };

  const cerrarModal = () => {
    setIsModalOpen(false);
    setEditandoId(null);
  };

  const setCampo = (campo) => (e) =>
    setFormData((prev) => ({
      ...prev,
      [campo]: e?.target ? e.target.value : e,
    }));

  const setPeso = (campo) => (e) =>
    setPesoData((prev) => ({ ...prev, [campo]: e.target.value }));

  const guardarRegistro = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!formData.nombre.trim()) {
      setErrorMsg('El nombre del registro es obligatorio.');
      return;
    }
    if (!CATEGORIAS_REGISTRO.includes(formData.categoria)) {
      setErrorMsg('Selecciona una categoría válida.');
      return;
    }
    if (!ESTADOS_REGISTRO.includes(formData.estado)) {
      setErrorMsg('Selecciona un estado válido.');
      return;
    }
    if (!formData.fecha) {
      setErrorMsg('La fecha es obligatoria.');
      return;
    }
    if (formData.estado === 'Aplicada' && formData.fecha > hoy) {
      setErrorMsg('Un registro aplicado no puede tener una fecha futura.');
      return;
    }

    const registroFinal = {
      id: editandoId || `${Date.now()}`,
      nombre: formData.nombre.trim(),
      categoria: formData.categoria,
      estado: formData.estado,
      fecha: formData.fecha,
      detalles: formData.detalles.trim(),
    };

    setGuardando(true);
    try {
      await updateActivePetMedico((prev) => {
        const actuales = normalizarRegistros(prev);
        const lista = editandoId
          ? actuales.map((r) => (r.id === editandoId ? registroFinal : r))
          : [...actuales, registroFinal];
        return { ...prev, registros: lista };
      });
      vibrateSuccess();
      showToast(editandoId ? 'Registro actualizado' : 'Registro médico guardado');
      cerrarModal();
    } catch (error) {
      setErrorMsg(error?.message || 'No se pudo guardar. Inténtalo de nuevo.');
    } finally {
      setGuardando(false);
    }
  };

  const marcarComoAplicada = async (registro) => {
    const fechaFinal = !registro.fecha || registro.fecha > hoy ? hoy : registro.fecha;
    try {
      await updateActivePetMedico((prev) => ({
        ...prev,
        registros: normalizarRegistros(prev).map((r) =>
          r.id === registro.id ? { ...r, estado: 'Aplicada', fecha: fechaFinal } : r
        ),
      }));
      vibrateSuccess();
      showToast(`${registro.nombre} marcada como aplicada`);
    } catch (error) {
      showToast(error?.message || 'No se pudo actualizar el estado.', { type: 'error' });
    }
  };

  const eliminarRegistro = async (registro) => {
    const copia = { ...registro };
    try {
      await updateActivePetMedico((prev) => ({
        ...prev,
        registros: normalizarRegistros(prev).filter((r) => r.id !== registro.id),
      }));
      vibrate();
      showToast(`Se eliminó "${registro.nombre}"`, {
        type: 'info',
        actionLabel: 'Deshacer',
        onAction: async () => {
          try {
            await updateActivePetMedico((prev) => ({
              ...prev,
              registros: [...normalizarRegistros(prev), copia],
            }));
            showToast('Registro restaurado');
          } catch (err) {
            showToast('No se pudo restaurar el registro.', { type: 'error' });
          }
        },
      });
    } catch (error) {
      showToast(error?.message || 'No se pudo eliminar el registro.', { type: 'error' });
    }
  };

  const guardarPeso = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    const peso = Number(pesoData.peso);

    if (!pesoData.fecha) {
      setErrorMsg('La fecha es obligatoria.');
      return;
    }
    if (pesoData.fecha > hoy) {
      setErrorMsg('No puedes registrar un peso con fecha futura.');
      return;
    }
    if (!Number.isFinite(peso) || peso <= 0) {
      setErrorMsg('Ingresa un peso mayor a 0 kg.');
      return;
    }

    const nuevoPunto = { fecha: pesoData.fecha, peso, creadoEn: Date.now() };
    const nuevaLista = ordenarHistorialPeso([...historialPeso, nuevoPunto]);
    const masReciente = nuevaLista[nuevaLista.length - 1];
    const nuevaTalla = tallaDesdePeso(masReciente.peso);
    const extraPatch = nuevaTalla
      ? { peso: Number(masReciente.peso), talla: nuevaTalla }
      : { peso: Number(masReciente.peso) };

    setGuardando(true);
    try {
      await updateActivePetMedico(
        (prev) => ({
          ...prev,
          historialPeso: [...(prev.historialPeso || []), nuevoPunto],
        }),
        extraPatch
      );
      vibrateSuccess();
      showToast('Peso registrado y actualizado en las tarjetas');
      cerrarModal();
    } catch (error) {
      setErrorMsg(error?.message || 'No se pudo guardar. Inténtalo de nuevo.');
    } finally {
      setGuardando(false);
    }
  };

  const eliminarPeso = async (originalIndex) => {
    const eliminado = historialPeso[originalIndex];
    if (!eliminado) return;
    const restante = historialPeso.filter((_, idx) => idx !== originalIndex);
    const ordenado = ordenarHistorialPeso(restante);
    const masReciente = ordenado[ordenado.length - 1];
    const extraPatch =
      masReciente && tallaDesdePeso(masReciente.peso)
        ? { peso: Number(masReciente.peso), talla: tallaDesdePeso(masReciente.peso) }
        : null;

    try {
      await updateActivePetMedico(
        (prev) => ({
          ...prev,
          historialPeso: (prev.historialPeso || []).filter((_, idx) => idx !== originalIndex),
        }),
        extraPatch
      );
      vibrate();
      showToast(`Peso de ${eliminado.peso} kg eliminado`, {
        type: 'info',
        actionLabel: 'Deshacer',
        onAction: async () => {
          try {
            const restaurada = ordenarHistorialPeso([...restante, eliminado]);
            const ultimoRestaurado = restaurada[restaurada.length - 1];
            const patchRestaurar =
              ultimoRestaurado && tallaDesdePeso(ultimoRestaurado.peso)
                ? {
                    peso: Number(ultimoRestaurado.peso),
                    talla: tallaDesdePeso(ultimoRestaurado.peso),
                  }
                : null;
            await updateActivePetMedico(
              (prev) => ({
                ...prev,
                historialPeso: [...(prev.historialPeso || []), eliminado],
              }),
              patchRestaurar
            );
            showToast('Registro de peso restaurado');
          } catch (err) {
            showToast('No se pudo restaurar el peso.', { type: 'error' });
          }
        },
      });
    } catch (error) {
      showToast(error?.message || 'No se pudo eliminar el registro de peso.', { type: 'error' });
    }
  };

  const guardarContactos = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setGuardando(true);
    try {
      await updateActivePetMedico({
        veterinario: contacto.veterinario.trim(),
        clinica: contacto.clinica.trim(),
        telefono: contacto.telefono.trim(),
        proximaCita: contacto.proximaCita,
        microchip: contacto.microchip.trim(),
      });
      vibrateSuccess();
      showToast('Contactos veterinarios guardados');
    } catch (error) {
      setErrorMsg(error?.message || 'No se pudo guardar. Inténtalo de nuevo.');
    } finally {
      setGuardando(false);
    }
  };

  const tituloModal =
    activeTab === 'peso'
      ? 'Registrar peso'
      : editandoId
      ? 'Editar registro médico'
      : 'Añadir registro médico';

  return (
    <main className="page medical-page">
      <div className="no-print">
        <PageHeader
          title="Historial Médico"
          subtitle={`Expediente de ${activePet.nombre}${ultimoPeso ? ` • ${ultimoPeso} kg` : ''}`}
          icon={<Stethoscope size={22} />}
          rightAction={
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => window.print()}
              title="Descargar respaldo en PDF"
            >
              <FileDown size={16} /> PDF
            </button>
          }
        />

        <div className="medical-toolbar">
          <label className="medical-pet-picker" htmlFor="med-mascota">
            <span className="section-label">Mascota</span>
            <select
              id="med-mascota"
              className="input-field"
              value={activePetId || ''}
              onChange={(e) => setActivePet(e.target.value)}
            >
              {pets.map((pet) => (
                <option key={pet.id} value={pet.id}>
                  {pet.nombre}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="btn-emergency-transfer"
            onClick={() => setIsQrModalOpen(true)}
          >
            <ShieldAlert size={18} /> Transferencia One-Click
          </button>
        </div>

        <div className={`health-banner health-${salud.estado}`}>
          {salud.estado === 'proximo' ? <CalendarDays size={18} /> : <Activity size={18} />}
          <span>{salud.mensaje}</span>
        </div>

        <div className="tabs-container">
          {TABS.map(({ key, label, icon: Icono }) => (
            <button
              key={key}
              type="button"
              className={`tab-button ${activeTab === key ? 'active' : ''}`}
              onClick={() => setActiveTab(key)}
            >
              <Icono size={16} /> {label}
            </button>
          ))}
        </div>
      </div>

      <div className="tab-content print-area">
        <div className="print-only print-header">
          <h2>{activePet.nombre}</h2>
          <p>
            {activePet.raza || activePet.especie} • {activePet.edad || 'Edad no registrada'} • Talla{' '}
            {talla.label}
          </p>
        </div>

        {activeTab === 'registros' && (
          <>
            {registros.length > 0 && (
              <div className="record-search no-print">
                <Search size={16} className="record-search-icon" aria-hidden="true" />
                <input
                  type="search"
                  className="input-field record-search-input"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="Buscar registro"
                  aria-label="Buscar registros médicos"
                />
              </div>
            )}

            <div className="record-filters no-print" role="group" aria-label="Filtrar por categoría">
              {['Todas', ...CATEGORIAS_REGISTRO].map((categoria) => (
                <button
                  key={categoria}
                  type="button"
                  className={`record-chip ${filtro === categoria ? 'active' : ''}`}
                  aria-pressed={filtro === categoria}
                  onClick={() => setFiltro(categoria)}
                >
                  {categoria}
                </button>
              ))}
            </div>

            {registrosFiltrados.length === 0 ? (
              <p className="empty-state">
                {busqueda.trim()
                  ? 'No se encontraron registros que coincidan con tu búsqueda.'
                  : filtro === 'Todas'
                  ? 'Aún no hay registros médicos para esta mascota.'
                  : `No hay registros en la categoría ${filtro}.`}
              </p>
            ) : (
              <div className="medical-list">
                {registrosFiltrados.map((registro) => (
                  <div key={registro.id} className="medical-card record-card">
                    <div className="medical-info">
                      <div className="record-heading">
                        <span className="medical-title">{registro.nombre}</span>
                        <span className="record-category">{registro.categoria}</span>
                      </div>
                      <span className="medical-date">
                        {registro.fecha ? formatearFecha(registro.fecha) : 'Sin fecha'}
                      </span>
                      {registro.detalles && (
                        <span className="medical-desc">{registro.detalles}</span>
                      )}
                    </div>

                    <div className="record-right">
                      <span
                        className={`status-pill ${
                          registro.estado === 'Aplicada' ? 'light-ok' : 'light-proximo'
                        }`}
                      >
                        {registro.estado}
                      </span>

                      <div className="record-actions no-print">
                        {registro.estado === 'Pendiente de aplicar' && (
                          <button
                            type="button"
                            className="btn-record-apply"
                            onClick={() => marcarComoAplicada(registro)}
                            title="Marcar como aplicada"
                          >
                            <Check size={14} aria-hidden="true" /> Aplicar
                          </button>
                        )}
                        <button
                          type="button"
                          className="icon-btn icon-btn-neutral"
                          onClick={() => abrirEditar(registro)}
                          title="Editar registro"
                          aria-label={`Editar ${registro.nombre}`}
                        >
                          <Pencil size={15} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => eliminarRegistro(registro)}
                          title="Eliminar registro"
                          aria-label={`Eliminar ${registro.nombre}`}
                        >
                          <Trash2 size={15} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {activeTab === 'peso' && (
          <div className="weight-tab">
            <WeightChart
              historial={medico.historialPeso || []}
              tallaKey={activePet.talla}
              onDeletePoint={eliminarPeso}
            />
            {pesoFueraDeRango(ultimoPeso, activePet.talla) === 'bajo' && (
              <p className="weight-warning">
                El peso registrado está por debajo del rango saludable de la talla {talla.label}.
              </p>
            )}
            {pesoFueraDeRango(ultimoPeso, activePet.talla) === 'alto' && (
              <p className="weight-warning">
                El peso registrado está por encima del rango saludable de la talla {talla.label}.
              </p>
            )}
          </div>
        )}

        {activeTab === 'contactos' && (
          <form className="medical-form contact-form no-print" onSubmit={guardarContactos}>
            <p className="field-hint">
              Estos datos aparecen en el QR de emergencia y en el enlace del cuidador.
            </p>
            {errorMsg && <p className="form-error">{errorMsg}</p>}
            <div className="input-group">
              <label className="input-label" htmlFor="contacto-vet">
                Veterinario de cabecera
              </label>
              <input
                id="contacto-vet"
                type="text"
                className="input-field"
                value={contacto.veterinario}
                onChange={(e) => setContacto((p) => ({ ...p, veterinario: e.target.value }))}
              />
            </div>
            <div className="input-group">
              <label className="input-label" htmlFor="contacto-clinica">
                Clínica
              </label>
              <input
                id="contacto-clinica"
                type="text"
                className="input-field"
                value={contacto.clinica}
                onChange={(e) => setContacto((p) => ({ ...p, clinica: e.target.value }))}
              />
            </div>
            <div className="input-group">
              <label className="input-label" htmlFor="contacto-telefono">
                Teléfono de emergencia
              </label>
              <input
                id="contacto-telefono"
                type="tel"
                inputMode="tel"
                className="input-field"
                value={contacto.telefono}
                onChange={(e) => setContacto((p) => ({ ...p, telefono: e.target.value }))}
              />
            </div>
            <div className="input-group">
              <label className="input-label" htmlFor="contacto-cita">
                Próxima cita
              </label>
              <input
                id="contacto-cita"
                type="date"
                className="input-field"
                value={contacto.proximaCita}
                onChange={(e) => setContacto((p) => ({ ...p, proximaCita: e.target.value }))}
              />
            </div>
            <div className="input-group">
              <label className="input-label" htmlFor="contacto-microchip">
                Microchip
              </label>
              <input
                id="contacto-microchip"
                type="text"
                className="input-field"
                value={contacto.microchip}
                onChange={(e) => setContacto((p) => ({ ...p, microchip: e.target.value }))}
                placeholder="Número de microchip"
              />
            </div>
            <button type="submit" className="btn-submit-medical" disabled={guardando}>
              {guardando ? 'Guardando…' : 'Guardar contactos'}
            </button>
          </form>
        )}

        {medico.veterinario && (
          <div className="print-only print-footer">
            <p>Veterinario: {medico.veterinario}</p>
            {medico.clinica && <p>Clínica: {medico.clinica}</p>}
            {medico.telefono && <p>Teléfono: {medico.telefono}</p>}
          </div>
        )}
      </div>

      {activeTab !== 'contactos' && (
        <button type="button" className="fab-button no-print" onClick={abrirModal}>
          <Plus size={18} /> {activeTab === 'peso' ? 'Registrar peso' : 'Añadir registro'}
        </button>
      )}

      <Modal isOpen={isModalOpen} onClose={cerrarModal} title={tituloModal}>
        {activeTab === 'peso' ? (
          <form onSubmit={guardarPeso} className="medical-form">
            <div className="input-group">
              <label className="input-label" htmlFor="med-peso-fecha">
                Fecha *
              </label>
              <input
                id="med-peso-fecha"
                type="date"
                className="input-field"
                required
                max={hoy}
                value={pesoData.fecha}
                onChange={setPeso('fecha')}
              />
            </div>
            <div className="input-group">
              <label className="input-label" htmlFor="med-peso">
                Peso (kg) *
              </label>
              <input
                id="med-peso"
                type="number"
                step="0.1"
                min="0"
                className="input-field"
                required
                value={pesoData.peso}
                onChange={setPeso('peso')}
                placeholder={`Rango saludable: ${talla.rango}`}
              />
            </div>
            {errorMsg && <p className="form-error">{errorMsg}</p>}
            <button type="submit" className="btn-submit-medical" disabled={guardando}>
              {guardando ? 'Guardando…' : 'Guardar'}
            </button>
          </form>
        ) : (
          <form onSubmit={guardarRegistro} className="medical-form">
            <div className="input-group">
              <label className="input-label" htmlFor="med-nombre">
                Nombre *
              </label>
              <input
                id="med-nombre"
                type="text"
                className="input-field"
                required
                value={formData.nombre}
                onChange={setCampo('nombre')}
              />
            </div>

            <div className="form-row">
              <div className="input-group">
                <label className="input-label" htmlFor="med-categoria">
                  Categoría *
                </label>
                <select
                  id="med-categoria"
                  className="input-field"
                  required
                  value={formData.categoria}
                  onChange={setCampo('categoria')}
                >
                  {CATEGORIAS_REGISTRO.map((categoria) => (
                    <option key={categoria} value={categoria}>
                      {categoria}
                    </option>
                  ))}
                </select>
              </div>

              <div className="input-group">
                <label className="input-label" htmlFor="med-estado">
                  Estado *
                </label>
                <select
                  id="med-estado"
                  className="input-field"
                  required
                  value={formData.estado}
                  onChange={setCampo('estado')}
                >
                  {ESTADOS_REGISTRO.map((estado) => (
                    <option key={estado} value={estado}>
                      {estado}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="input-group">
              <label className="input-label" htmlFor="med-fecha">
                Fecha *
              </label>
              <input
                id="med-fecha"
                type="date"
                className="input-field"
                required
                max={formData.estado === 'Aplicada' ? hoy : undefined}
                value={formData.fecha}
                onChange={setCampo('fecha')}
              />
              <span className="field-hint">
                {formData.estado === 'Aplicada'
                  ? 'Para registros aplicados solo se permiten fechas de hoy o anteriores.'
                  : 'Puedes registrar fechas pasadas o futuras para dosis pendientes.'}
              </span>
            </div>

            <div className="input-group">
              <label className="input-label" htmlFor="med-detalle">
                Detalles
              </label>
              <textarea
                id="med-detalle"
                className="input-field medical-textarea"
                rows="3"
                value={formData.detalles}
                onChange={setCampo('detalles')}
              />
            </div>

            {errorMsg && <p className="form-error">{errorMsg}</p>}

            <button type="submit" className="btn-submit-medical" disabled={guardando}>
              {guardando ? 'Guardando…' : editandoId ? 'Guardar cambios' : 'Guardar'}
            </button>
          </form>
        )}
      </Modal>

      <QREmergencyModal isOpen={isQrModalOpen} onClose={() => setIsQrModalOpen(false)} />
    </main>
  );
}
