// Cálculo de gasto calórico (Mifflin-St Jeor) y meta diaria segura.

export const ACTIVIDADES = [
  { id: 'sedentario', label: 'Sedentaria', desc: 'Trabajo sentado, casi sin ejercicio', factor: 1.2 },
  { id: 'ligera', label: 'Ligera', desc: 'Ejercicio 1–3 días por semana', factor: 1.375 },
  { id: 'moderada', label: 'Moderada', desc: 'Ejercicio 3–5 días por semana', factor: 1.55 },
  { id: 'alta', label: 'Alta', desc: 'Ejercicio intenso 6–7 días', factor: 1.725 },
  { id: 'muy_alta', label: 'Muy alta', desc: 'Trabajo físico + entrenamiento diario', factor: 1.9 }
];

export const MODOS = [
  { id: 'deficit', label: 'Bajar', desc: 'Déficit' },
  { id: 'mantener', label: 'Mantener', desc: 'Mantención' },
  { id: 'superavit', label: 'Subir', desc: 'Superávit' }
];

export const RITMOS = [
  { valor: 250, label: 'Suave', desc: '±250 kcal/día' },
  { valor: 500, label: 'Moderado', desc: '±500 kcal/día' }
];

// Pisos conservadores: la app nunca propone una meta bajo esto.
const PISO_POR_SEXO = { mujer: 1200, hombre: 1500 };

export function tmb({ sexo, peso, estatura, edad }) {
  const base = 10 * peso + 6.25 * estatura - 5 * edad;
  return sexo === 'hombre' ? base + 5 : base - 161;
}

export function perfilValido(p) {
  return (
    p &&
    (p.sexo === 'mujer' || p.sexo === 'hombre') &&
    p.edad >= 18 && p.edad <= 100 &&
    p.peso >= 30 && p.peso <= 300 &&
    p.estatura >= 120 && p.estatura <= 230 &&
    ACTIVIDADES.some((a) => a.id === p.actividad)
  );
}

export function calcularMeta(perfil, objetivo) {
  if (!perfilValido(perfil)) return null;
  const metabolismo = tmb(perfil);
  const factor = ACTIVIDADES.find((a) => a.id === perfil.actividad).factor;
  const gasto = metabolismo * factor;

  const ritmo = Math.min(Math.abs(objetivo?.ritmo || 0), 500); // nunca más de 500
  let delta = 0;
  if (objetivo?.modo === 'deficit') delta = -ritmo;
  if (objetivo?.modo === 'superavit') delta = ritmo;

  const propuesta = gasto + delta;
  const piso = Math.max(PISO_POR_SEXO[perfil.sexo], Math.round(metabolismo));
  const meta = objetivo?.modo === 'deficit' ? Math.max(propuesta, piso) : propuesta;
  const metaRedondeada = Math.round(meta / 10) * 10;

  // Macros de referencia: proteína 1,6 g/kg, grasa 27 % de las kcal, resto carbohidratos.
  const proteina = Math.round(perfil.peso * 1.6);
  const grasa = Math.round((metaRedondeada * 0.27) / 9);
  const carbos = Math.max(0, Math.round((metaRedondeada - proteina * 4 - grasa * 9) / 4));

  return {
    tmb: Math.round(metabolismo),
    gasto: Math.round(gasto),
    meta: metaRedondeada,
    ajustada: objetivo?.modo === 'deficit' && propuesta < piso,
    piso,
    macros: { p: proteina, c: carbos, g: grasa }
  };
}
