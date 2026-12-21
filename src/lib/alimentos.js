import Fuse from 'fuse.js';
import { ALIMENTOS_BASE } from '../data/alimentos-chile.js';

// Quita tildes y pasa a minúsculas para que "pan amasado" = "Pan Amasado" = "pan amasádo".
export const normalizar = (t) =>
  (t || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/yoghurt|yogurth/g, 'yogurt')
    .replace(/-/g, ' ')
    .trim();

const parsePorciones = (txt) =>
  (txt || '')
    .split('|')
    .filter(Boolean)
    .map((s) => {
      const [label, cant] = s.split(':');
      return { label: label.trim(), cant: Number(cant) };
    });

// Agrega los campos de búsqueda a un alimento.
export function preparar(a) {
  return {
    porciones: [],
    alias: '',
    ...a,
    _n: normalizar(a.nombre),
    _a: normalizar(`${a.marca || ''} ${a.alias || ''}`)
  };
}

export const ALIMENTOS = ALIMENTOS_BASE.map(([id, nombre, unidad, kcal, p, c, g, porciones, alias, categoria]) =>
  preparar({ id, nombre, unidad, kcal, p, c, g, porciones: parsePorciones(porciones), alias, categoria, origen: 'base' })
);
export const POR_ID = Object.fromEntries(ALIMENTOS.map((a) => [a.id, a]));

export const POPULARES = [
  'marraqueta', 'palta', 'huevo', 'cafe_leche', 'completo_italiano', 'pechuga_plancha',
  'arroz_cocido', 'ensalada_chilena', 'platano', 'te', 'queso_gauda', 'yogur_batido'
].map((id) => POR_ID[id]).filter(Boolean);

// ── Productos de Open Food Facts (archivo opcional generado con "npm run importar:off") ──
let promesaOff = null;
export function cargarOff() {
  if (!promesaOff) {
    promesaOff = fetch('/off-chile.json')
      .then((r) => (r.ok ? r.json() : []))
      .then((filas) =>
        filas.map(([code, nombre, marca, unidad, kcal, p, c, g, porcion]) =>
          preparar({
            id: `off_${code}`,
            codigo: code,
            nombre,
            marca,
            unidad,
            kcal, p, c, g,
            porciones: porcion ? [{ label: '1 porción', cant: porcion }] : [],
            origen: 'off'
          })
        )
      )
      .catch(() => []);
  }
  return promesaOff;
}

// ── Buscador tolerante a errores sobre una lista de alimentos ──
const VACIAS = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'con', 'sin', 'y', 'en', 'al', 'a', 'un', 'una', 'para', 'por']);

export function crearBuscador(lista) {
  const fuse = new Fuse(lista, {
    keys: [
      { name: '_n', weight: 0.7 },
      { name: '_a', weight: 0.3 }
    ],
    threshold: 0.38,
    ignoreLocation: true,
    includeScore: true,
    minMatchCharLength: 2
  });
  const textos = lista.map((a) => ` ${a._n} ${a._a} `);
  // Orden de preferencia ante empate: propios > base chilena > supermercado (OFF)
  const rango = { propio: 0, base: 1, off: 2 };

  return (texto, max = 40) => {
    const q = normalizar(texto);
    if (q.length < 2) return [];
    let palabras = q.split(/\s+/).filter((w) => w && !VACIAS.has(w));
    if (!palabras.length) palabras = q.split(/\s+/).filter(Boolean);

    // Las palabras poco comunes (ej. "frac") pesan más que las comunes (ej. "galletas").
    const N = lista.length || 1;
    const pesos = palabras.map((w) => {
      let df = 0;
      for (const t of textos) if (t.includes(w)) df++;
      return { w, df, peso: Math.log((N + 1) / (df + 1)) + 0.1 };
    });

    const puntuados = [];
    textos.forEach((t, i) => {
      let puntaje = 0, coinciden = 0;
      for (const { w, peso } of pesos) {
        if (t.includes(w)) {
          coinciden++;
          // coincidencia al inicio de una palabra vale un poco más
          puntaje += t.includes(` ${w}`) ? peso * 1.2 : peso;
        }
      }
      if (!coinciden) return;
      if (coinciden < palabras.length && !pesos.some((p) => p.w.length >= 3 && t.includes(p.w))) return;
      puntuados.push({ a: lista[i], puntaje, todas: coinciden === palabras.length });
    });

    puntuados.sort((x, y) =>
      (y.todas ? 1 : 0) - (x.todas ? 1 : 0) ||
      y.puntaje - x.puntaje ||
      (rango[x.a.origen] ?? 3) - (rango[y.a.origen] ?? 3) ||
      (y.a._n.startsWith(q) ? 1 : 0) - (x.a._n.startsWith(q) ? 1 : 0) ||
      x.a._n.length - y.a._n.length
    );
    const exactos = puntuados.map((x) => x.a);

    // Tolerancia a errores de tipeo ("maraketa"): si hay pocas coincidencias, sumamos parecidos.
    const hayCompletos = puntuados.some((x) => x.todas);
    const tope = hayCompletos ? 0.3 : Infinity;
    const difusos = fuse.search(q, { limit: max }).filter((r) => r.score <= tope).map((r) => r.item);
    const vistos = new Set();
    return [...exactos.filter((_, i) => hayCompletos ? puntuados[i].todas || i < 8 : true), ...difusos]
      .filter((a) => !vistos.has(a.id) && vistos.add(a.id))
      .slice(0, max);
  };
}

// Une base + propios + OFF. Un alimento corregido por el usuario reemplaza al original.
export function unirListas(propios, off) {
  const reemplazados = new Set(propios.map((p) => p.basadoEn).filter(Boolean));
  return [...propios, ...ALIMENTOS.filter((a) => !reemplazados.has(a.id)), ...off];
}

// Copia compacta de un alimento para guardar en recientes/favoritos.
export function instantanea(a) {
  const { id, nombre, marca = '', unidad, kcal, p, c, g, porciones = [], origen = 'base' } = a;
  return { id, nombre, marca, unidad, kcal, p, c, g, porciones, origen };
}

// Opciones de unidad para el selector: unidad base + porciones comunes.
export function opcionesUnidad(alimento) {
  const ops = [{ label: alimento.unidad, base: 1, esBase: true }];
  if (alimento.unidad === 'ml') ops.push({ label: 'g', base: 1, esBase: true, aprox: true });
  if (alimento.unidad === 'g' && alimento.liquido) ops.push({ label: 'ml', base: 1, esBase: true, aprox: true });
  for (const p of alimento.porciones || []) ops.push({ label: p.label, base: p.cant, esBase: false });
  return ops;
}

export function nutrientes(alimento, cantidadBase) {
  const f = (cantidadBase || 0) / 100;
  return {
    kcal: Math.round(alimento.kcal * f),
    p: Math.round(alimento.p * f * 10) / 10,
    c: Math.round(alimento.c * f * 10) / 10,
    g: Math.round(alimento.g * f * 10) / 10
  };
}

export function textoOrigen(a) {
  if (a.origen === 'propio') return a.tipo === 'receta' ? 'Mi receta' : 'Mío';
  if (a.origen === 'off') return 'Supermercado';
  return '';
}
