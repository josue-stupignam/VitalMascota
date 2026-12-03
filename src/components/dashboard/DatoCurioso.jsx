import React, { useEffect, useState } from 'react';
import { Lightbulb, RefreshCw, Sparkles } from 'lucide-react';
import { usePet } from '../../context/PetContext';
import { getDatoCurioso } from '../../lib/datosCuriosos';

export default function DatoCurioso() {
  const { activePet } = usePet();
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    setOffset(0);
  }, [activePet?.id]);

  if (!activePet) return null;

  const { titulo, texto, consejo } = getDatoCurioso(activePet.especie, activePet.talla, offset);

  return (
    <section className="dato-curioso" aria-live="polite">
      <span className="dato-curioso-icon">
        <Lightbulb size={20} />
      </span>
      <div className="dato-curioso-body">
        <div className="dato-curioso-header">
          <p className="dato-curioso-titulo">{titulo}</p>
          <button
            type="button"
            className="dato-curioso-next"
            onClick={() => setOffset((prev) => prev + 1)}
            title="Ver otro consejo"
            aria-label="Ver otro consejo"
          >
            <RefreshCw size={13} aria-hidden="true" /> Otro
          </button>
        </div>
        <p className="dato-curioso-texto">{texto}</p>
        <p className="dato-curioso-consejo">
          <Sparkles size={13} /> {consejo}
        </p>
      </div>
    </section>
  );
}
