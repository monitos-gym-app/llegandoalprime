import { Component, lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { POPULARES, opcionesUnidad, nutrientes, preparar, textoOrigen } from '../lib/alimentos';
import { guardarPropio, eliminarPropio } from '../lib/datos';
import { COMIDAS } from '../lib/fecha';
import CrearAlimento from './CrearAlimento.jsx';
import CrearReceta from './CrearReceta.jsx';
// El lector de códigos se descarga solo cuando lo usas (así la app abre más rápido).
const Escaner = lazy(() => import('./Escaner.jsx'));
import { buscarCodigo, buscarEnOff } from '../lib/barras';

export default function AgregarAlimento(props) {
  const { usuario, catalogo, recientes, favoritos, editar, onCerrar } = props;
  // vista: { tipo: 'buscar' } | { tipo: 'detalle', alimento, inicial } | { tipo: 'crear', inicial } | { tipo: 'receta', inicial }
  const [vista, setVista] = useState(() =>
    editar ? { tipo: 'detalle', alimento: alimentoDeItem(editar, catalogo) } : { tipo: 'buscar' }
  );
  const volverABuscar = () => (editar ? onCerrar() : setVista({ tipo: 'buscar' }));

  const guardarAlimento = async (alimento) => {
    await guardarPropio(usuario.uid, alimento);
    setVista({ tipo: 'detalle', alimento: preparar({ ...alimento, origen: 'propio' }) });
  };
  const alLeerCodigo = async (codigo) => {
    setVista({ tipo: 'cargando', codigo });
    const r = await buscarCodigo(codigo, catalogo);
    if (r.alimento) return setVista({ tipo: 'detalle', alimento: r.alimento });
    if (r.error) return setVista({ tipo: 'errorCodigo', codigo });
    const base = r.incompleto || { codigo: r.codigo || codigo };
    setVista({
      tipo: 'crear',
      inicial: { ...base, desdeCodigo: true, unidad: 'g' },
      aviso: r.incompleto
        ? 'Encontré el producto, pero sin información nutricional. Cópiala de la etiqueta y la próxima vez lo reconoceré al tiro.'
        : 'No encontré este código. Créalo con los datos de la etiqueta y la próxima vez lo reconoceré al tiro.'
    });
  };

  const borrarAlimento = async (id) => {
    await eliminarPropio(usuario.uid, id);
    setVista({ tipo: 'buscar' });
  };

  return (
    <div className="hoja-fondo" onClick={onCerrar}>
      <div className="hoja" onClick={(e) => e.stopPropagation()}>
        {vista.tipo === 'buscar' && (
          <Buscar
            catalogo={catalogo}
            recientes={recientes}
            favoritos={favoritos}
            onElegir={(alimento, inicial) => setVista({ tipo: 'detalle', alimento, inicial })}
            onCrear={() => setVista({ tipo: 'crear' })}
            onReceta={() => setVista({ tipo: 'receta' })}
            onEscanear={() => setVista({ tipo: 'escanear' })}
            onCerrar={onCerrar}
          />
        )}
        {vista.tipo === 'escanear' && (
          <ProtegerEscaner onVolver={volverABuscar}>
          <Suspense fallback={<div className="pantalla-centro chica"><div className="spinner" /><p>Abriendo la cámara…</p></div>}>
            <Escaner
              onCodigo={alLeerCodigo}
              onCerrar={volverABuscar}
              onTabla={() => setVista({ tipo: 'crear', inicial: { desdeTabla: true, unidad: 'g' }, aviso: 'Toma una foto de la tabla nutricional y yo lleno los números. Después ponle nombre y guarda.' })}
            />
          </Suspense>
          </ProtegerEscaner>
        )}
        {vista.tipo === 'cargando' && (
          <div className="pantalla-centro chica">
            <div className="spinner" />
            <p>Buscando el código {vista.codigo}…</p>
          </div>
        )}
        {vista.tipo === 'errorCodigo' && (
          <div className="pantalla-centro chica">
            <p>No pude conectarme para buscar el código {vista.codigo}. Revisa tu conexión.</p>
            <button className="btn btn-primario" onClick={() => alLeerCodigo(vista.codigo)}>Reintentar</button>
            <button className="btn btn-secundario" onClick={() => setVista({ tipo: 'crear', inicial: { codigo: vista.codigo, desdeCodigo: true, unidad: 'g' } })}>
              Crear el producto a mano
            </button>
            <button className="btn-enlace" onClick={volverABuscar}>Volver</button>
          </div>
        )}
        {vista.tipo === 'detalle' && (
          <Detalle
            key={vista.alimento.id}
            {...props}
            alimento={vista.alimento}
            inicial={vista.inicial}
            onVolver={volverABuscar}
            onCorregir={(a) =>
              setVista(a.tipo === 'receta' ? { tipo: 'receta', inicial: a } : { tipo: 'crear', inicial: a })
            }
          />
        )}
        {vista.tipo === 'crear' && (
          <CrearAlimento
            inicial={vista.inicial}
            aviso={vista.aviso}
            onGuardar={guardarAlimento}
            onEliminar={borrarAlimento}
            onVolver={volverABuscar}
          />
        )}
        {vista.tipo === 'receta' && (
          <CrearReceta
            catalogo={catalogo}
            inicial={vista.inicial}
            onGuardar={guardarAlimento}
            onEliminar={borrarAlimento}
            onVolver={volverABuscar}
          />
        )}
      </div>
    </div>
  );
}

function Buscar({ catalogo, recientes, favoritos, onElegir, onCrear, onReceta, onEscanear, onCerrar }) {
  const [texto, setTexto] = useState('');
  const [pestana, setPestana] = useState(recientes.length ? 'recientes' : 'populares');
  const input = useRef(null);
  const resultados = useMemo(() => catalogo.buscar(texto), [texto, catalogo]);
  // Búsqueda por internet en Open Food Facts: { texto, estado: 'cargando' | 'listo' | 'error', lista }
  const [enLinea, setEnLinea] = useState(null);
  const buscarInternet = async () => {
    const t = texto.trim();
    setEnLinea({ texto: t, estado: 'cargando', lista: [] });
    try {
      const lista = await buscarEnOff(t);
      setEnLinea({ texto: t, estado: 'listo', lista });
    } catch {
      setEnLinea({ texto: t, estado: 'error', lista: [] });
    }
  };
  const enLineaVigente = enLinea && enLinea.texto === texto.trim() ? enLinea : null;
  const bloqueInternet = useRef(null);
  useEffect(() => {
    if (enLinea) bloqueInternet.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [enLinea]);
  useEffect(() => input.current?.focus(), []);

  const actual = (snap) => catalogo.porId[snap.id] || preparar(snap);
  const buscando = texto.trim().length >= 2;

  const listas = {
    recientes: recientes.map((r) => ({ a: actual(r), inicial: { unidad: r.u, cantidad: r.q } })),
    favoritos: favoritos.map((f) => ({ a: actual(f) })),
    mios: catalogo.propios.map((a) => ({ a })),
    populares: POPULARES.map((a) => ({ a }))
  };
  const vacios = {
    recientes: 'Aquí aparecerá lo último que registres.',
    favoritos: 'Toca la ⭐ en un alimento para guardarlo aquí.',
    mios: 'Crea tus propios alimentos o recetas con los botones de abajo.',
    populares: ''
  };
  const filas = buscando ? resultados.map((a) => ({ a })) : listas[pestana];

  return (
    <>
      <div className="hoja-cabecera">
        <button className="btn-icono" onClick={onCerrar} aria-label="Cerrar">✕</button>
        <h2>¿Qué comiste?</h2>
      </div>
      <div className="fila-buscador">
        <input
          ref={input}
          className="buscador"
          type="search"
          placeholder="Busca: marraqueta, completo, palta…"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          autoComplete="off"
          enterKeyHint="search"
        />
        <button className="btn-camara" onClick={onEscanear} aria-label="Escanear código de barras">
          <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2" />
            <path d="M7 8v8M10 8v8M13 8v8M16 8v8" />
          </svg>
        </button>
      </div>
      {!buscando && (
        <div className="pestanas">
          {[['recientes', '🕒 Recientes'], ['favoritos', '⭐ Favoritos'], ['mios', '🧑‍🍳 Míos'], ['populares', '🔥 Populares']].map(([id, t]) => (
            <button key={id} className={pestana === id ? 'activo' : ''} onClick={() => setPestana(id)}>{t}</button>
          ))}
        </div>
      )}
      <div className="lista-resultados">
        {filas.map(({ a, inicial }) => (
          <button key={a.id} className="resultado" onClick={() => onElegir(a, inicial)}>
            <span className="resultado-nombre">
              {a.nombre}
              {textoOrigen(a) && <span className={`insignia ins-${a.origen}`}>{textoOrigen(a)}</span>}
            </span>
            <span className="resultado-detalle">
              {a.marca ? `${a.marca} · ` : ''}
              {inicial?.unidad
                ? `Última vez: ${inicial.cantidad === 1 ? '' : `${String(inicial.cantidad).replace('.', ',')} `}${inicial.unidad}`
                : a.porciones?.[0]
                  ? `${a.porciones[0].label} · ${Math.round((a.kcal * a.porciones[0].cant) / 100)} kcal`
                  : `${Math.round(a.kcal)} kcal / 100 ${a.unidad}`}
            </span>
          </button>
        ))}
        {!buscando && filas.length === 0 && <p className="centro suave">{vacios[pestana]}</p>}
        {buscando && resultados.length === 0 && !enLineaVigente && (
          <p className="centro suave">No encontré "{texto}" en la app.</p>
        )}
        {buscando && !enLineaVigente && (
          <button className="btn btn-internet" onClick={buscarInternet}>
            🌐 Buscar "{texto.trim()}" en más productos (internet)
          </button>
        )}
        {enLineaVigente && (
          <div className="resultados-internet" ref={bloqueInternet}>
            <p className="etiqueta-lista">🌐 Desde Open Food Facts</p>
            {enLineaVigente.estado === 'cargando' && (
              <div className="cargando-linea"><div className="spinner spinner-chico" /> Buscando…</div>
            )}
            {enLineaVigente.estado === 'error' && (
              <p className="nota centro">
                El servidor de Open Food Facts está saturado o no hay conexión.{' '}
                <button className="btn-enlace en-linea" onClick={buscarInternet}>Reintentar</button>
              </p>
            )}
            {enLineaVigente.estado === 'listo' && enLineaVigente.lista.length === 0 && (
              <p className="nota centro">Tampoco está en Open Food Facts. Créalo con los datos de la etiqueta 👇 o escanea su código.</p>
            )}
            {enLineaVigente.lista.map((a) => (
              <button key={a.id} className="resultado" onClick={() => onElegir(a)}>
                <span className="resultado-nombre">{a.nombre}<span className="insignia ins-off">Supermercado</span></span>
                <span className="resultado-detalle">
                  {a.marca ? `${a.marca} · ` : ''}
                  {a.porciones?.[0]
                    ? `${a.porciones[0].label} (${a.porciones[0].cant} ${a.unidad}) · ${Math.round((a.kcal * a.porciones[0].cant) / 100)} kcal`
                    : `${a.kcal} kcal / 100 ${a.unidad}`}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="fila-botones">
        <button className="btn btn-secundario" onClick={onCrear}>+ Crear alimento</button>
        <button className="btn btn-secundario" onClick={onReceta}>+ Crear receta</button>
      </div>
    </>
  );
}

function Detalle({ alimento, inicial, editar, comidaInicial, onGuardar, onEliminar, onVolver, onCorregir, favoritos, alternarFavorito }) {
  const opciones = opcionesUnidad(alimento);
  const inicio = () => {
    const previo = editar || inicial;
    if (previo?.unidad) {
      const idx = opciones.findIndex((o) => o.label === previo.unidad);
      if (idx >= 0) return { idx, cant: String(previo.cantidad).replace('.', ',') };
    }
    const idx = opciones.findIndex((o) => !o.esBase);
    return idx >= 0 ? { idx, cant: '1' } : { idx: 0, cant: '100' };
  };
  const [{ idx, cant }, setEstado] = useState(inicio);
  const [comida, setComida] = useState(comidaInicial);
  const [guardando, setGuardando] = useState(false);
  const esFavorito = favoritos.some((f) => f.id === alimento.id);

  const op = opciones[idx];
  const numero = parseFloat(String(cant).replace(',', '.')) || 0;
  const base = numero * op.base;
  const n = nutrientes(alimento, base);
  const paso = op.esBase ? 10 : 0.5;

  const cambiarUnidad = (nuevo) => {
    const o = opciones[nuevo];
    let valor = base / o.base;
    valor = o.esBase ? Math.round(valor) : Math.round(valor * 2) / 2 || 1;
    setEstado({ idx: nuevo, cant: String(valor).replace('.', ',') });
  };
  const sumar = (d) => {
    const v = Math.max(0, Math.round((numero + d) * 100) / 100);
    setEstado({ idx, cant: String(v).replace('.', ',') });
  };

  const guardar = async () => {
    if (base <= 0 || guardando) return;
    setGuardando(true);
    await onGuardar(
      {
        id: editar?.id || crypto.randomUUID(),
        foodId: alimento.id,
        nombre: alimento.marca ? `${alimento.nombre} (${alimento.marca})` : alimento.nombre,
        comida,
        cantidad: numero,
        unidad: op.label,
        esBase: op.esBase,
        base,
        unidadBase: alimento.unidad,
        ...n,
        f: { kcal: alimento.kcal, p: alimento.p, c: alimento.c, g: alimento.g, u: alimento.unidad },
        t: Date.now()
      },
      alimento
    );
  };

  const corregir = () =>
    onCorregir(
      alimento.origen === 'propio'
        ? alimento
        : { ...alimento, id: undefined, basadoEn: alimento.origen === 'base' ? alimento.id : undefined, origen: 'propio' }
    );

  return (
    <>
      <div className="hoja-cabecera">
        <button className="btn-icono" onClick={onVolver} aria-label="Volver">‹</button>
        <h2 className="titulo-flex">{alimento.nombre}</h2>
        <button
          className={`btn-icono btn-estrella ${esFavorito ? 'activo' : ''}`}
          onClick={() => alternarFavorito(alimento)}
          aria-label={esFavorito ? 'Quitar de favoritos' : 'Agregar a favoritos'}
        >
          {esFavorito ? '★' : '☆'}
        </button>
      </div>
      {(alimento.marca || textoOrigen(alimento)) && (
        <p className="nota sin-margen">
          {alimento.marca}{alimento.marca && textoOrigen(alimento) ? ' · ' : ''}{textoOrigen(alimento)}
        </p>
      )}

      <div className="detalle-kcal">
        <div className="kcal-grande">{n.kcal}</div>
        <div className="kcal-meta">kcal</div>
        <div className="mini-macros">
          <span className="chip-macro m-p">P {n.p} g</span>
          <span className="chip-macro m-c">C {n.c} g</span>
          <span className="chip-macro m-g">G {n.g} g</span>
        </div>
      </div>

      <label className="etiqueta">Cantidad</label>
      <div className="cantidad">
        <button className="btn-paso" onClick={() => sumar(-paso)}>−</button>
        <input
          className="input-cantidad"
          inputMode="decimal"
          value={cant}
          onChange={(e) => setEstado({ idx, cant: e.target.value.replace(/[^0-9.,]/g, '') })}
          onFocus={(e) => e.target.select()}
        />
        <button className="btn-paso" onClick={() => sumar(paso)}>+</button>
      </div>

      <div className="chips">
        {opciones.map((o, i) => (
          <button key={o.label + i} className={`chip ${i === idx ? 'activo' : ''}`} onClick={() => cambiarUnidad(i)}>
            {o.label}{!o.esBase ? ` (${Math.round(o.base)} ${alimento.unidad})` : ''}
          </button>
        ))}
      </div>
      {!op.esBase && <p className="nota">= {Math.round(base)} {alimento.unidad}</p>}

      <label className="etiqueta">Comida</label>
      <div className="chips">
        {COMIDAS.map((c) => (
          <button key={c.id} className={`chip ${c.id === comida ? 'activo' : ''}`} onClick={() => setComida(c.id)}>
            {c.emoji} {c.label}
          </button>
        ))}
      </div>

      <button className="btn btn-primario btn-grande" disabled={base <= 0 || guardando} onClick={guardar}>
        {editar ? 'Guardar cambios' : 'Agregar'}
      </button>
      {editar && <button className="btn btn-peligro" onClick={() => onEliminar(editar.id)}>Quitar del registro</button>}

      <p className="nota centro">
        Por 100 {alimento.unidad}: {Math.round(alimento.kcal)} kcal · P {alimento.p} · C {alimento.c} · G {alimento.g}
        {alimento.origen === 'off' && <><br />Fuente: Open Food Facts (ODbL)</>}
      </p>
      <button className="btn-enlace" onClick={corregir}>
        {alimento.origen === 'propio'
          ? alimento.tipo === 'receta' ? '✏️ Editar receta' : '✏️ Editar alimento'
          : '✏️ ¿Datos incorrectos? Corrígelos'}
      </button>
    </>
  );
}

// Reconstruye el alimento de un registro (para editarlo aunque ya no exista en la base).
function alimentoDeItem(item, catalogo) {
  if (catalogo.porId[item.foodId]) return catalogo.porId[item.foodId];
  return preparar({
    id: item.foodId,
    nombre: item.nombre,
    unidad: item.f?.u || item.unidadBase || 'g',
    kcal: item.f?.kcal || 0, p: item.f?.p || 0, c: item.f?.c || 0, g: item.f?.g || 0,
    porciones: item.esBase ? [] : [{ label: item.unidad, cant: item.base / (item.cantidad || 1) }],
    origen: 'registro'
  });
}

// Si el lector no se puede cargar (por ejemplo, sin internet la primera vez), mostramos un aviso en vez de romper la app.
class ProtegerEscaner extends Component {
  constructor(props) { super(props); this.state = { error: false }; }
  static getDerivedStateFromError() { return { error: true }; }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="pantalla-centro chica">
        <p>No pude abrir el lector de códigos. Revisa tu conexión e inténtalo de nuevo.</p>
        <button className="btn btn-secundario" onClick={this.props.onVolver}>Volver</button>
      </div>
    );
  }
}
