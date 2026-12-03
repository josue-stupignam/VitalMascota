import React, { useEffect, useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import { QRCodeCanvas as QRCode } from 'qrcode.react';
import { Download, Gift, MapPin, Megaphone, PawPrint, Phone, Share2 } from 'lucide-react';
import Modal from '../ui/Modal';
import { useUser } from '../../context/UserContext';

export default function MissingPetPoster({ pet, isOpen, onClose }) {
  const posterRef = useRef(null);
  const { profile } = useUser();
  const [telefono, setTelefono] = useState('');
  const [recompensa, setRecompensa] = useState('');
  const [lugarExtravio, setLugarExtravio] = useState('');
  const [referencias, setReferencias] = useState('');
  const [detalles, setDetalles] = useState('');
  const [incluirQr, setIncluirQr] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorExport, setErrorExport] = useState('');
  const [fotoRender, setFotoRender] = useState('');

  useEffect(() => {
    if (profile?.telefono) {
      setTelefono((actual) => actual || profile.telefono);
    }
  }, [profile]);

  const avatarUrl = pet?.avatar_url || pet?.foto || '';

  // html2canvas necesita la foto como Base64 para exportarla sin depender de CORS.
  useEffect(() => {
    if (!isOpen || !avatarUrl) {
      setFotoRender('');
      return undefined;
    }
    if (avatarUrl.startsWith('data:')) {
      setFotoRender(avatarUrl);
      return undefined;
    }

    let cancelado = false;
    setFotoRender(avatarUrl);
    fetch(avatarUrl)
      .then((respuesta) => respuesta.blob())
      .then(
        (blob) =>
          new Promise((resolve) => {
            const lector = new FileReader();
            lector.onloadend = () => resolve(lector.result);
            lector.readAsDataURL(blob);
          })
      )
      .then((dataUrl) => {
        if (!cancelado && typeof dataUrl === 'string') setFotoRender(dataUrl);
      })
      .catch(() => {});

    return () => {
      cancelado = true;
    };
  }, [isOpen, avatarUrl]);

  if (!pet) return null;

  const telefonoLimpio = telefono.replace(/[^\d+]/g, '');
  const qrContactoUrl = telefonoLimpio ? `tel:${telefonoLimpio}` : '';
  const soportaCompartir = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const generarCanvas = async () => {
    if (document.fonts?.ready) {
      await document.fonts.ready;
    }
    return html2canvas(posterRef.current, {
      scale: 2,
      useCORS: true,
      allowTaint: true,
      backgroundColor: '#ffffff',
      imageTimeout: 15000,
      logging: false,
    });
  };

  const handleDownload = async () => {
    if (!posterRef.current) return;
    setIsGenerating(true);
    setErrorExport('');
    try {
      const canvas = await generarCanvas();
      const image = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = image;
      link.download = `SE_BUSCA_${pet.nombre.toUpperCase()}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error('Error al generar cartel:', err);
      setErrorExport('No se pudo generar la imagen. Revisa tu conexión e inténtalo de nuevo.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleShare = async () => {
    if (!posterRef.current || !soportaCompartir) return;
    setIsGenerating(true);
    setErrorExport('');
    try {
      const canvas = await generarCanvas();
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      const archivo = blob
        ? new File([blob], `SE_BUSCA_${pet.nombre.toUpperCase()}.png`, { type: 'image/png' })
        : null;
      const texto = `Se busca a ${pet.nombre}. ${
        lugarExtravio ? `Visto en ${lugarExtravio}. ` : ''
      }Contacto: ${telefono}`;

      if (archivo && typeof navigator.canShare === 'function' && navigator.canShare({ files: [archivo] })) {
        await navigator.share({
          title: `SE BUSCA: ${pet.nombre}`,
          text: texto,
          files: [archivo],
        });
      } else {
        await navigator.share({ title: `SE BUSCA: ${pet.nombre}`, text: texto });
      }
    } catch (err) {
      if (err?.name !== 'AbortError') {
        console.error('Error al compartir cartel:', err);
        setErrorExport('No se pudo compartir la imagen. Puedes descargarla en PNG.');
      }
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <Megaphone size={18} aria-hidden="true" /> Cartel digital de extravío
        </span>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
          <div className="input-group">
            <label className="input-label" htmlFor="cartel-telefono">
              Teléfono de contacto *
            </label>
            <input
              id="cartel-telefono"
              type="tel"
              className="input-field"
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
            />
          </div>
          <div className="input-group">
            <label className="input-label" htmlFor="cartel-recompensa">
              Recompensa (opcional)
            </label>
            <input
              id="cartel-recompensa"
              type="text"
              className="input-field"
              value={recompensa}
              onChange={(e) => setRecompensa(e.target.value)}
            />
          </div>
        </div>

        <div className="input-group">
          <label className="input-label" htmlFor="cartel-lugar">
            Última vez visto (lugar / colonia)
          </label>
          <input
            id="cartel-lugar"
            type="text"
            className="input-field"
            value={lugarExtravio}
            onChange={(e) => setLugarExtravio(e.target.value)}
          />
        </div>

        <div className="input-group">
          <label className="input-label" htmlFor="cartel-referencias">
            Última vez visto (Entre qué calles o referencias)
          </label>
          <textarea
            id="cartel-referencias"
            className="input-field cartel-textarea"
            rows="2"
            value={referencias}
            onChange={(e) => setReferencias(e.target.value)}
          />
        </div>

        <div className="input-group">
          <label className="input-label" htmlFor="cartel-senas">
            Señas particulares
          </label>
          <input
            id="cartel-senas"
            type="text"
            className="input-field"
            value={detalles}
            onChange={(e) => setDetalles(e.target.value)}
          />
        </div>

        <label className="poster-qr-toggle">
          <input
            type="checkbox"
            checked={incluirQr}
            onChange={(e) => setIncluirQr(e.target.checked)}
          />
          <span>Incluir código QR de llamada rápida en el cartel</span>
        </label>

        <div
          ref={posterRef}
          style={{
            background: '#ffffff',
            border: '6px solid #ff3b30',
            borderRadius: '16px',
            padding: '16px',
            textAlign: 'center',
            color: '#1a1a2e',
            fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
          }}
        >
          <div
            style={{
              background: '#ff3b30',
              color: '#ffffff',
              padding: '6px 12px',
              borderRadius: '8px',
              fontSize: '1.4rem',
              fontWeight: '900',
              letterSpacing: '2px',
              marginBottom: '10px',
            }}
          >
            SE BUSCA
          </div>

          <div
            style={{
              width: '160px',
              height: '160px',
              margin: '0 auto 10px',
              borderRadius: '12px',
              overflow: 'hidden',
              background: '#f0f0f0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: '2px solid #ddd',
            }}
          >
            {fotoRender ? (
              <img
                src={fotoRender}
                alt={pet.nombre}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            ) : (
              <PawPrint size={64} color="#9aa0a6" aria-hidden="true" />
            )}
          </div>

          <h2 style={{ fontSize: '1.8rem', fontWeight: '900', margin: '4px 0', color: '#1a1a2e' }}>
            {pet.nombre.toUpperCase()}
          </h2>
          <p style={{ fontSize: '0.95rem', color: '#555', marginBottom: '8px' }}>
            {pet.raza || pet.especie} · {pet.sexo || ''} · {pet.edad || ''}
          </p>

          {detalles && (
            <p
              style={{
                fontSize: '0.85rem',
                color: '#333',
                background: '#fff5e0',
                padding: '6px',
                borderRadius: '6px',
                margin: '6px 0',
              }}
            >
              <strong>Señas:</strong> {detalles}
            </p>
          )}

          {(lugarExtravio || referencias) && (
            <p
              style={{
                fontSize: '0.85rem',
                color: '#333',
                margin: '6px 0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 4,
                flexWrap: 'wrap',
              }}
            >
              <MapPin size={14} aria-hidden="true" />
              <strong>Visto en:</strong> {lugarExtravio || 'Zona sin especificar'}
              {referencias ? ` — ${referencias}` : ''}
            </p>
          )}

          {recompensa && (
            <div
              style={{
                background: '#e8f9ee',
                color: '#1f8a44',
                border: '1px solid #34c759',
                padding: '6px',
                borderRadius: '8px',
                fontWeight: 'bold',
                fontSize: '1rem',
                margin: '8px 0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
              }}
            >
              <Gift size={16} aria-hidden="true" /> RECOMPENSA: {recompensa}
            </div>
          )}

          <div
            style={{
              marginTop: '12px',
              padding: '10px',
              background: '#ffe5e3',
              borderRadius: '10px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '12px',
            }}
          >
            <div style={{ flex: 1 }}>
              <p
                style={{
                  fontSize: '0.75rem',
                  fontWeight: '700',
                  color: '#ff3b30',
                  textTransform: 'uppercase',
                }}
              >
                Si lo has visto o tienes informes llama urgente a:
              </p>
              <p
                style={{
                  fontSize: '1.25rem',
                  fontWeight: '900',
                  color: '#1a1a2e',
                  marginTop: '4px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                }}
              >
                <Phone size={18} aria-hidden="true" />
                {telefono || 'Introduce un número'}
              </p>
            </div>
            {incluirQr && qrContactoUrl && (
              <div style={{ background: '#ffffff', padding: '4px', borderRadius: '6px' }}>
                <QRCode value={qrContactoUrl} size={64} level="M" />
              </div>
            )}
          </div>
        </div>

        {errorExport && (
          <p className="form-error" role="alert">
            {errorExport}
          </p>
        )}

        <div className="poster-actions">
          <button
            type="button"
            onClick={handleDownload}
            disabled={isGenerating || !telefono}
            className="btn"
            style={{
              background: 'var(--color-danger)',
              color: '#fff',
              padding: '14px',
              borderRadius: '12px',
              fontSize: '0.95rem',
              flex: 1,
              gap: 8,
            }}
          >
            <Download size={18} aria-hidden="true" />
            {isGenerating ? 'Generando…' : 'Descargar PNG'}
          </button>
          {soportaCompartir && (
            <button
              type="button"
              onClick={handleShare}
              disabled={isGenerating || !telefono}
              className="btn btn-ghost"
            >
              <Share2 size={17} aria-hidden="true" /> Compartir
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
