import { useEffect, useMemo, useState } from 'react';
import { leerRango, escucharPesos, guardarPeso, eliminarPeso, guardarUsuario } from '../lib/datos';
import { hoyClave, sumarDias, fechaDeClave, claveDeFecha } from '../lib/fecha';
import { calcularMeta } from '../lib/calculos';

const fmt = (n) => Math.round(n).toLocaleString('es-CL');
const fmt1 = (n) => (Math.round(n * 10) / 10).toLocaleString('es-CL');

function rangoDe(vista, ref) {
  const d = fechaDeClave(ref);
  if (vista === 'semana') {
    const dia = (d.getDay() + 6) % 7; // lunes = 0
    const desde = sumarDias(ref, -dia);
    return { desde, hasta: sumarDias(desde, 6) };
  }
  const desde = claveDeFecha(new Date(d.getFullYear(), d.getMonth(), 1, 12));
  const hasta = claveDeFecha(new Date(d.getFullYear(), d.getMonth() + 1, 0, 12));
  return { desde, hasta };
}

function diasEntre(desde, hasta) {
  const out = [];
  for (let k = desde; k <= hasta; k = sumarDias(k, 1)) out.push(k);
  return out;
}

export default function Progreso({ usuario, datos }) {
  const [vista, setVista] = useState('semana');
  const [ref, setRef] = useState(hoyClave());
  const [dias, setDias] = useState(null);
  const { desde, hasta } = rangoDe(vista, ref);

  useEffect(() => {
    let vivo = true;
    setDias(null);
    leerRango(usuario.uid, desde, hasta).then((d) => vivo && setDias(d));
    return () => { vivo = false; };
  }, [usuario.uid, desde, hasta]);

  const mover = (n) => {
    const d = fechaDeClave(ref);
    if (vista === 'semana') setRef(sumarDias(ref, 7 * n));
    else setRef(claveDeFecha(new Date(d.getFullYear(), d.getMonth() + n, 1, 12)));
  };

  const hoy = hoyClave();
  const filas = useMemo(() => {
    return diasEntre(desde, hasta).map((k) => {
      const d = dias?.[k];
      const items = d?.items || [];
      const t = items.reduce((a, i) => ({ kcal: a.kcal + i.kcal, p: a.p + i.p, c: a.c + i.c, g: a.g + i.g }), { kcal: 0, p: 0, c: 0, g: 0 });
      return { fecha: k, ...t, meta: d?.metaKcal || datos.metaKcal, registrado: items.length > 0, futuro: k > hoy };
    });
  }, [dias, desde, hasta, datos.metaKcal, hoy]);

  const registrados = filas.filter((f) => f.registrado);
  const n = registrados.length;
  const prom = (campo) => (n ? registrados.reduce((s, f) => s + f[campo], 0) / n : 0);
  const enMeta = registrados.filter((f) => f.kcal >= f.meta * 0.9 && f.kcal <= f.meta * 1.1).length;
  const transcurridos = filas.filter((f) => !f.futuro).length;

  const titulo = vista === 'semana'
    ? `${fechaDeClave(desde).toLocaleDateString('es-CL', { day: 'numeric', month: 'short' })} – ${fechaDeClave(hasta).toLocaleDateString('es-CL', { day: 'numeric', month: 'short' })}`
    : (() => { const t = fechaDeClave(desde).toLocaleDateString('es-CL', { month: 'long', year: 'numeric' }); return t.charAt(0).toUpperCase() + t.slice(1); })();

  return (
    <div className="progreso">
      <h1 className="titulo-pagina">📈 Progreso</h1>

      <div className="segmentado">
        <button className={vista === 'semana' ? 'activo' : ''} onClick={() => setVista('semana')}>Semana</button>
        <button className={vista === 'mes' ? 'activo' : ''} onClick={() => setVista('mes')}>Mes</button>
      </div>

      <div className="selector-dia selector-periodo">
        <button className="btn-icono" onClick={() => mover(-1)} aria-label="Periodo anterior">‹</button>
        <button className="dia-actual" onClick={() => setRef(hoy)}>{titulo}</button>
        <button className="btn-icono" onClick={() => mover(1)} aria-label="Periodo siguiente" disabled={hasta >= hoy}>›</button>
      </div>

      <section className="tarjeta">
        <h2 className="subtitulo-tarjeta">Calorías por día</h2>
        {!dias ? <p className="centro suave">Cargando…</p> : <GraficoCalorias filas={filas} vista={vista} />}
      </section>

      <div className="tiles">
        <Tile valor={n ? fmt(prom('kcal')) : '–'} unidad="kcal" etiqueta="Promedio diario" />
        <Tile valor={`${n}/${transcurridos || 0}`} etiqueta="Días registrados" />
        <Tile valor={n ? `${enMeta}` : '–'} unidad={n ? `de ${n}` : ''} etiqueta="Días en la meta (±10 %)" />
        <Tile valor={n ? fmt(prom('p')) : '–'} unidad="g" etiqueta="Proteína promedio" />
      </div>
      {n > 0 && (
        <p className="nota centro">
          Promedio de macros: P {fmt(prom('p'))} g · C {fmt(prom('c'))} g · G {fmt(prom('g'))} g (solo días registrados)
        </p>
      )}

      <Peso usuario={usuario} datos={datos} />
    </div>
  );
}

function Tile({ valor, unidad, etiqueta }) {
  return (
    <div className="tile">
      <div className="tile-valor">{valor}{unidad && <small> {unidad}</small>}</div>
      <div className="tile-etiqueta">{etiqueta}</div>
    </div>
  );
}

const DIAS_CORTOS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

function GraficoCalorias({ filas, vista }) {
  const [sel, setSel] = useState(null);
  const [tabla, setTabla] = useState(false);
  const W = 340, H = 190, izq = 34, der = 6, arriba = 10, abajo = 24;
  const ancho = W - izq - der, alto = H - arriba - abajo;
  const metas = filas.map((f) => f.meta).filter(Boolean);
  const metaRef = metas.length ? metas.sort((a, b) => a - b)[Math.floor(metas.length / 2)] : 0;
  const maxDato = Math.max(metaRef * 1.25, ...filas.map((f) => f.kcal), 500);
  const paso = maxDato > 3000 ? 1000 : 500;
  const tope = Math.ceil(maxDato / paso) * paso;
  const y = (v) => arriba + alto - (v / tope) * alto;
  const col = ancho / filas.length;
  const barra = Math.max(3, Math.min(26, col * 0.62));
  const lineas = [];
  for (let v = 0; v <= tope; v += tope / 2) lineas.push(v);
  const f = sel != null ? filas[sel] : null;

  return (
    <>
      <p className="grafico-detalle" aria-live="polite">
        {f
          ? <>
              <b>{fechaDeClave(f.fecha).toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'short' })}</b>
              {' · '}{f.registrado ? `${fmt(f.kcal)} kcal de ${fmt(f.meta)}` : f.futuro ? 'todavía no llega' : 'sin registros'}
            </>
          : <span className="suave">Toca una barra para ver el detalle</span>}
      </p>
      <svg viewBox={`0 0 ${W} ${H}`} className="grafico" role="img" aria-label="Gráfico de calorías por día">
        {lineas.map((v) => (
          <g key={v}>
            <line x1={izq} x2={W - der} y1={y(v)} y2={y(v)} stroke="#efe4d6" strokeWidth="1" />
            <text x={izq - 6} y={y(v) + 4} textAnchor="end" className="eje">{v >= 1000 ? `${v / 1000}k` : v}</text>
          </g>
        ))}
        {filas.map((fi, i) => {
          const cx = izq + col * i + col / 2;
          const h = fi.kcal > 0 ? Math.max(4, y(0) - y(fi.kcal)) : 0;
          return (
            <g key={fi.fecha} onClick={() => setSel(sel === i ? null : i)} onMouseEnter={() => setSel(i)} className="barra-hit">
              <rect x={izq + col * i} y={arriba} width={col} height={alto} fill="transparent" />
              {h > 0 && (
                <path
                  d={`M${cx - barra / 2},${y(0)} v${-(h - 4)} q0,-4 4,-4 h${barra - 8} q4,0 4,4 v${h - 4} z`}
                  fill={sel === i ? 'var(--verde-osc)' : 'var(--verde)'}
                />
              )}
              {(vista === 'semana' || (i + 1) % 5 === 0 || i === 0) && (
                <text x={cx} y={H - 6} textAnchor="middle" className={`eje ${fi.fecha === hoyClave() ? 'eje-hoy' : ''}`}>
                  {vista === 'semana' ? DIAS_CORTOS[i] : Number(fi.fecha.slice(8))}
                </text>
              )}
            </g>
          );
        })}
        {metaRef > 0 && (
          <g>
            <line x1={izq} x2={W - der} y1={y(metaRef)} y2={y(metaRef)} stroke="var(--texto)" strokeWidth="1.5" strokeDasharray="5 4" opacity="0.55" />
            <text x={W - der} y={y(metaRef) - 5} textAnchor="end" className="eje eje-meta">meta {fmt(metaRef)}</text>
          </g>
        )}
      </svg>
      <button className="btn-enlace" onClick={() => setTabla(!tabla)}>{tabla ? 'Ocultar tabla' : 'Ver como tabla'}</button>
      {tabla && (
        <table className="tabla-datos">
          <thead><tr><th>Día</th><th>kcal</th><th>Meta</th><th>P/C/G (g)</th></tr></thead>
          <tbody>
            {filas.filter((x) => !x.futuro).map((x) => (
              <tr key={x.fecha}>
                <td>{fechaDeClave(x.fecha).toLocaleDateString('es-CL', { weekday: 'short', day: 'numeric' })}</td>
                <td>{x.registrado ? fmt(x.kcal) : '–'}</td>
                <td>{fmt(x.meta)}</td>
                <td>{x.registrado ? `${fmt(x.p)}/${fmt(x.c)}/${fmt(x.g)}` : '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}

function Peso({ usuario, datos }) {
  const [pesos, setPesos] = useState([]);
  const [kg, setKg] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [sel, setSel] = useState(null);
  const [recalculado, setRecalculado] = useState(false);
  useEffect(() => escucharPesos(usuario.uid, setPesos), [usuario.uid]);

  const hoy = hoyClave();
  const desde = sumarDias(hoy, -90);
  const recientes = pesos.filter((p) => p.fecha >= desde);
  const ultimo = pesos[pesos.length - 1];
  const valor = parseFloat(kg.replace(',', '.'));
  const valido = valor >= 30 && valor <= 300;

  const guardar = async () => {
    if (!valido || guardando) return;
    setGuardando(true);
    await guardarPeso(usuario.uid, hoy, Math.round(valor * 10) / 10);
    setKg('');
    setGuardando(false);
    setRecalculado(false);
  };

  const pesoPerfil = datos.perfil?.peso;
  const sugerirMeta = ultimo && pesoPerfil && Math.abs(ultimo.kg - pesoPerfil) >= 1 && !recalculado;
  const recalcular = async () => {
    const perfil = { ...datos.perfil, peso: ultimo.kg };
    const c = calcularMeta(perfil, datos.objetivo);
    if (!c) return;
    await guardarUsuario(usuario.uid, { perfil, metaKcal: c.meta, macros: c.macros });
    setRecalculado(true);
  };
  const nuevaMeta = sugerirMeta ? calcularMeta({ ...datos.perfil, peso: ultimo.kg }, datos.objetivo)?.meta : null;

  const primero = recientes[0];
  const cambio = primero && ultimo ? ultimo.kg - primero.kg : 0;

  return (
    <section className="tarjeta">
      <h2 className="subtitulo-tarjeta">⚖️ Peso</h2>
      <div className="fila-peso">
        <div className="campo-input">
          <input inputMode="decimal" placeholder={ultimo ? fmt1(ultimo.kg) : 'Ej: 72,5'} value={kg}
            onChange={(e) => setKg(e.target.value.replace(/[^0-9.,]/g, ''))} />
          <small>kg</small>
        </div>
        <button className="btn btn-primario" disabled={!valido || guardando} onClick={guardar}>Guardar peso de hoy</button>
      </div>
      <p className="nota">Pésate idealmente en ayunas y a la misma hora. El peso sube y baja día a día: mira la tendencia, no un solo número.</p>

      {sugerirMeta && nuevaMeta && (
        <div className="nota-ajuste">
          Tu peso actual ({fmt1(ultimo.kg)} kg) es distinto al de tu perfil ({fmt1(pesoPerfil)} kg).
          {nuevaMeta !== datos.metaKcal ? ` Tu meta pasaría de ${fmt(datos.metaKcal)} a ${fmt(nuevaMeta)} kcal.` : ' Tu meta no cambia.'}
          <button className="btn btn-secundario" onClick={recalcular}>Actualizar mi perfil y meta</button>
        </div>
      )}
      {recalculado && <p className="nota-ajuste">✓ Perfil y meta actualizados. Los días anteriores conservan su meta.</p>}

      {recientes.length >= 2 ? (
        <>
          <p className="grafico-detalle" aria-live="polite">
            {sel != null
              ? <><b>{fechaDeClave(recientes[sel].fecha).toLocaleDateString('es-CL', { day: 'numeric', month: 'short' })}</b> · {fmt1(recientes[sel].kg)} kg</>
              : <>Últimos 90 días: <b>{cambio > 0 ? '+' : ''}{fmt1(cambio)} kg</b></>}
          </p>
          <GraficoPeso
            puntos={recientes}
            desde={recientes[0].fecha < sumarDias(hoy, -14) ? sumarDias(recientes[0].fecha, -2) : sumarDias(hoy, -14)}
            hasta={hoy}
            sel={sel}
            setSel={setSel}
          />
        </>
      ) : (
        <p className="centro suave">{pesos.length ? 'Registra tu peso otro día para ver la tendencia.' : 'Registra tu primer peso para empezar el gráfico.'}</p>
      )}

      {pesos.length > 0 && (
        <ul className="lista-pesos">
          {[...pesos].reverse().slice(0, 7).map((p) => (
            <li key={p.fecha}>
              <span>{fechaDeClave(p.fecha).toLocaleDateString('es-CL', { weekday: 'short', day: 'numeric', month: 'short' })}</span>
              <b>{fmt1(p.kg)} kg</b>
              <button className="btn-quitar" onClick={() => eliminarPeso(usuario.uid, p.fecha)} aria-label="Eliminar registro">✕</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function GraficoPeso({ puntos, desde, hasta, sel, setSel }) {
  const W = 340, H = 170, izq = 36, der = 10, arriba = 12, abajo = 22;
  const ancho = W - izq - der, alto = H - arriba - abajo;
  const t0 = fechaDeClave(desde).getTime(), t1 = fechaDeClave(hasta).getTime();
  const valores = puntos.map((p) => p.kg);
  let min = Math.floor(Math.min(...valores) - 1), max = Math.ceil(Math.max(...valores) + 1);
  if (max - min < 4) { const m = (max + min) / 2; min = Math.floor(m - 2); max = Math.ceil(m + 2); }
  const x = (f) => izq + ((fechaDeClave(f).getTime() - t0) / (t1 - t0)) * ancho;
  const y = (v) => arriba + alto - ((v - min) / (max - min)) * alto;
  const d = puntos.map((p, i) => `${i ? 'L' : 'M'}${x(p.fecha).toFixed(1)},${y(p.kg).toFixed(1)}`).join(' ');
  const marcas = [min, (min + max) / 2, max];
  const meses = [];
  for (let k = desde; k <= hasta; k = sumarDias(k, 1)) if (k.endsWith('-01')) meses.push(k);

  const tocar = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    let mejor = 0;
    puntos.forEach((p, i) => { if (Math.abs(x(p.fecha) - px) < Math.abs(x(puntos[mejor].fecha) - px)) mejor = i; });
    setSel(mejor);
  };

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="grafico" role="img" aria-label="Gráfico de peso" onClick={tocar} onMouseMove={tocar} onMouseLeave={() => setSel(null)}>
      {marcas.map((v) => (
        <g key={v}>
          <line x1={izq} x2={W - der} y1={y(v)} y2={y(v)} stroke="#efe4d6" />
          <text x={izq - 6} y={y(v) + 4} textAnchor="end" className="eje">{fmt1(v)}</text>
        </g>
      ))}
      {meses.map((k) => (
        <text key={k} x={x(k)} y={H - 5} textAnchor="middle" className="eje">
          {fechaDeClave(k).toLocaleDateString('es-CL', { month: 'short' })}
        </text>
      ))}
      {sel != null && <line x1={x(puntos[sel].fecha)} x2={x(puntos[sel].fecha)} y1={arriba} y2={arriba + alto} stroke="var(--suave)" strokeDasharray="3 3" />}
      <path d={d} fill="none" stroke="var(--azul)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      {puntos.map((p, i) => (
        <circle key={p.fecha} cx={x(p.fecha)} cy={y(p.kg)} r={sel === i ? 6 : 4} fill="var(--azul)" stroke="#fff" strokeWidth="2" />
      ))}
    </svg>
  );
}
