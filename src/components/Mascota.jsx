import { useEffect, useState } from 'react';
import Monito from './Monito.jsx';
import { estadoMascota } from '../lib/mascota';
import { hoyClave } from '../lib/fecha';

export default function Mascota({ fecha, modo, total, meta, metaProteina, items }) {
  const [giro, setGiro] = useState(0);
  const [salto, setSalto] = useState(false);
  const [ahora, setAhora] = useState(() => new Date());

  // Revisa la hora cada minuto (para dormir de noche, saludar en la mañana, etc.)
  useEffect(() => {
    const t = setInterval(() => setAhora(new Date()), 60000);
    return () => clearInterval(t);
  }, []);

  const hoy = hoyClave();
  const cuando = fecha === hoy ? 'hoy' : fecha < hoy ? 'pasado' : 'futuro';
  const { estado, mensaje } = estadoMascota({
    modo, kcal: total.kcal, meta, proteina: total.p, metaProteina, items, cuando, fecha, ahora, giro
  });

  const tocar = () => {
    setGiro((g) => g + 1);
    setSalto(true);
    setTimeout(() => setSalto(false), 600);
  };

  return (
    <section className="mascota" aria-live="polite">
      <button className="mascota-monito" onClick={tocar} aria-label="Tocar al monito">
        <Monito estado={estado} size={104} salto={salto} />
      </button>
      <div className="globo" key={mensaje}>
        <span className="globo-nombre">Monito</span>
        {mensaje}
      </div>
    </section>
  );
}
