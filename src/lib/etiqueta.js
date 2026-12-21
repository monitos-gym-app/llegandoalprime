// Interpreta el texto leído (OCR) de una tabla nutricional chilena y extrae los valores por 100 g / 100 ml.
// Las etiquetas chilenas suelen tener dos columnas: "100 g" y "1 porción".

const normal = (t) =>
  t.toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/(\d)\s*,\s*(\d)/g, '$1.$2')            // 5,2 → 5.2
    .replace(/(?<=\d)[oO](?=\d|\b)/g, '0')             // 2o → 20 (error típico del OCR)
    .replace(/\bk\s*ca[il1]\b/g, 'kcal')               // kcaI → kcal
    .replace(/(\d)\s*m[il1!|]\b/g, '$1 ml')            // 200 mi / 100 m! → ml
    .replace(/(\d)\s*m[il1!|](?=\W|$)/g, '$1 ml');

function numeros(linea) {
  // Números de la línea, ignorando porcentajes (%VD) y lo que va entre paréntesis como (g) o (mg).
  const sinPorcentajes = linea.replace(/\d+(?:\.\d+)?\s*%/g, ' ');
  return [...sinPorcentajes.matchAll(/(?<![\w.])(\d+(?:\.\d+)?)(?![\w.]*%)/g)].map((m) => Number(m[1]));
}

function buscarLinea(lineas, incluye, excluye) {
  return lineas.find((l) => incluye.test(l) && !(excluye && excluye.test(l)));
}

export function interpretarEtiqueta(texto) {
  const lineas = texto.split(/\r?\n/).map(normal).map((l) => l.trim()).filter(Boolean);
  const todo = lineas.join(' ');

  // Unidad base y porción
  const unidad = /100\s*(ml|cc)\b/.test(todo) ? 'ml' : 'g';
  let porcion = null;
  const lPorcion =
    lineas.find((l) => /porci[o0]n\b(?!es)/.test(l) && /\d/.test(l) && !/porciones/.test(l) && !/100\s*(g|ml|cc)\b/.test(l)) ||
    // si el OCR no leyó "Porción", buscamos "(200 ml)" o "(30 g)" en las primeras líneas
    lineas.slice(0, 5).find((l) => /\(\s*\d+(?:\.\d+)?\s*(g|gr|ml|cc)\s*\)/.test(l) && !/100\s*(g|ml)/.test(l));
  if (lPorcion) {
    const m = [...lPorcion.matchAll(/(\d+(?:\.\d+)?)\s*(g|gr|grs|ml|cc)\b/g)];
    // "1 vaso (200 ml)": preferimos el número con unidad (el de los paréntesis si existe)
    const enParentesis = lPorcion.match(/\(\s*(\d+(?:\.\d+)?)\s*(g|gr|grs|ml|cc)\s*\)/);
    const elegido = enParentesis || m[0];
    if (elegido) porcion = { cant: Number(elegido[1]), unidad: /ml|cc/.test(elegido[2]) ? 'ml' : 'g' };
  }

  // ¿Qué columna va primero? Buscamos un encabezado con "100" y "porción".
  let cienPrimero = true;
  const cab = lineas.find((l) => /100\s*(g|ml|cc)/.test(l) && /porci/.test(l));
  if (cab) cienPrimero = cab.search(/100\s*(g|ml|cc)/) < cab.search(/porci/);

  const elegir = (nums, maximo) => {
    const v = nums.filter((n) => n <= maximo);
    if (!v.length) return null;
    if (v.length === 1) return v[0];
    const [a, b] = v.slice(-2); // las dos últimas columnas
    if (porcion?.cant) {
      const cerca = (x, y) => Math.abs(x - y) <= Math.max(1, y * 0.15);
      if (cerca(b, (a * porcion.cant) / 100)) return a;
      if (cerca(a, (b * porcion.cant) / 100)) return b;
    }
    return cienPrimero ? a : b;
  };

  // Energía: la línea con kcal (si hay kJ y kcal en líneas distintas, preferimos kcal)
  let kcal = null;
  const lKcal = buscarLinea(lineas, /(energ|calor|valor energ).*kcal|kcal.*(energ)|^kcal/) || buscarLinea(lineas, /energ|calor/, /kj/);
  if (lKcal) {
    let nums = numeros(lKcal.replace(/\(\s*[\w.]{1,5}\s*\)/g, ' ').replace(/.*?(energ\w*|calor\w*)/, ''));
    if (/kj/.test(lKcal) && /kcal/.test(lKcal)) {
      // "2030 kJ / 486 kcal": tomamos los números pegados a kcal
      const k = [...lKcal.matchAll(/(\d+(?:\.\d+)?)\s*kcal/g)].map((m) => Number(m[1]));
      if (k.length) nums = k;
    }
    kcal = elegir(nums, 950);
  }

  const lProt = buscarLinea(lineas, /prote/);
  const lGrasa = buscarLinea(lineas, /grasa.*total|total.*grasa|lipidos/) || buscarLinea(lineas, /grasa/, /satur|trans|mono|poli/);
  const lCarb = buscarLinea(lineas, /h\.?\s*de\s*c|hidratos|carbohidr|h\.?\s*c\.?\s*disp/, /azuc/);

  // Quita el nombre y las unidades entre paréntesis, ej. "Proteínas (g)" (el OCR a veces lee "(9)").
  const quitarNombre = (l) => (l ? l.replace(/\(\s*[\w.]{1,5}\s*\)/g, ' ').replace(/^[^\d]*/, ' ') : '');
  const p = lProt ? elegir(numeros(quitarNombre(lProt)), 100) : null;
  const g = lGrasa ? elegir(numeros(quitarNombre(lGrasa)), 100) : null;
  const c = lCarb ? elegir(numeros(quitarNombre(lCarb)), 100) : null;

  if (kcal == null && [p, c, g].every((x) => x != null)) kcal = Math.round(p * 4 + c * 4 + g * 9);

  const encontrados = [kcal, p, c, g].filter((x) => x != null).length;
  return { kcal, p, c, g, porcion, unidad: porcion?.unidad || unidad, encontrados };
}
