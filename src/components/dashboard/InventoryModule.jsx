import React, { useEffect, useState } from 'react';
import { Lightbulb, Package, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { usePet } from '../../context/PetContext';
import { useToast } from '../../context/ToastContext';
import Modal from '../ui/Modal';
import {
  calcularDiasRestantes,
  estadoInventario,
  getPorcionDiaria,
  getTalla,
} from '../../lib/pets';
import { formatearFecha, sumarDiasLocal } from '../../lib/fechas';
import { vibrate, vibrateSuccess } from '../../lib/haptics';
import '../../styles/global.css';

const ETIQUETA_ESTADO = {
  ok: 'Abasto suficiente',
  proximo: 'Por agotarse',
  critico: 'Se agota pronto',
  'sin-datos': 'Sin cálculo',
};

export default function InventoryModule() {
  const { items, addInventoryItem, updateInventoryItem, removeInventoryItem, activePet } = usePet();
  const { showToast } = useToast();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editandoId, setEditandoId] = useState(null);

  const [tipo, setTipo] = useState('alimento');
  const [nombre, setNombre] = useState('');
  const [cantidadKg, setCantidadKg] = useState('');
  const [cantidadOtro, setCantidadOtro] = useState('');
  const [unidadOtro, setUnidadOtro] = useState('latas');
  const [porcionManual, setPorcionManual] = useState('');
  const [consumoOtro, setConsumoOtro] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [guardando, setGuardando] = useState(false);

  const tallaKey = activePet?.talla || 'mediana';
  const talla = getTalla(tallaKey);
  const porcionSugerida = getPorcionDiaria(tallaKey);
  const porcionEfectiva = getPorcionDiaria(tallaKey, porcionManual);

  const gramosTotales = Math.round((parseFloat(cantidadKg) || 0) * 1000);
  const diasCalculados =
    tipo === 'alimento'
      ? calcularDiasRestantes(gramosTotales, porcionEfectiva)
      : calcularDiasRestantes(parseFloat(cantidadOtro), parseFloat(consumoOtro));

  useEffect(() => {
    if (!isModalOpen) {
      setEditandoId(null);
      setTipo('alimento');
      setNombre('');
      setCantidadKg('');
      setCantidadOtro('');
      setUnidadOtro('latas');
      setPorcionManual('');
      setConsumoOtro('');
      setErrorMsg('');
    }
  }, [isModalOpen]);

  const abrirNuevo = () => {
    setEditandoId(null);
    setIsModalOpen(true);
  };

  const abrirEditar = (item) => {
    setEditandoId(item.id);
    setTipo(item.tipo === 'insumo' ? 'insumo' : 'alimento');
    setNombre(item.nombre || '');
    if (item.tipo === 'insumo') {
      setCantidadOtro(String(item.total || ''));
      setUnidadOtro(item.unidad || 'latas');
      setConsumoOtro(String(item.porcionDiaria || ''));
      setCantidadKg('');
      setPorcionManual('');
    } else {
      setCantidadKg(item.total ? String(Number((item.total / 1000).toFixed(2))) : '');
      setPorcionManual(item.porcionDiaria ? String(item.porcionDiaria) : '');
      setCantidadOtro('');
      setConsumoOtro('');
    }
    setErrorMsg('');
    setIsModalOpen(true);
  };

  const reabastecer = async (item) => {
    const dias = calcularDiasRestantes(item.total, item.porcionDiaria);
    try {
      await updateInventoryItem(item.id, {
        diasRestantes: dias,
        fechaActualizacion: new Date().toLocaleDateString('es-MX'),
        actualizadoEn: new Date().toISOString(),
      });
      vibrateSuccess();
      showToast(`"${item.nombre}" reabastecido (${dias} días)`);
    } catch (err) {
      showToast('No se pudo reabastecer el insumo.', { type: 'error' });
    }
  };

  const eliminar = async (item) => {
    const copia = { ...item };
    try {
      await removeInventoryItem(item.id);
      vibrate();
      showToast(`Insumo "${item.nombre}" eliminado`, {
        type: 'info',
        actionLabel: 'Deshacer',
        onAction: async () => {
          try {
            await addInventoryItem(copia);
            showToast('Insumo restaurado');
          } catch (err) {
            showToast('No se pudo restaurar el insumo.', { type: 'error' });
          }
        },
      });
    } catch (err) {
      showToast('No se pudo eliminar el insumo.', { type: 'error' });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!nombre.trim() || guardando) return;

    const kilos = parseFloat(cantidadKg);
    const consumoDiario = parseFloat(consumoOtro);
    if (tipo === 'alimento' && (!Number.isFinite(kilos) || kilos <= 0)) {
      setErrorMsg('Indica cuántos kilogramos de alimento tienes (mayor que 0).');
      return;
    }
    if (tipo === 'insumo' && (!Number.isFinite(consumoDiario) || consumoDiario <= 0)) {
      setErrorMsg('Indica la cantidad total y el consumo diario (mayores que 0).');
      return;
    }
    setErrorMsg('');

    let newItem;
    if (tipo === 'alimento') {
      newItem = {
        nombre: nombre.trim(),
        tipo: 'alimento',
        total: gramosTotales,
        unidad: 'g',
        porcionDiaria: porcionEfectiva,
        diasRestantes: calcularDiasRestantes(gramosTotales, porcionEfectiva),
      };
    } else {
      const total = parseFloat(cantidadOtro) || 0;
      const consumo = consumoDiario;
      newItem = {
        nombre: nombre.trim(),
        tipo: 'insumo',
        total,
        unidad: unidadOtro,
        porcionDiaria: consumo,
        diasRestantes: calcularDiasRestantes(total, consumo),
      };
    }

    newItem.fechaActualizacion = new Date().toLocaleDateString('es-MX');
    newItem.actualizadoEn = new Date().toISOString();

    setGuardando(true);
    try {
      if (editandoId) {
        await updateInventoryItem(editandoId, newItem);
        showToast('Insumo actualizado');
      } else {
        await addInventoryItem(newItem);
        showToast('Insumo registrado');
      }
      vibrateSuccess();
      setIsModalOpen(false);
    } catch (err) {
      setErrorMsg('No se pudo guardar el insumo. Inténtalo de nuevo.');
    } finally {
      setGuardando(false);
    }
  };

  const inventoryList = items || [];

  return (
    <div className="card">
      <div className="card-title-row">
        <h3 className="card-title">
          <Package size={18} /> Insumos y Alimento
        </h3>
        <span className="section-label">Ración automática</span>
      </div>

      {inventoryList.length === 0 ? (
        <div className="empty-state">
          <p>No tienes insumos ni alimento registrados.</p>
          <p className="empty-hint">
            Registra el saco de croquetas en kilogramos y calcularemos cuántos días durará según la
            talla de {activePet?.nombre || 'tu mascota'}.
          </p>
        </div>
      ) : (
        <ul className="inventory-list">
          {inventoryList.map((item) => {
            const diasVividos = item.actualizadoEn
              ? Math.floor((Date.now() - new Date(item.actualizadoEn).getTime()) / 86400000)
              : 0;
            const diasRestantes = Number.isFinite(item.diasRestantes)
              ? Math.max(0, item.diasRestantes - Math.max(0, diasVividos))
              : item.diasRestantes;
            const estado = estadoInventario(diasRestantes);
            const fechaFin =
              Number.isFinite(diasRestantes) && diasRestantes > 0
                ? formatearFecha(sumarDiasLocal(diasRestantes))
                : null;

            return (
              <li key={item.id} className="inventory-item">
                <div className="inventory-info">
                  <div className="inventory-name">{item.nombre}</div>
                  <span className="inventory-qty">
                    Total: {item.total} {item.unidad}
                    {item.porcionDiaria
                      ? ` • Ración: ${item.porcionDiaria} ${item.unidad}/día`
                      : ''}
                  </span>
                  {fechaFin && (
                    <span className="inventory-eta">Se agota aprox. el {fechaFin}</span>
                  )}
                </div>

                <div className="inventory-status">
                  <span className={`days-left days-${estado}`}>
                    {diasRestantes === null ? 'Sin cálculo' : `${diasRestantes} días`}
                  </span>
                  <span className={`inventory-light light-${estado}`}>
                    {ETIQUETA_ESTADO[estado]}
                  </span>
                  <button
                    type="button"
                    className="icon-btn icon-btn-neutral"
                    onClick={() => reabastecer(item)}
                    title="Reabastecer al 100%"
                    aria-label={`Reabastecer ${item.nombre}`}
                  >
                    <RefreshCw size={15} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn icon-btn-neutral"
                    onClick={() => abrirEditar(item)}
                    title="Editar insumo"
                    aria-label={`Editar ${item.nombre}`}
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => eliminar(item)}
                    title="Eliminar insumo"
                    aria-label={`Eliminar ${item.nombre}`}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <button type="button" className="btn-dashed" onClick={abrirNuevo}>
        <Plus size={16} /> Registrar insumo o alimento
      </button>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editandoId ? 'Editar insumo' : 'Registrar Insumo'}
      >
        <form onSubmit={handleSubmit} className="form-stack">
          <div className="input-group">
            <span className="input-label">Tipo de registro</span>
            <div className="segmented">
              <button
                type="button"
                className={tipo === 'alimento' ? 'active' : ''}
                onClick={() => setTipo('alimento')}
              >
                Alimento
              </button>
              <button
                type="button"
                className={tipo === 'insumo' ? 'active' : ''}
                onClick={() => setTipo('insumo')}
              >
                Otro insumo
              </button>
            </div>
          </div>

          <div className="input-group">
            <label className="input-label" htmlFor="inv-nombre">
              Nombre
            </label>
            <input
              id="inv-nombre"
              type="text"
              className="input-field"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              required
              autoFocus
            />
          </div>

          {tipo === 'alimento' ? (
            <>
              <div className="input-group">
                <label className="input-label" htmlFor="inv-kg">
                  Cantidad disponible (kg)
                </label>
                <input
                  id="inv-kg"
                  type="number"
                  step="0.1"
                  min="0"
                  className="input-field"
                  value={cantidadKg}
                  onChange={(e) => setCantidadKg(e.target.value)}
                  required
                />
                {gramosTotales > 0 && (
                  <span className="field-hint">
                    Equivale a {gramosTotales.toLocaleString('es-MX')} gramos
                  </span>
                )}
              </div>

              <div className="input-group">
                <label className="input-label" htmlFor="inv-porcion">
                  Ración diaria (gramos)
                </label>
                <input
                  id="inv-porcion"
                  type="number"
                  step="1"
                  min="1"
                  className="input-field"
                  placeholder={`Sugerida: ${porcionSugerida} g`}
                  value={porcionManual}
                  onChange={(e) => setPorcionManual(e.target.value)}
                />
                <span className="field-hint">
                  <Lightbulb size={13} /> Ración automática para talla {talla.label} ({talla.rango}):{' '}
                  <strong>{porcionSugerida} g/día</strong>. Déjalo vacío para usarla.
                </span>
              </div>

              {diasCalculados !== null && (
                <div className={`calc-preview cal-${estadoInventario(diasCalculados)}`}>
                  <span className="calc-dias">{diasCalculados} días de alimento</span>
                  <span className="calc-detalle">
                    {gramosTotales} g ÷ {porcionEfectiva} g/día ·{' '}
                    {ETIQUETA_ESTADO[estadoInventario(diasCalculados)]}
                  </span>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="form-row">
                <div className="input-group">
                  <label className="input-label" htmlFor="inv-cantidad">
                    Cantidad
                  </label>
                  <input
                    id="inv-cantidad"
                    type="number"
                    step="0.1"
                    min="0"
                    className="input-field"
                    value={cantidadOtro}
                    onChange={(e) => setCantidadOtro(e.target.value)}
                    required
                  />
                </div>

                <div className="input-group">
                  <label className="input-label" htmlFor="inv-unidad">
                    Unidad
                  </label>
                  <select
                    id="inv-unidad"
                    className="input-field"
                    value={unidadOtro}
                    onChange={(e) => setUnidadOtro(e.target.value)}
                  >
                    <option value="latas">Latas / Sobres</option>
                    <option value="pastillas">Pastillas / Dosis</option>
                    <option value="ml">Mililitros (ml)</option>
                  </select>
                </div>
              </div>

              <div className="input-group">
                <label className="input-label" htmlFor="inv-consumo">
                  Consumo diario
                </label>
                <input
                  id="inv-consumo"
                  type="number"
                  step="0.1"
                  min="0"
                  className="input-field"
                  value={consumoOtro}
                  onChange={(e) => setConsumoOtro(e.target.value)}
                  required
                />
              </div>

              {diasCalculados !== null && (
                <div className={`calc-preview cal-${estadoInventario(diasCalculados)}`}>
                  <span className="calc-dias">{diasCalculados} días de abasto</span>
                  <span className="calc-detalle">
                    {cantidadOtro} ÷ {consumoOtro}/día ·{' '}
                    {ETIQUETA_ESTADO[estadoInventario(diasCalculados)]}
                  </span>
                </div>
              )}
            </>
          )}

          {errorMsg && <p className="form-error">{errorMsg}</p>}
          <button type="submit" className="btn btn-primary" disabled={guardando}>
            {guardando ? 'Guardando…' : editandoId ? 'Guardar cambios' : 'Calcular y guardar'}
          </button>
        </form>
      </Modal>
    </div>
  );
}
