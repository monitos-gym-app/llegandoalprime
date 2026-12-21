import { useRef, useState } from 'react';
import { interpretarEtiqueta } from '../lib/etiqueta';

const num = (v) => {
  const n = parseFloat(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : NaN;
};
const txt = (v) => (v === undefined || v === null || Number.isNaN(v) ? '' : String(v).replace('.', ','));

export default function CrearAlimento({ inicial, aviso, onGuardar, onEliminar, onVolver }) {
  const editando = !!inicial?.id;
  const desdeCodigo = !!inicial?.desdeCodigo || !!inicial?.desdeTabla;
  const corrigiendo = !editando && !desdeCodigo && !!inicial;
  const [nombre, setNombre] = useState(inicial?.nombre || '');
  const [marca, setMarca] = useState(inicial?.marca || '');
  const [unidad, setUnidad] = useState(inicial?.unidad || 'g');
  const [kcal, setKcal] = useState(txt(inicial?.kcal));
  const [p, setP] = useState(txt(inicial?.p));
  const [c, setC] = useState(txt(inicial?.c));
  const [g, setG] = useState(txt(inicial?.g));
  const [porciones, setPorciones] = useState(
    (inicial?.porciones || []).map((x) => ({ label: x.label, cant: txt(x.cant) }))
  );
  const [guardando, setGuardando] = useState(false);
  const [confirmarBorrar, setConfirmarBorrar] = useState(false);
  const [lectura, setLectura] = useState(null); // { estado: 'leyendo'|'listo'|'error', progreso, texto, msg }
  const foto = useRef(null);

  const leerFoto = async (e) => {
    const archivo = e.target.files?.[0];
    e.target.value = '';
    if (!archivo) return;
    setLectura({ estado: 'leyendo', progreso: 0, texto: 'Preparando…' });
    try {
      const { leerTexto } = await import('../lib/ocr');
      const texto = await leerTexto(archivo, (progreso, t) => setLectura({ estado: 'leyendo', progreso, texto: t }));
      const r = interpretarEtiqueta(texto);
      if (!r.encontrados) {
        setLectura({ estado: 'error', msg: 'No pude leer la tabla. Prueba con una foto más cerca, derecha y con buena luz, o escribe los valores.' });
        return;
      }
      const t = (v) => (v == null ? null : String(v).replace('.', ','));
      if (r.kcal != null) setKcal(t(r.kcal));
      if (r.p != null) setP(t(r.p));
      if (r.c != null) setC(t(r.c));
      if (r.g != null) setG(t(r.g));
      setUnidad(r.unidad);
      if (r.porcion?.cant && !porciones.some((x) => x.label === '1 porción')) {
        setPorciones([...porciones, { label: '1 porción', cant: t(r.porcion.cant) }]);
      }
      setLectura({
        estado: 'listo',
        msg: r.encontrados === 4
          ? '✓ Leí la tabla. Revisa que los números coincidan con la etiqueta antes de guardar.'
          : `Leí ${r.encontrados} de 4 valores. Completa los que faltan y revisa los demás.`
      });
    } catch {
      setLectura({ estado: 'error', msg: 'No pude procesar la foto (¿sin internet la primera vez?). Puedes escribir los valores a mano.' });
    }
  };

  const kcalCalc = Math.round((num(p) || 0) * 4 + (num(c) || 0) * 4 + (num(g) || 0) * 9);
  const valido = nombre.trim().length >= 2 && num(kcal) >= 0 && num(kcal) <= 900;

  const guardar = async () => {
    if (!valido || guardando) return;
    setGuardando(true);
    await onGuardar({
      id: inicial?.id || `p_${crypto.randomUUID()}`,
      tipo: 'alimento',
      nombre: nombre.trim(),
      marca: marca.trim(),
      unidad,
      kcal: num(kcal),
      p: num(p) || 0,
      c: num(c) || 0,
      g: num(g) || 0,
      porciones: porciones
        .map((x) => ({ label: x.label.trim(), cant: num(x.cant) }))
        .filter((x) => x.label && x.cant > 0),
      alias: inicial?.alias || '',
      ...(inicial?.basadoEn ? { basadoEn: inicial.basadoEn } : {}),
      ...(inicial?.codigo ? { codigo: inicial.codigo } : {}),
      creado: inicial?.creado || Date.now()
    });
  };

  const cambiarPorcion = (i, campo, valor) =>
    setPorciones(porciones.map((x, j) => (j === i ? { ...x, [campo]: valor } : x)));

  return (
    <>
      <div className="hoja-cabecera">
        <button className="btn-icono" onClick={onVolver} aria-label="Volver">‹</button>
        <h2>{editando ? 'Editar alimento' : corrigiendo ? 'Corregir datos' : desdeCodigo ? 'Nuevo producto' : 'Nuevo alimento'}</h2>
      </div>
      {aviso && <p className="nota-ajuste">{aviso}</p>}
      {inicial?.codigo && <p className="nota">Código de barras: {inicial.codigo}</p>}
      {corrigiendo && (
        <p className="nota-ajuste">
          Se guardará como <b>tu versión</b> (marcada como "Mío") y reemplazará a la original solo para ti.
        </p>
      )}

      <section className="tarjeta">
        <label className="campo-texto">
          <span>Nombre</span>
          <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej: Pan con palta de mi mamá" />
        </label>
        <label className="campo-texto">
          <span>Marca (opcional)</span>
          <input value={marca} onChange={(e) => setMarca(e.target.value)} placeholder="Ej: Soprole, Colún…" />
        </label>
        <label className="etiqueta">Se mide en</label>
        <div className="segmentado">
          <button className={unidad === 'g' ? 'activo' : ''} onClick={() => setUnidad('g')}>Gramos (g)</button>
          <button className={unidad === 'ml' ? 'activo' : ''} onClick={() => setUnidad('ml')}>Mililitros (ml)</button>
        </div>
      </section>

      <section className="tarjeta">
        <input ref={foto} type="file" accept="image/*" capture="environment" hidden onChange={leerFoto} />
        <button className="btn btn-foto" onClick={() => foto.current?.click()} disabled={lectura?.estado === 'leyendo'}>
          📷 Leer la tabla nutricional con una foto
        </button>
        {lectura?.estado === 'leyendo' && (
          <div className="progreso-ocr">
            <div className="barra"><div className="barra-relleno m-c" style={{ width: `${Math.round(lectura.progreso * 100)}%` }} /></div>
            <p className="nota">{lectura.texto}</p>
          </div>
        )}
        {lectura?.msg && <p className={lectura.estado === 'error' ? 'nota-ajuste' : 'nota-ok'}>{lectura.msg}</p>}

        <label className="etiqueta">Información nutricional por 100 {unidad}</label>
        <p className="nota">Usa la columna "100 {unidad}" de la tabla nutricional de la etiqueta.</p>
        <div className="fila-2">
          <CampoNum label="Calorías" sufijo="kcal" valor={kcal} set={setKcal} />
          <CampoNum label="Proteínas" sufijo="g" valor={p} set={setP} />
          <CampoNum label="Carbohidratos" sufijo="g" valor={c} set={setC} />
          <CampoNum label="Grasas" sufijo="g" valor={g} set={setG} />
        </div>
        {kcal === '' && kcalCalc > 0 && (
          <button className="btn-enlace" onClick={() => setKcal(String(kcalCalc))}>
            Calcular calorías desde los macros ({kcalCalc} kcal)
          </button>
        )}
      </section>

      <section className="tarjeta">
        <label className="etiqueta sin-margen-top">Porciones comunes (opcional)</label>
        <p className="nota">Ej: "1 unidad" = 45 {unidad}. Así lo registras en un toque.</p>
        {porciones.map((x, i) => (
          <div key={i} className="fila-porcion">
            <input value={x.label} onChange={(e) => cambiarPorcion(i, 'label', e.target.value)} placeholder="1 unidad" />
            <input
              value={x.cant}
              inputMode="decimal"
              onChange={(e) => cambiarPorcion(i, 'cant', e.target.value.replace(/[^0-9.,]/g, ''))}
              placeholder={unidad}
            />
            <span>{unidad}</span>
            <button className="btn-icono" onClick={() => setPorciones(porciones.filter((_, j) => j !== i))} aria-label="Quitar">✕</button>
          </div>
        ))}
        <button className="btn btn-agregar" onClick={() => setPorciones([...porciones, { label: '', cant: '' }])}>
          + Agregar porción
        </button>
      </section>

      <button className="btn btn-primario btn-grande" disabled={!valido || guardando} onClick={guardar}>
        Guardar
      </button>
      {editando &&
        (confirmarBorrar ? (
          <button className="btn btn-peligro" onClick={() => onEliminar(inicial.id)}>Sí, eliminar este alimento</button>
        ) : (
          <button className="btn btn-secundario" onClick={() => setConfirmarBorrar(true)}>Eliminar alimento</button>
        ))}
    </>
  );
}

export function CampoNum({ label, sufijo, valor, set }) {
  return (
    <label className="campo">
      <span>{label}</span>
      <div className="campo-input">
        <input inputMode="decimal" value={valor} onChange={(e) => set(e.target.value.replace(/[^0-9.,]/g, ''))} />
        <small>{sufijo}</small>
      </div>
    </label>
  );
}
