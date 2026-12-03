import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LocateFixed, MapPinOff, Phone, RefreshCw, Search, Siren } from 'lucide-react';
import PageHeader from '../components/layout/PageHeader';
import MapWidget from '../components/map/MapWidget';
import ClinicCard from '../components/map/ClinicCard';
import { SkeletonCard } from '../components/ui/Skeleton';
import { clinicasCercanas } from '../data/mockData';
import '../styles/map.css';

const CENTRO_POR_DEFECTO = { lat: 19.4326, lng: -99.1332 };
const RADIOS_KM = [2, 5, 10];
const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];
const TIEMPO_POR_INTENTO = 9000;
const MAX_ENRIQUECER_AUTO = 8;
const cacheDirecciones = new Map();

function distanciaKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function evaluarEstadoHorario(openingHours) {
  if (!openingHours) return null;
  const limpio = String(openingHours).trim();
  if (/24\s*\/\s*7/i.test(limpio) || /24\s*hrs?/i.test(limpio)) return true;
  if (/^(off|closed|cerrado)$/i.test(limpio)) return false;
  return null;
}

function formatearDireccionOsm(tags = {}) {
  const completa = tags['addr:full'] || tags.address || tags['contact:address'];
  if (completa) return String(completa).trim();

  const calle = tags['addr:street'] || tags['contact:street'] || tags['addr:place'] || '';
  const numero = tags['addr:housenumber'] || tags['contact:housenumber'] || '';
  const lineaCalle = [calle, numero].filter(Boolean).join(' ').trim();
  const colonia =
    tags['addr:suburb'] ||
    tags['addr:neighbourhood'] ||
    tags['addr:quarter'] ||
    tags['addr:district'] ||
    '';
  const ciudad =
    tags['addr:city'] || tags['addr:town'] || tags['addr:municipality'] || tags['addr:village'] || '';
  const cp = tags['addr:postcode'] || '';

  const partes = [lineaCalle, colonia, ciudad].filter(Boolean);
  if (partes.length === 0 && cp) return `C.P. ${cp}`;
  return partes.join(', ');
}

function formatearDireccionNominatim(address = {}, displayName = '') {
  const calle =
    address.road || address.pedestrian || address.footway || address.residential || address.path || '';
  const numero = address.house_number || '';
  const lineaCalle = [calle, numero].filter(Boolean).join(' ').trim();
  const colonia =
    address.suburb ||
    address.neighbourhood ||
    address.quarter ||
    address.city_district ||
    address.borough ||
    '';
  const ciudad = address.city || address.town || address.municipality || address.village || '';

  const partes = [lineaCalle, colonia, ciudad].filter(Boolean);
  if (partes.length > 0) return partes.join(', ');
  if (displayName) {
    return displayName
      .split(',')
      .slice(0, 3)
      .map((s) => s.trim())
      .filter(Boolean)
      .join(', ');
  }
  return '';
}

function esperar(ms, signal) {
  return new Promise((resolve) => {
    if (signal?.aborted) {
      resolve();
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        resolve();
      },
      { once: true }
    );
  });
}

async function pedirJson(url, opciones, signal) {
  const intento = new AbortController();
  const abortarExterno = () => intento.abort();
  signal.addEventListener('abort', abortarExterno, { once: true });
  const temporizador = setTimeout(() => intento.abort(), TIEMPO_POR_INTENTO);

  try {
    const respuesta = await fetch(url, { ...opciones, signal: intento.signal });
    if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
    return await respuesta.json();
  } finally {
    clearTimeout(temporizador);
    signal.removeEventListener('abort', abortarExterno);
  }
}

async function resolverDireccionInversa(lat, lng, signal) {
  const clave = `${lat.toFixed(4)},${lng.toFixed(4)}`;
  if (cacheDirecciones.has(clave)) return cacheDirecciones.get(clave);

  const url =
    'https://nominatim.openstreetmap.org/reverse' +
    `?format=jsonv2&addressdetails=1&zoom=18&lat=${lat}&lon=${lng}`;
  const data = await pedirJson(url, { headers: { Accept: 'application/json' } }, signal);
  const texto = formatearDireccionNominatim(data?.address, data?.display_name);
  if (texto) cacheDirecciones.set(clave, texto);
  return texto;
}

async function consultarOverpass(lat, lng, radioMetros, signal) {
  const query = `[out:json][timeout:25];(node["amenity"="veterinary"](around:${radioMetros},${lat},${lng});way["amenity"="veterinary"](around:${radioMetros},${lat},${lng});relation["amenity"="veterinary"](around:${radioMetros},${lat},${lng}););out center tags;`;
  let ultimoError = null;

  for (const endpoint of OVERPASS_ENDPOINTS) {
    if (signal.aborted) break;
    try {
      const data = await pedirJson(
        endpoint,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: `data=${encodeURIComponent(query)}`,
        },
        signal
      );
      return data.elements || [];
    } catch (error) {
      if (signal.aborted) break;
      ultimoError = error;
    }
  }

  throw ultimoError || new Error('Overpass no respondió');
}

async function consultarNominatim(lat, lng, radioKm, signal) {
  const delta = Math.max(0.03, radioKm / 111);
  const viewbox = `${lng - delta},${lat + delta},${lng + delta},${lat - delta}`;
  const url =
    'https://nominatim.openstreetmap.org/search' +
    `?format=jsonv2&addressdetails=1&limit=30&q=veterinaria&bounded=1&viewbox=${viewbox}`;
  const resultados = await pedirJson(url, { headers: { Accept: 'application/json' } }, signal);
  return Array.isArray(resultados) ? resultados : [];
}

async function geocodificarZona(texto, signal) {
  const url =
    'https://nominatim.openstreetmap.org/search' +
    `?format=jsonv2&limit=1&q=${encodeURIComponent(texto)}`;
  const resultados = await pedirJson(url, { headers: { Accept: 'application/json' } }, signal);
  if (!Array.isArray(resultados) || resultados.length === 0) return null;
  const primero = resultados[0];
  const lat = Number(primero.lat);
  const lng = Number(primero.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { lat, lng, etiqueta: primero.display_name || texto };
}

function mapearOverpass(elementos, lat, lng, radioKm) {
  const vistas = new Set();
  return elementos
    .map((el) => {
      const elLat = el.lat ?? el.center?.lat;
      const elLng = el.lon ?? el.center?.lon;
      if (!elLat || !elLng) return null;
      const clave = `${elLat.toFixed(5)},${elLng.toFixed(5)}`;
      if (vistas.has(clave)) return null;
      vistas.add(clave);

      const tags = el.tags || {};
      const nombre = tags.name || tags['name:es'] || tags.brand || tags.operator || '';
      const telefono = tags.phone || tags['contact:phone'] || '';
      const direccionTag = formatearDireccionOsm(tags);

      // Descartar puntos huérfanos sin nombre, sin dirección ni teléfono
      if (!nombre && !direccionTag && !telefono) return null;

      const dist = distanciaKm(lat, lng, elLat, elLng);
      const cacheKey = `${elLat.toFixed(4)},${elLng.toFixed(4)}`;
      const direccionFinal = direccionTag || cacheDirecciones.get(cacheKey) || '';
      const horario = tags.opening_hours || '';

      return {
        id: `${el.type}-${el.id}`,
        nombre: nombre || 'Clínica veterinaria',
        lat: elLat,
        lng: elLng,
        direccion: direccionFinal || `A ${dist.toFixed(1)} km · Toca Ruta para indicaciones`,
        sinDireccion: !direccionFinal,
        telefono: telefono || 'Teléfono no disponible',
        abierto: evaluarEstadoHorario(horario),
        horario,
        distanciaKm: dist,
      };
    })
    .filter(Boolean)
    .filter((c) => c.distanciaKm <= radioKm + 0.5)
    .sort((a, b) => a.distanciaKm - b.distanciaKm)
    .map((c) => ({ ...c, distancia: `${c.distanciaKm.toFixed(1)} km` }));
}

function mapearNominatim(resultados, lat, lng, radioKm) {
  const vistas = new Set();
  return resultados
    .map((r) => {
      const elLat = Number(r.lat);
      const elLng = Number(r.lon);
      if (!Number.isFinite(elLat) || !Number.isFinite(elLng)) return null;
      const clave = `${elLat.toFixed(5)},${elLng.toFixed(5)}`;
      if (vistas.has(clave)) return null;
      vistas.add(clave);
      const distancia = distanciaKm(lat, lng, elLat, elLng);
      if (distancia > radioKm + 0.5) return null;
      const direccion = formatearDireccionNominatim(r.address, r.display_name);
      return {
        id: `nominatim-${r.osm_type || 'n'}-${r.osm_id || r.place_id}`,
        nombre: r.name || (r.display_name || 'Veterinaria').split(',')[0],
        lat: elLat,
        lng: elLng,
        direccion: direccion || `A ${distancia.toFixed(1)} km · Toca Ruta para indicaciones`,
        sinDireccion: !direccion,
        telefono: 'Teléfono no disponible',
        abierto: null,
        horario: '',
        distanciaKm: distancia,
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.distanciaKm - b.distanciaKm)
    .map((c) => ({ ...c, distancia: `${c.distanciaKm.toFixed(1)} km` }));
}

export default function EmergencyMap() {
  const [clinicas, setClinicas] = useState([]);
  const [location, setLocation] = useState(CENTRO_POR_DEFECTO);
  const [gpsCoords, setGpsCoords] = useState(null);
  const [gpsListo, setGpsListo] = useState(false);
  const [radioKm, setRadioKm] = useState(5);
  const [soloConTelefono, setSoloConTelefono] = useState(false);
  const [selectedClinicId, setSelectedClinicId] = useState(null);
  const [busquedaZona, setBusquedaZona] = useState('');
  const [buscandoZona, setBuscandoZona] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [usandoRespaldo, setUsandoRespaldo] = useState(false);
  const [avisoUbicacion, setAvisoUbicacion] = useState('');
  const peticionRef = useRef(null);
  const enriquecimientoRef = useRef(null);

  const enriquecerDirecciones = useCallback(async (lista) => {
    if (enriquecimientoRef.current) enriquecimientoRef.current.abort();
    const pendientes = lista.filter((c) => c.sinDireccion).slice(0, MAX_ENRIQUECER_AUTO);
    if (pendientes.length === 0) return;

    const controller = new AbortController();
    enriquecimientoRef.current = controller;

    for (const clinica of pendientes) {
      if (controller.signal.aborted) break;
      try {
        const direccion = await resolverDireccionInversa(
          clinica.lat,
          clinica.lng,
          controller.signal
        );
        if (direccion && !controller.signal.aborted) {
          setClinicas((actuales) =>
            actuales.map((item) =>
              item.id === clinica.id ? { ...item, direccion, sinDireccion: false } : item
            )
          );
        }
      } catch (err) {
        if (controller.signal.aborted) break;
      }
      await esperar(650, controller.signal);
    }
  }, []);

  const solicitarGps = useCallback(() => {
    if (!navigator.geolocation) {
      setAvisoUbicacion('Geolocalización no soportada: las distancias son aproximadas.');
      setGpsListo(true);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setGpsCoords(coords);
        setLocation(coords);
        setAvisoUbicacion('');
        setGpsListo(true);
      },
      (error) => {
        setAvisoUbicacion(
          error?.code === 1
            ? 'Permiso de ubicación denegado: mostrando CDMX. Toca el mapa para ajustar el punto.'
            : 'No se pudo obtener tu ubicación a tiempo: mostrando CDMX. Toca el mapa para ajustar el punto.'
        );
        setGpsListo(true);
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
    );
  }, []);

  useEffect(() => {
    solicitarGps();
  }, [solicitarGps]);

  const fetchVets = useCallback(
    async (lat, lng, radio) => {
      setIsSearching(true);
      setErrorMsg(null);

      if (peticionRef.current) peticionRef.current.abort();
      if (enriquecimientoRef.current) enriquecimientoRef.current.abort();
      const controller = new AbortController();
      peticionRef.current = controller;

      try {
        let encontradas = [];
        let fuente = 'overpass';

        try {
          const elementos = await consultarOverpass(lat, lng, radio * 1000, controller.signal);
          encontradas = mapearOverpass(elementos, lat, lng, radio);
        } catch (error) {
          if (controller.signal.aborted) throw error;
          console.warn('Overpass no disponible, probando Nominatim:', error.message);
        }

        if (encontradas.length === 0 && !controller.signal.aborted) {
          try {
            const resultados = await consultarNominatim(lat, lng, radio, controller.signal);
            encontradas = mapearNominatim(resultados, lat, lng, radio);
            fuente = 'nominatim';
          } catch (error) {
            if (controller.signal.aborted) throw error;
            console.warn('Nominatim no disponible:', error.message);
          }
        }

        if (encontradas.length > 0) {
          setClinicas(encontradas);
          setUsandoRespaldo(false);
          setSelectedClinicId(null);
          setErrorMsg(
            fuente === 'nominatim'
              ? 'Resultados de OpenStreetMap sin horarios ni teléfonos. Confirma antes de acudir.'
              : null
          );
          enriquecerDirecciones(encontradas);
        } else {
          setClinicas(clinicasCercanas);
          setUsandoRespaldo(true);
          setSelectedClinicId(null);
          setErrorMsg(
            `No se encontraron veterinarias en ${radio} km. Mostrando clínicas de referencia.`
          );
        }
      } catch (error) {
        if (error.name === 'AbortError' && peticionRef.current !== controller) return;
        console.error('Error buscando veterinarias:', error);
        setClinicas(clinicasCercanas);
        setUsandoRespaldo(true);
        setErrorMsg(
          error.name === 'AbortError'
            ? 'La búsqueda tardó demasiado. Mostrando clínicas de referencia.'
            : 'El servicio de mapas no respondió. Mostrando clínicas de referencia.'
        );
      } finally {
        if (peticionRef.current === controller) peticionRef.current = null;
        setIsSearching(false);
      }
    },
    [enriquecerDirecciones]
  );

  useEffect(() => {
    if (gpsListo) fetchVets(location.lat, location.lng, radioKm);
  }, [gpsListo, location.lat, location.lng, radioKm, fetchVets]);

  useEffect(
    () => () => {
      if (peticionRef.current) peticionRef.current.abort();
      if (enriquecimientoRef.current) enriquecimientoRef.current.abort();
    },
    []
  );

  const handleBuscarZona = async (e) => {
    e.preventDefault();
    const consulta = busquedaZona.trim();
    if (!consulta || buscandoZona) return;
    setBuscandoZona(true);
    const controller = new AbortController();
    try {
      const encontrado = await geocodificarZona(consulta, controller.signal);
      if (encontrado) {
        setLocation({ lat: encontrado.lat, lng: encontrado.lng });
        setAvisoUbicacion(`Mostrando resultados cerca de: ${encontrado.etiqueta.split(',')[0]}.`);
      } else {
        setErrorMsg('No se encontró esa dirección o colonia. Prueba con otra referencia.');
      }
    } catch (err) {
      setErrorMsg('No se pudo buscar la zona en este momento.');
    } finally {
      setBuscandoZona(false);
    }
  };

  const volverAMiGps = () => {
    if (gpsCoords) {
      setLocation(gpsCoords);
      setAvisoUbicacion('');
    } else {
      solicitarGps();
    }
  };

  const handleSelectClinic = async (id, { fromMap = false } = {}) => {
    setSelectedClinicId(id);
    if (fromMap) {
      const card = document.getElementById(`clinic-card-${id}`);
      if (card) card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    const elegida = clinicas.find((c) => c.id === id);
    if (elegida?.sinDireccion) {
      const controller = new AbortController();
      try {
        const direccion = await resolverDireccionInversa(
          elegida.lat,
          elegida.lng,
          controller.signal
        );
        if (direccion) {
          setClinicas((actuales) =>
            actuales.map((item) =>
              item.id === id ? { ...item, direccion, sinDireccion: false } : item
            )
          );
        }
      } catch (err) {
        // Silencioso si falla bajo demanda
      }
    }
  };

  const clinicasVisibles = useMemo(() => {
    if (!soloConTelefono) return clinicas;
    return clinicas.filter((c) => c.telefono && c.telefono !== 'Teléfono no disponible');
  }, [clinicas, soloConTelefono]);

  const userPosition = useMemo(() => [location.lat, location.lng], [location]);

  return (
    <main className="page">
      <PageHeader
        title="Emergencia"
        subtitle={`Veterinarias en un radio de ${radioKm} km`}
        icon={<Siren size={22} />}
        rightAction={
          <button
            type="button"
            className="btn btn-ghost"
            onClick={volverAMiGps}
            title="Centrar en mi ubicación GPS"
          >
            <LocateFixed size={15} /> Mi GPS
          </button>
        }
      />

      <form className="map-search-bar" onSubmit={handleBuscarZona}>
        <div className="map-search-input-wrap">
          <Search size={16} className="map-search-icon" aria-hidden="true" />
          <input
            type="search"
            className="input-field map-search-input"
            value={busquedaZona}
            onChange={(e) => setBusquedaZona(e.target.value)}
            placeholder="Buscar colonia, calle o ciudad"
            aria-label="Buscar zona o colonia"
          />
        </div>
        <button
          type="submit"
          className="btn btn-ghost"
          disabled={buscandoZona || !busquedaZona.trim()}
        >
          {buscandoZona ? 'Buscando…' : 'Ir'}
        </button>
      </form>

      <div className="map-controls-row">
        <div className="map-radius-group" role="group" aria-label="Radio de búsqueda">
          {RADIOS_KM.map((km) => (
            <button
              key={km}
              type="button"
              className={`record-chip ${radioKm === km ? 'active' : ''}`}
              aria-pressed={radioKm === km}
              onClick={() => setRadioKm(km)}
            >
              {km} km
            </button>
          ))}
        </div>

        <button
          type="button"
          className={`record-chip ${soloConTelefono ? 'active' : ''}`}
          aria-pressed={soloConTelefono}
          onClick={() => setSoloConTelefono((prev) => !prev)}
        >
          <Phone size={12} aria-hidden="true" /> Con teléfono
        </button>
      </div>

      {avisoUbicacion && (
        <div className="location-warning">
          <MapPinOff size={16} /> {avisoUbicacion}
        </div>
      )}

      {errorMsg && (
        <div className="location-warning">
          <MapPinOff size={16} /> {errorMsg}
        </div>
      )}

      <MapWidget
        userPosition={userPosition}
        clinicas={clinicasVisibles}
        selectedClinicId={selectedClinicId}
        onSelectClinic={handleSelectClinic}
        onPickLocation={(punto) => {
          setLocation(punto);
          setAvisoUbicacion('Ubicación ajustada manualmente en el mapa.');
        }}
      />
      <p className="map-hint">
        Toca el mapa para mover la búsqueda, o toca una tarjeta para ubicarla en el mapa.
      </p>

      <div className="clinic-list">
        <div className="clinic-list-header">
          <h3 className="section-title">
            {usandoRespaldo
              ? 'Clínicas de referencia'
              : `Clínicas cercanas (${clinicasVisibles.length})`}
          </h3>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => fetchVets(location.lat, location.lng, radioKm)}
            disabled={isSearching}
          >
            <RefreshCw size={14} /> {isSearching ? 'Buscando…' : 'Actualizar'}
          </button>
        </div>

        {isSearching && clinicasVisibles.length === 0 && (
          <>
            <SkeletonCard />
            <SkeletonCard />
          </>
        )}

        {!isSearching && clinicasVisibles.length === 0 && (
          <p className="empty-state">
            {soloConTelefono
              ? 'Ninguna clínica encontrada tiene teléfono publicado. Quita el filtro para ver todas.'
              : 'No se encontraron clínicas veterinarias en este rango.'}
          </p>
        )}

        {clinicasVisibles.map((c) => (
          <ClinicCard
            key={c.id}
            clinica={c}
            selected={c.id === selectedClinicId}
            onSelect={(id) => handleSelectClinic(id, { fromMap: false })}
          />
        ))}
      </div>
    </main>
  );
}
