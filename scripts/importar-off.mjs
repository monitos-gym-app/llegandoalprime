// Descarga productos vendidos en Chile desde Open Food Facts y genera public/off-chile.json
// Uso:  npm run importar:off            (por defecto, hasta 5.000 productos más escaneados)
//       npm run importar:off -- 10000   (otro máximo)
//
// Datos: Open Food Facts (https://world.openfoodfacts.org), licencia ODbL. La app muestra la fuente.
// Open Food Facts limita las búsquedas a ~10 por minuto, por eso el script espera entre páginas.

import { writeFile, mkdir } from 'node:fs/promises';

const MAXIMO = Number(process.argv[2]) || 5000;
const POR_PAGINA = 100;
const ESPERA_MS = 6500;
const CAMPOS = [
  'code', 'product_name', 'product_name_es', 'brands', 'nutriments',
  'serving_quantity', 'quantity', 'product_quantity_unit', 'nutrition_data_per'
].join(',');
const AGENTE = 'llegandoalprime/0.2 (app personal de registro de comidas)';

const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const r1 = (x) => Math.round(x * 10) / 10;
const limpio = (t) => (t || '').replace(/\s+/g, ' ').trim();

async function pagina(n, intento = 1) {
  const url = `https://world.openfoodfacts.org/api/v2/search?countries_tags=en:chile&fields=${CAMPOS}` +
    `&page_size=${POR_PAGINA}&page=${n}&sort_by=unique_scans_n`;
  try {
    const r = await fetch(url, { headers: { 'User-Agent': AGENTE } });
    if (r.status === 429 || r.status >= 500) throw new Error(`HTTP ${r.status}`);
    if (!r.ok) throw new Error(`HTTP ${r.status} (sin reintento)`);
    return await r.json();
  } catch (e) {
    if (intento >= 5 || String(e.message).includes('sin reintento')) throw e;
    const espera = 15000 * intento;
    console.log(`  ⚠️  Página ${n}: ${e.message}. Reintento en ${espera / 1000} s…`);
    await dormir(espera);
    return pagina(n, intento + 1);
  }
}

function convertir(prod) {
  const nombre = limpio(prod.product_name_es || prod.product_name);
  if (!prod.code || nombre.length < 2) return null;
  const n = prod.nutriments || {};
  const p = Number(n.proteins_100g), c = Number(n.carbohydrates_100g), g = Number(n.fat_100g);
  let kcal = Number(n['energy-kcal_100g']);
  if (!Number.isFinite(kcal) && Number.isFinite(Number(n.energy_100g))) kcal = Number(n.energy_100g) / 4.184;
  if (!Number.isFinite(kcal) && [p, c, g].every(Number.isFinite)) kcal = p * 4 + c * 4 + g * 9;
  if (!Number.isFinite(kcal) || kcal < 0 || kcal > 950) return null;
  if ([p, c, g].some((x) => Number.isFinite(x) && (x < 0 || x > 100))) return null;

  const texto = `${prod.product_quantity_unit || ''} ${prod.quantity || ''} ${prod.nutrition_data_per || ''}`.toLowerCase();
  const unidad = /\bml\b|\bcc\b|\d\s*l\b|litro/.test(texto) ? 'ml' : 'g';
  const marca = limpio((prod.brands || '').split(',')[0]);
  const porcion = Number(prod.serving_quantity);
  return [
    prod.code,
    nombre.slice(0, 80),
    marca.slice(0, 40),
    unidad,
    Math.round(kcal),
    r1(Number.isFinite(p) ? p : 0),
    r1(Number.isFinite(c) ? c : 0),
    r1(Number.isFinite(g) ? g : 0),
    porcion > 0 && porcion < 2000 ? Math.round(porcion) : 0
  ];
}

const productos = new Map();
const paginas = Math.ceil(MAXIMO / POR_PAGINA);
console.log(`Descargando hasta ${MAXIMO} productos de Chile desde Open Food Facts (~${Math.ceil((paginas * ESPERA_MS) / 60000)} min)…\n`);

for (let n = 1; n <= paginas; n++) {
  const datos = await pagina(n);
  const lista = datos.products || [];
  for (const prod of lista) {
    const fila = convertir(prod);
    if (fila && !productos.has(fila[0])) productos.set(fila[0], fila);
  }
  console.log(`  Página ${n}/${paginas}: ${productos.size} productos válidos`);
  if (lista.length < POR_PAGINA) break;
  if (n < paginas) await dormir(ESPERA_MS);
}

await mkdir('public', { recursive: true });
await writeFile('public/off-chile.json', JSON.stringify([...productos.values()]));
console.log(`\n✅ Listo: ${productos.size} productos guardados en public/off-chile.json`);
console.log('   Ahora ejecuta "npm run deploy" para publicarlos.');
