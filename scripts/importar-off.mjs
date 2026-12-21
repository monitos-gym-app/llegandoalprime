// Descarga productos vendidos en Chile desde Open Food Facts y genera public/off-chile.json
// Uso:  npm run importar:off              (hasta 5.000 productos)
//       npm run importar:off -- 5000 12   (fuerza a partir desde la página 12)
// Si se corta, la siguiente ejecución sigue sola desde donde quedó (guardado en public/off-progreso.json).
// Cada ejecución SUMA productos a los que ya tenías (no borra lo anterior).
//
// Datos: Open Food Facts (https://world.openfoodfacts.org), licencia ODbL. La app muestra la fuente.
// Open Food Facts limita las búsquedas a ~10 por minuto, por eso el script espera entre páginas.

import { writeFile, mkdir, readFile } from 'node:fs/promises';

const MAXIMO = Number(process.argv[2]) || 5000;
const PROGRESO = 'public/off-progreso.json';
let DESDE = Number(process.argv[3]) || 0;
if (!DESDE) {
  // Sin página indicada: seguimos donde quedó la última vez (útil para la importación automática).
  try { DESDE = (JSON.parse(await readFile(PROGRESO, 'utf8')).siguiente) || 1; } catch { DESDE = 1; }
}
const POR_PAGINA = 100;
const ESPERA_MS = 7000;
const CAMPOS = [
  'code', 'product_name', 'product_name_es', 'brands', 'nutriments',
  'serving_quantity', 'quantity', 'product_quantity_unit', 'nutrition_data_per'
].join(',');
const AGENTE = 'llegandoalprime/0.2 (app personal de registro de comidas)';

const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const r1 = (x) => Math.round(x * 10) / 10;
const limpio = (t) => (t || '').replace(/\s+/g, ' ').trim();

// Dos rutas de Open Food Facts: si una está saturada (HTTP 503), probamos la otra.
const FUENTES = [
  {
    nombre: 'API v2',
    url: (n) => `https://world.openfoodfacts.org/api/v2/search?countries_tags_en=chile&fields=${CAMPOS}` +
      `&page_size=${POR_PAGINA}&page=${n}`,
    lista: (d) => d.products || []
  },
  {
    // Página de país (otra ruta del servidor, suele responder cuando la búsqueda está saturada)
    nombre: 'página Chile',
    url: (n) => `https://world.openfoodfacts.org/country/chile/${n}.json?page_size=${POR_PAGINA}&fields=${CAMPOS}`,
    lista: (d) => d.products || []
  }
];

async function pagina(n) {
  for (let intento = 1; intento <= 8; intento++) {
    const fuente = FUENTES[(intento - 1) % FUENTES.length];
    try {
      const r = await fetch(fuente.url(n), { headers: { 'User-Agent': AGENTE, Accept: 'application/json' } });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return fuente.lista(await r.json());
    } catch (e) {
      const espera = Math.min(10000 * intento, 45000);
      console.log(`  ⚠️  Página ${n} (${fuente.nombre}): ${e.message}. Reintento en ${espera / 1000} s…`);
      await dormir(espera);
    }
  }
  throw new Error('Open Food Facts no responde en este momento.');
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
try {
  const previos = JSON.parse(await readFile('public/off-chile.json', 'utf8'));
  for (const fila of previos) productos.set(fila[0], fila);
  if (productos.size) console.log(`Ya tenías ${productos.size} productos: los nuevos se suman.`);
} catch {}
const paginas = Math.ceil(MAXIMO / POR_PAGINA);
if (DESDE > paginas) DESDE = 1;
let ultimaPagina = DESDE - 1;
let completo = false;
// Tiempo máximo por ejecución (la tarea automática de GitHub corta a los 35 min): paramos antes y guardamos.
const LIMITE_MS = (Number(process.env.MAX_MINUTOS) || 25) * 60000;
const inicio = Date.now();
async function guardar() {
  await mkdir('public', { recursive: true });
  await writeFile('public/off-chile.json', JSON.stringify([...productos.values()]));
  await writeFile(PROGRESO, JSON.stringify({ siguiente: completo ? 1 : ultimaPagina + 1, productos: productos.size }));
}
console.log(`Descargando hasta ${MAXIMO} productos de Chile desde Open Food Facts (~${Math.ceil((paginas * ESPERA_MS) / 60000)} min)…\n`);

for (let n = DESDE; n <= paginas; n++) {
  let lista;
  try {
    lista = await pagina(n);
  } catch (e) {
    console.log(`\n❌ ${e.message}`);
    if (!productos.size) {
      console.log('   No se descargó nada. Prueba de nuevo más tarde (a veces el servidor está saturado).');
      process.exit(1);
    }
    console.log('   Guardo lo que alcancé a descargar.');
    console.log('   La próxima vez que lo ejecutes, seguirá desde esta página.');
    break;
  }
  for (const prod of lista) {
    const fila = convertir(prod);
    if (fila && !productos.has(fila[0])) productos.set(fila[0], fila);
  }
  ultimaPagina = n;
  console.log(`  Página ${n}/${paginas}: ${productos.size} productos válidos`);
  await guardar(); // guardamos en cada página: si se corta, no se pierde nada
  if (Date.now() - inicio > LIMITE_MS) {
    console.log('\n⏱️  Se acabó el tiempo de esta ejecución. La próxima sigue desde aquí.');
    break;
  }
  if (lista.length < POR_PAGINA || n === paginas) { completo = true; break; }
  if (n < paginas) await dormir(ESPERA_MS);
}

// Si se recorrió todo, la próxima vez parte de nuevo (para actualizar); si no, continúa donde quedó.
await guardar();
console.log(`\n✅ Listo: ${productos.size} productos guardados en public/off-chile.json`);
console.log('   Ahora ejecuta "npm run deploy" para publicarlos.');
