import { useMemo, useState } from 'react';
import { CampoNum } from './CrearAlimento.jsx';

const num = (v) => {
  const n = parseFloat(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};
const r1 = (x) => Math.round(x * 10) / 10;

export default function CrearReceta({ catalogo, inicial, onGuardar, onEliminar, onVolver }) {
  const editando = !!inicial?.id;
  const [nombre, setNombre] = useState(inicial?.nombre || '');
  const [ingredientes, setIngredientes] = useState(
    (inicial?.ingredientes || []).map((i) => ({ ...i, cant: String(i.cant).replace('.', ',') }))
  );
  const [nPorciones, setNPorciones] = useState(String(inicial?.nPorciones || 1));
  const [pesoFinal, setPesoFinal] = useState(inicial?.pesoFinalManual ? String(inicial.pesoFinal) : '');
  const [texto, setTexto] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [confirmarBorrar, setConfirmarBorrar] = useState(false);

  const resultados = useMemo(
    () => catalogo.buscar(texto, 8).filter((a) => a.id !== inicial?.id),
    [texto, catalogo, inicial]
  );

  const totales = ingredientes.reduce(
    (t, i) => {
      const f = num(i.cant) / 100;
      return { peso: t.peso + num(i.cant), kcal: t.kcal + i.kcal * f, p: t.p + i.p * f, c: t.c + i.c * f, g: t.g + i.g * f };
    },
    { peso: 0, kcal: 0, p: 0, c: 0, g: 0 }
  );
  const peso = num(pesoFinal) || totales.peso;
  const porciones = Math.max(1, Math.round(num(nPorciones)) || 1);
  const valido = nombre.trim().length >= 2 && ingredientes.length > 0 && peso > 0;

  const agregar = (a) => {
    const cantInicial = a.porciones?.[0]?.cant || 100;
    setIngredientes([
      ...ingredientes,
      { id: a.id, nombre: a.nombre, kcal: a.kcal, p: a.p, c: a.c, g: a.g, unidad: a.unidad, cant: String(cantInicial) }
    ]);
    setTexto('');
  };

  const guardar = async () => {
    if (!valido || guardando) return;
    setGuardando(true);
    const por100 = (x) => r1((x / peso) * 100);
    await onGuardar({
      id: inicial?.id || `p_${crypto.randomUUID()}`,
      tipo: 'receta',
      nombre: nombre.trim(),
      marca: '',
      unidad: 'g',
      kcal: Math.round((totales.kcal / peso) * 100),
      p: por100(totales.p),
      c: por100(totales.c),
      g: por100(totales.g),
      porciones: [
        { label: '1 porción', cant: Math.round(peso / porciones) },
        ...(porciones > 1 ? [{ label: 'Receta completa', cant: Math.round(peso) }] : [])
      ],
      ingredientes: ingredientes.map((i) => ({ ...i, cant: num(i.cant) })),
      nPorciones: porciones,
      pesoFinal: Math.round(peso),
      pesoFinalManual: !!num(pesoFinal),
      alias: '',
      creado: inicial?.creado || Date.now()
    });
  };

  return (
    <>
      <div className="hoja-cabecera">
        <button className="btn-icono" onClick={onVolver} aria-label="Volver">‹</button>
        <h2>{editando ? 'Editar receta' : 'Nueva receta'}</h2>
      </div>

      <section className="tarjeta">
        <label className="campo-texto">
          <span>Nombre de la receta</span>
          <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej: Porotos de la abuela" />
        </label>
      </section>

      <section className="tarjeta">
        <label className="etiqueta sin-margen-top">Ingredientes</label>
        {ingredientes.map((i, k) => (
          <div key={k} className="fila-porcion">
            <span className="ing-nombre">{i.nombre}</span>
            <input
              value={i.cant}
              inputMode="decimal"
              onChange={(e) =>
                setIngredientes(ingredientes.map((x, j) => (j === k ? { ...x, cant: e.target.value.replace(/[^0-9.,]/g, '') } : x)))
              }
            />
            <span>{i.unidad}</span>
            <button className="btn-icono" onClick={() => setIngredientes(ingredientes.filter((_, j) => j !== k))} aria-label="Quitar">✕</button>
          </div>
        ))}
        <input
          className="buscador buscador-chico"
          type="search"
          placeholder="+ Buscar ingrediente (arroz, pollo, aceite…)"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
        />
        {texto.trim().length >= 2 && (
          <div className="lista-resultados">
            {resultados.map((a) => (
              <button key={a.id} className="resultado" onClick={() => agregar(a)}>
                <span className="resultado-nombre">{a.nombre}</span>
                <span className="resultado-detalle">{a.marca ? `${a.marca} · ` : ''}{Math.round(a.kcal)} kcal / 100 {a.unidad}</span>
              </button>
            ))}
            {resultados.length === 0 && <p className="nota">No lo encontré. Créalo primero como alimento propio.</p>}
          </div>
        )}
      </section>

      <section className="tarjeta">
        <div className="fila-2">
          <CampoNum label="¿Cuántas porciones salen?" sufijo="porc." valor={nPorciones} set={setNPorciones} />
          <CampoNum label="Peso final cocinado (opcional)" sufijo="g" valor={pesoFinal} set={setPesoFinal} />
        </div>
        <p className="nota">
          Si no lo pesas, usamos la suma de ingredientes ({Math.round(totales.peso)} g). Al cocinar, el agua cambia el peso:
          pesarlo da un resultado más exacto.
        </p>
        {ingredientes.length > 0 && (
          <div className="resultado-meta">
            <div className="meta-numero">{Math.round(totales.kcal / porciones)}<span> kcal por porción</span></div>
            <div className="meta-detalle">
              Total {Math.round(totales.kcal)} kcal · P {r1(totales.p)} g · C {r1(totales.c)} g · G {r1(totales.g)} g
            </div>
            <div className="meta-detalle">1 porción ≈ {Math.round(peso / porciones)} g</div>
          </div>
        )}
      </section>

      <button className="btn btn-primario btn-grande" disabled={!valido || guardando} onClick={guardar}>
        Guardar receta
      </button>
      {editando &&
        (confirmarBorrar ? (
          <button className="btn btn-peligro" onClick={() => onEliminar(inicial.id)}>Sí, eliminar esta receta</button>
        ) : (
          <button className="btn btn-secundario" onClick={() => setConfirmarBorrar(true)}>Eliminar receta</button>
        ))}
    </>
  );
}
