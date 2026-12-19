import { useEffect, useMemo, useState } from 'react';
import { escucharDia, leerDia, agregarItems, reemplazarItems, guardarUsuario } from '../lib/datos';
import { instantanea } from '../lib/alimentos';
import { COMIDAS, hoyClave, sumarDias, textoDia, comidaSegunHora } from '../lib/fecha';
import Resumen from './Resumen.jsx';
import Mascota from './Mascota.jsx';
import AgregarAlimento from './AgregarAlimento.jsx';

const MAX_RECIENTES = 25;

export default function Hoy({ usuario, datos, catalogo }) {
  const [fecha, setFecha] = useState(hoyClave());
  const [dia, setDia] = useState(null);
  const [anterior, setAnterior] = useState({ items: [] });
  const [hoja, setHoja] = useState(null); // { comida } para agregar, { editar: item } para editar
  const [aviso, setAviso] = useState('');

  useEffect(() => {
    setDia(null);
    return escucharDia(usuario.uid, fecha, setDia);
  }, [usuario.uid, fecha]);

  useEffect(() => {
    let vivo = true;
    leerDia(usuario.uid, sumarDias(fecha, -1)).then((d) => vivo && setAnterior(d));
    return () => { vivo = false; };
  }, [usuario.uid, fecha]);

  const items = dia?.items || [];
  const meta = dia?.metaKcal || datos.metaKcal;

  const total = useMemo(
    () => items.reduce((t, i) => ({ kcal: t.kcal + i.kcal, p: t.p + i.p, c: t.c + i.c, g: t.g + i.g }), { kcal: 0, p: 0, c: 0, g: 0 }),
    [items]
  );

  const mostrarAviso = (t) => {
    setAviso(t);
    setTimeout(() => setAviso(''), 2200);
  };

  const recordarReciente = (alimento, item) => {
    const nuevo = { ...instantanea(alimento), u: item.unidad, q: item.cantidad };
    const resto = (datos.recientes || []).filter((r) => r.id !== alimento.id);
    guardarUsuario(usuario.uid, { recientes: [nuevo, ...resto].slice(0, MAX_RECIENTES) });
  };

  const guardar = async (item, alimento) => {
    if (hoja?.editar) {
      await reemplazarItems(usuario.uid, fecha, items.map((i) => (i.id === item.id ? item : i)));
    } else {
      await agregarItems(usuario.uid, fecha, [item], meta);
      mostrarAviso(`✓ ${item.nombre} agregado`);
    }
    recordarReciente(alimento, item);
    setHoja(null);
  };

  const eliminar = async (id) => {
    await reemplazarItems(usuario.uid, fecha, items.filter((i) => i.id !== id));
    setHoja(null);
  };

  const repetirAyer = async (comida) => {
    const copias = (anterior.items || [])
      .filter((i) => i.comida === comida)
      .map((i) => ({ ...i, id: crypto.randomUUID(), t: Date.now() }));
    if (!copias.length) return;
    await agregarItems(usuario.uid, fecha, copias, meta);
    mostrarAviso(`✓ Repetiste ${copias.length} ${copias.length === 1 ? 'alimento' : 'alimentos'} de ayer`);
  };

  const favoritos = datos.favoritos || [];
  const alternarFavorito = (alimento) => {
    const es = favoritos.some((f) => f.id === alimento.id);
    const nuevos = es ? favoritos.filter((f) => f.id !== alimento.id) : [instantanea(alimento), ...favoritos];
    guardarUsuario(usuario.uid, { favoritos: nuevos });
  };

  const nombre = (usuario.displayName || '').split(' ')[0];

  return (
    <>
      <header className="cabecera">
        <div className="saludo">Hola{nombre ? `, ${nombre}` : ''} 👋</div>
        <div className="selector-dia">
          <button className="btn-icono" onClick={() => setFecha(sumarDias(fecha, -1))} aria-label="Día anterior">‹</button>
          <button className="dia-actual" onClick={() => setFecha(hoyClave())}>{textoDia(fecha)}</button>
          <button className="btn-icono" onClick={() => setFecha(sumarDias(fecha, 1))} aria-label="Día siguiente">›</button>
        </div>
      </header>

      {dia && (
        <Mascota
          fecha={fecha}
          modo={datos.objetivo?.modo}
          total={total}
          meta={meta}
          metaProteina={datos.macros?.p}
          items={items.length}
        />
      )}

      <Resumen total={total} meta={meta} macros={datos.macros} />

      {!dia ? (
        <p className="centro suave">Cargando…</p>
      ) : (
        COMIDAS.map((c) => {
          const deEsta = items.filter((i) => i.comida === c.id);
          const kcal = deEsta.reduce((s, i) => s + i.kcal, 0);
          const deAyer = (anterior.items || []).filter((i) => i.comida === c.id);
          return (
            <section key={c.id} className="tarjeta comida">
              <div className="comida-cabecera">
                <h2>{c.emoji} {c.label}</h2>
                <span className="comida-kcal">{kcal ? `${kcal} kcal` : ''}</span>
              </div>
              {deEsta.map((i) => (
                <button key={i.id} className="item" onClick={() => setHoja({ editar: i })}>
                  <span className="item-nombre">{i.nombre}</span>
                  <span className="item-detalle">{textoCantidad(i)} · {i.kcal} kcal</span>
                </button>
              ))}
              <div className="fila-botones">
                <button className="btn btn-agregar" onClick={() => setHoja({ comida: c.id })}>+ Agregar</button>
                {deAyer.length > 0 && deEsta.length === 0 && (
                  <button className="btn btn-repetir" onClick={() => repetirAyer(c.id)}>
                    ↺ Como ayer
                    <small>{deAyer.reduce((s, i) => s + i.kcal, 0)} kcal</small>
                  </button>
                )}
              </div>
            </section>
          );
        })
      )}

      <div className="espacio-fab" />
      <button className="fab" onClick={() => setHoja({ comida: comidaSegunHora() })} aria-label="Agregar comida">+</button>
      {aviso && <div className="toast">{aviso}</div>}

      {hoja && (
        <AgregarAlimento
          usuario={usuario}
          catalogo={catalogo}
          recientes={datos.recientes || []}
          favoritos={favoritos}
          alternarFavorito={alternarFavorito}
          comidaInicial={hoja.editar?.comida || hoja.comida}
          editar={hoja.editar}
          onGuardar={guardar}
          onEliminar={eliminar}
          onCerrar={() => setHoja(null)}
        />
      )}
    </>
  );
}

function textoCantidad(i) {
  const n = String(i.cantidad).replace('.', ',');
  if (i.esBase) return `${n} ${i.unidad}`;
  return i.cantidad === 1 ? i.unidad : `${n} × ${i.unidad}`;
}
