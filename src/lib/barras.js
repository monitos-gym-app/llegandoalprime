import { preparar } from './alimentos';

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
    const campos = 'product_name,product_name_es,brands,nutriments,serving_quantity,quantity,product_quantity_unit';
    const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=${campos}`);
    if (r.status === 404) return { noEncontrado: true, codigo: code };
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const d = await r.json();
    if (!d.product || d.status === 0) return { noEncontrado: true, codigo: code };

    const p = d.product;
    const nombre = (p.product_name_es || p.product_name || '').trim();
    const marca = (p.brands || '').split(',')[0].trim();
    const n = p.nutriments || {};
    let kcal = Number(n['energy-kcal_100g']);
    if (!Number.isFinite(kcal) && Number.isFinite(Number(n.energy_100g))) kcal = Number(n.energy_100g) / 4.184;
    if (!nombre || !Number.isFinite(kcal)) return { incompleto: { nombre, marca, codigo: code } };

    const texto = `${p.product_quantity_unit || ''} ${p.quantity || ''}`.toLowerCase();
    const unidad = /\bml\b|\bcc\b|\d\s*l\b|litro/.test(texto) ? 'ml' : 'g';
    const r1 = (x) => Math.round((Number(x) || 0) * 10) / 10;
    const porcion = Number(p.serving_quantity);
    return {
      alimento: preparar({
        id: `off_${code}`,
        codigo: code,
        nombre,
        marca,
        unidad,
        kcal: Math.round(kcal),
        p: r1(n.proteins_100g),
        c: r1(n.carbohydrates_100g),
        g: r1(n.fat_100g),
        porciones: porcion > 0 && porcion < 2000 ? [{ label: '1 porción', cant: Math.round(porcion) }] : [],
        origen: 'off'
      })
    };
  } catch {
    return { error: true, codigo: code };
  }
}
