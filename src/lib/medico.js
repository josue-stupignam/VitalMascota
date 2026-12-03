import { getTalla } from './pets';

export const CATEGORIAS_REGISTRO = [
  'Vacuna',
  'Alergia',
  'Cirugía',
  'Desparasitación',
  'Consulta',
  'Tratamiento',
  'Otro',
];

export const ESTADOS_REGISTRO = ['Aplicada', 'Pendiente de aplicar'];

function normalizarAlergia(alergia) {
  if (typeof alergia === 'string') return { nombre: alergia, descripcion: '' };
  if (alergia && typeof alergia === 'object') {
    return {
      nombre: alergia.nombre || '',
      descripcion: alergia.descripcion || '',
    };
  }
  return { nombre: '', descripcion: '' };
}

export function normalizarRegistros(medico = {}) {
  if (Array.isArray(medico.registros)) return medico.registros;

  const legacy = [];
  (medico.vacunas || []).forEach((v, i) => {
    legacy.push({
      id: `vacuna-${i}`,
      nombre: v.nombre || '',
      categoria: 'Vacuna',
      estado: v.vigente === false ? 'Pendiente de aplicar' : 'Aplicada',
      fecha: v.fecha || '',
      detalles: v.descripcion || '',
    });
  });
  (medico.alergias || []).forEach((raw, i) => {
    const alergia = normalizarAlergia(raw);
    legacy.push({
      id: `alergia-${i}`,
      nombre: alergia.nombre,
      categoria: 'Alergia',
      estado: 'Aplicada',
      fecha: '',
      detalles: alergia.descripcion,
    });
  });
  (medico.cirugias || []).forEach((c, i) => {
    legacy.push({
      id: `cirugia-${i}`,
      nombre: c.nombre || '',
      categoria: 'Cirugía',
      estado: 'Aplicada',
      fecha: c.fecha || '',
      detalles: c.descripcion || '',
    });
  });
  return legacy;
}

export function registrosPendientes(medico = {}) {
  return normalizarRegistros(medico).filter(
    (r) => r.estado === 'Pendiente de aplicar'
  );
}

export function rangoSaludable(tallaKey) {
  const talla = getTalla(tallaKey);
  return { min: talla.min, max: talla.max, label: talla.label };
}

export function pesoFueraDeRango(peso, tallaKey) {
  const n = Number(peso);
  if (!Number.isFinite(n) || n <= 0) return null;
  const { min, max } = rangoSaludable(tallaKey);
  if (n < min) return 'bajo';
  if (max !== null && n > max) return 'alto';
  return 'ok';
}

const FECHA_ISO = /^\d{4}-\d{2}-\d{2}/;

// Orden cronológico estricto de izquierda (más antiguo) a derecha (más reciente).
// Los registros antiguos sin fecha ISO (solo mes) quedan primero como línea base.
export function ordenarHistorialPeso(historial = []) {
  return (historial || [])
    .map((item, originalIndex) => ({ ...item, originalIndex }))
    .sort((a, b) => {
      const fechaA = typeof a.fecha === 'string' && FECHA_ISO.test(a.fecha) ? a.fecha.slice(0, 10) : '';
      const fechaB = typeof b.fecha === 'string' && FECHA_ISO.test(b.fecha) ? b.fecha.slice(0, 10) : '';

      if (fechaA && !fechaB) return 1;
      if (!fechaA && fechaB) return -1;
      if (fechaA && fechaB && fechaA !== fechaB) {
        return fechaA.localeCompare(fechaB);
      }

      const tsA = Number(a.creadoEn) || 0;
      const tsB = Number(b.creadoEn) || 0;
      if (tsA !== tsB) return tsA - tsB;

      return a.originalIndex - b.originalIndex;
    });
}
