import { preparar } from './alimentos';

const CAMPOS = 'code,product_name,product_name_es,brands,nutriments,serving_quantity,quantity,product_quantity_unit';

// Convierte un producto de Open Food Facts en un alimento de la app (null si no tiene calorías).
export function productoAAlimento(p, codigo = p.code) {
  const nombre = (p.product_name_es || p.product_name || '').trim();
  const marca = (p.brands || '').split(',')[0].trim();
  const n = p.nutriments || {};
  let kcal = Number(n['energy-kcal_100g']);
  if (!Number.isFinite(kcal) && Number.isFinite(Number(n.energy_100g))) kcal = Number(n.energy_100g) / 4.184;
  if (!nombre || !codigo || !Number.isFinite(kcal) || kcal < 0 || kcal > 950) return null;
  const texto = `${p.product_quantity_unit || ''} ${p.quantity || ''}`.toLowerCase();
  const unidad = /\bml\b|\bcc\b|\d\s*l\b|litro/.test(texto) ? 'ml' : 'g';
  const r1 = (x) => Math.round((Number(x) || 0) * 10) / 10;
  const porcion = Number(p.serving_quantity);
  return preparar({
    id: `off_${codigo}`,
    codigo: String(codigo),
    nombre: nombre.slice(0, 80),
    marca,
    unidad,
    kcal: Math.round(kcal),
    p: r1(n.proteins_100g),
    c: r1(n.carbohydrates_100g),
    g: r1(n.fat_100g),
    porciones: porcion > 0 && porcion < 2000 ? [{ label: '1 porción', cant: Math.round(porcion) }] : [],
    origen: 'off'
  });
}

// Búsqueda por texto en Open Food Facts (por internet): primero productos de Chile, luego del resto del mundo.
export async function buscarEnOff(texto) {
  const q = encodeURIComponent(texto.trim());
  const base = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${q}&search_simple=1&action=process&json=1&page_size=30&fields=${CAMPOS}`;
  const pedir = async (url) => {
    for (let intento = 0; intento < 2; intento++) {
      try {
        const r = await fetch(url);
        if (r.ok) return ((await r.json()).products || []).map((p) => productoAAlimento(p)).filter(Boolean);
      } catch {}
      await new Promise((res) => setTimeout(res, 1500));
    }
    throw new Error('sin respuesta');
  };
  const chile = await pedir(`${base}&tagtype_0=countries&tag_contains_0=contains&tag_0=chile`);
  if (chile.length >= 8) return chile;
  let mundo = [];
  try { mundo = await pedir(base); } catch {}
  const vistos = new Set(chile.map((a) => a.id));
  return [...chile, ...mundo.filter((a) => !vistos.has(a.id))];
}

// Busca un código de barras: primero en tus alimentos y en la base descargada, después en Open Food Facts.
// Devuelve { alimento } si hay datos nutricionales, { incompleto: {nombre, marca, codigo} } si el producto
// existe pero sin nutrientes, o { noEncontrado: true }.
export async function buscarCodigo(codigo, catalogo) {
  const code = String(codigo).replace(/\D/g, '');
  if (code.length < 6) return { noEncontrado: true };

  const propio = catalogo.propios.find((a) => a.codigo === code);
  if (propio) return { alimento: propio };
  const local = catalogo.porId[`off_${code}`];
  if (local) return { alimento: local };

  try {
    const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=${CAMPOS}`);
    if (r.status === 404) return { noEncontrado: true, codigo: code };
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const d = await r.json();
    if (!d.product || d.status === 0) return { noEncontrado: true, codigo: code };

    const alimento = productoAAlimento(d.product, code);
    if (alimento) return { alimento };
    const p = d.product;
    return {
      incompleto: {
        nombre: (p.product_name_es || p.product_name || '').trim(),
        marca: (p.brands || '').split(',')[0].trim(),
        codigo: code
      }
    };
  } catch {
    return { error: true, codigo: code };
  }
}
