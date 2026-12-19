// Lógica de la mascota: elige estado y mensaje según objetivo, progreso del día y hora.
// Regla de oro: nunca culpar ni juzgar. Comer muy poco tampoco se celebra.

const M = {
  durmiendoNoche: [
    'Zzz… mañana le damos de nuevo 😴',
    'Ya es tarde, a descansar. Dormir bien también es parte del prime.',
    'Zzz… soñando con una marraqueta calentita.'
  ],
  futuro: ['Ese día todavía no llega. Yo me quedo durmiendo mientras tanto 😴'],
  pasado: [
    (d) => `Ese día sumaste ${d.kcal} de ${d.meta} kcal.`,
    (d) => `Resumen de ese día: ${d.kcal} kcal de ${d.meta}. ¡Cada registro cuenta!`
  ],
  pasadoVacio: ['Ese día no hay nada anotado. ¡Filo, lo importante es hoy!'],
  manana: [
    '¡Buenos días! ¿Partimos con el desayuno? ☀️',
    '¡Wena! Arranquemos el día. ¿Qué tomaste al desayuno?',
    'Buen día. Anotar desde temprano hace todo más fácil 😉'
  ],
  sinNadaTarde: [
    '¿Se te olvidó anotar o te saltaste comidas? Sin drama, aquí te espero.',
    'Pucha, todavía no hay nada anotado. ¿Comiste algo? Tu cuerpo necesita combustible.',
    'Ey, el día va avanzando y no hay registros. ¿Hacemos memoria juntos?'
  ],
  enCamino: [
    (d) => `Vas bien. Te quedan ${d.resto} kcal pa'l resto del día.`,
    (d) => `¡Buena! Llevas ${d.kcal} kcal, te quedan ${d.resto}.`,
    (d) => `Todo en orden. Quedan ${d.resto} kcal, úsalas en algo rico 😋`
  ],
  enCaminoSubir: [
    (d) => `Vas sumando. Te faltan ${d.resto} kcal, ¡a darle!`,
    (d) => `Pa' crecer hay que comer: te quedan ${d.resto} kcal 💪`,
    (d) => `Buen ritmo. ${d.resto} kcal más y llegamos.`
  ],
  proteina: [
    '¡Proteína al día! Esos músculos te lo agradecen 💪',
    'Cumpliste la proteína. ¡Así se hace, crack!'
  ],
  metaJusta: [
    '¡La clavaste! Justo en la meta 🎯',
    '¡Meta cumplida! Eso es constancia, cachai 🙌',
    '¡Bacán! Día redondito.'
  ],
  metaSubir: [
    '¡Meta cumplida! Vamos creciendo 💪',
    '¡Eso! Llegaste a tus calorías. El prime se construye así.'
  ],
  casiMeta: [
    (d) => `¡Ya casi! Te quedan ${d.resto} kcal pa'l resto del día.`,
    (d) => `Vas llegando a la meta: quedan ${d.resto} kcal. Elige algo que te llene 😉`
  ],
  cercaArriba: [
    'Quedaste cerquita de la meta. ¡Bien igual! 👌',
    'Un poquito arriba, nada grave. Vamos bien.'
  ],
  pasadoHarto: [
    'Hoy se pasó un poco… ¡filo! Un día no define nada. Mañana seguimos.',
    'Pasó el día con ganas, ¿o no? Tranqui, lo que cuenta es la semana.',
    'Hoy hubo carrete de calorías 😅 Mañana volvemos al ritmo, sin culpa.'
  ],
  pocoBajar: [
    'Ojo: comiste bastante poco hoy. Comer muy poco tampoco ayuda, date algo nutritivo.',
    'Hoy quedaste muy bajo. Pa\' bajar bien hay que comer suficiente, ¿una oncecita?'
  ],
  pocoSubir: [
    '¡Te falta comida! Pa\' subir hay que comer: ¿una once reforzada?',
    'Vamos cortos hoy. Un batido o un pan con palta ayudan harto 😉'
  ],
  pasadoSubir: [
    'Te pasaste harto, pero tranqui: lo importante es la constancia.',
    'Día abundante. Mañana apuntamos más cerca de la meta 👍'
  ]
};

// Elige una frase estable para el día (no cambia en cada recarga), con opción de rotarla al tocar al monito.
function elegir(lista, semilla, giro, datos) {
  let h = 0;
  for (const ch of semilla) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const item = lista[(h + giro) % lista.length];
  return typeof item === 'function' ? item(datos) : item;
}

export function estadoMascota({ modo = 'mantener', kcal = 0, meta, proteina = 0, metaProteina, items = 0, cuando = 'hoy', fecha = '', ahora = new Date(), giro = 0 }) {
  const hora = ahora.getHours() + ahora.getMinutes() / 60;
  const resto = Math.max(0, Math.round(meta - kcal));
  const pct = meta > 0 ? kcal / meta : 0;
  const d = { kcal: Math.round(kcal), meta, resto };
  const r = (estado, clave) => ({ estado, mensaje: elegir(M[clave], `${fecha}-${clave}`, giro, d) });

  if (cuando === 'futuro') return r('durmiendo', 'futuro');
  if (cuando === 'pasado') {
    if (!items) return r('neutral', 'pasadoVacio');
    if (modo === 'superavit') {
      if (pct >= 0.95 && pct <= 1.15) return r('celebrando', 'metaSubir');
      return r(pct < 0.8 ? 'neutral' : 'feliz', 'pasado');
    }
    if (pct >= 0.9 && pct <= 1.05) return r('celebrando', 'metaJusta');
    return r(pct > 1.15 ? 'neutral' : 'feliz', 'pasado');
  }

  // Hoy
  const noche = hora >= 23.5 || hora < 5;
  const tarde = hora >= 20;
  if (!items) {
    if (noche) return r('durmiendo', 'durmiendoNoche');
    if (hora < 12) return r('neutral', 'manana');
    return r('preocupado', 'sinNadaTarde');
  }

  if (modo === 'superavit') {
    if (pct >= 0.95 && pct <= 1.15) return r('celebrando', 'metaSubir');
    if (pct > 1.15) return r('neutral', 'pasadoSubir');
    if (tarde && pct < 0.8) return r('preocupado', 'pocoSubir');
    if (noche) return r('durmiendo', 'durmiendoNoche');
    if (metaProteina && proteina >= metaProteina) return r('orgulloso', 'proteina');
    return r('feliz', 'enCaminoSubir');
  }

  // Déficit o mantención
  if (pct > 1.15) return r('neutral', 'pasadoHarto');
  if (pct > 1.05) return r('neutral', 'cercaArriba');
  if (pct >= 0.9) return hora >= 19 ? r('celebrando', 'metaJusta') : r('feliz', 'casiMeta');
  if (tarde && pct < (modo === 'deficit' ? 0.6 : 0.7)) return r('preocupado', 'pocoBajar');
  if (noche) return r('durmiendo', 'durmiendoNoche');
  if (metaProteina && proteina >= metaProteina) return r('orgulloso', 'proteina');
  return r('feliz', 'enCamino');
}
