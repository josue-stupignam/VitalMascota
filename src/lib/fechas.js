export function getTodayLocalDate(date = new Date()) {
  const anio = date.getFullYear();
  const mes = String(date.getMonth() + 1).padStart(2, '0');
  const dia = String(date.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

export function getHoraLocal(date = new Date()) {
  const horas = String(date.getHours()).padStart(2, '0');
  const minutos = String(date.getMinutes()).padStart(2, '0');
  return `${horas}:${minutos}`;
}

export function sumarDiasLocal(dias, baseDate = new Date()) {
  const copia = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
  copia.setDate(copia.getDate() + Math.max(0, Number(dias) || 0));
  return getTodayLocalDate(copia);
}

export function esFechaFutura(fecha) {
  if (!fecha) return false;
  return fecha > getTodayLocalDate();
}

export function formatearFecha(fecha) {
  if (!fecha) return 'Sin fecha';
  const [anio, mes, dia] = String(fecha).split('-');
  if (!anio || !mes || !dia) return fecha;
  return `${dia}/${mes}/${anio}`;
}
