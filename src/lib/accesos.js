export const HORAS_EMERGENCIA = [24, 48];
export const HORAS_CUIDADOR = 48;

export function generarToken() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function crearAcceso(tipo, horas) {
  const ahora = Date.now();
  return {
    token: generarToken(),
    tipo,
    creado: ahora,
    expira: ahora + horas * 60 * 60 * 1000,
  };
}

export function accesosVigentes(accesos) {
  if (!Array.isArray(accesos)) return [];
  return accesos.filter((a) => Number(a.expira) > Date.now());
}

export function horasRestantes(expira) {
  const ms = Number(expira) - Date.now();
  if (!Number.isFinite(ms) || ms <= 0) return 0;
  return Math.ceil(ms / (60 * 60 * 1000));
}

export function expiraAMilisegundos(expiresAt) {
  if (!expiresAt) return 0;
  if (typeof expiresAt.toMillis === 'function') return expiresAt.toMillis();
  if (typeof expiresAt.seconds === 'number') return expiresAt.seconds * 1000;
  if (typeof expiresAt === 'number') return expiresAt;
  const ms = new Date(expiresAt).getTime();
  return Number.isFinite(ms) ? ms : 0;
}

export function urlEmergencia(token) {
  return `${window.location.origin}/emergencia/${token}`;
}

export function urlCuidador(token) {
  return `${window.location.origin}/sitter/${token}`;
}
