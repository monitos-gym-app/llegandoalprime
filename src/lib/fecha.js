// Fechas en hora local (Chile), como texto "AAAA-MM-DD".
const dos = (n) => String(n).padStart(2, '0');

export function claveDeFecha(d) {
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
}

export function hoyClave() {
  return claveDeFecha(new Date());
}

export function fechaDeClave(clave) {
  const [a, m, d] = clave.split('-').map(Number);
  return new Date(a, m - 1, d, 12);
}

export function sumarDias(clave, n) {
  const d = fechaDeClave(clave);
  d.setDate(d.getDate() + n);
  return claveDeFecha(d);
}

export function textoDia(clave) {
  const hoy = hoyClave();
  if (clave === hoy) return 'Hoy';
  if (clave === sumarDias(hoy, -1)) return 'Ayer';
  if (clave === sumarDias(hoy, 1)) return 'Mañana';
  const t = fechaDeClave(clave).toLocaleDateString('es-CL', {
    weekday: 'long',
    day: 'numeric',
    month: 'short'
  });
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export const COMIDAS = [
  { id: 'desayuno', label: 'Desayuno', emoji: '☀️' },
  { id: 'almuerzo', label: 'Almuerzo', emoji: '🍲' },
  { id: 'once', label: 'Once', emoji: '☕' },
  { id: 'cena', label: 'Cena', emoji: '🌙' },
  { id: 'snacks', label: 'Snacks', emoji: '🍎' }
];

// Sugiere la comida según la hora.
export function comidaSegunHora(d = new Date()) {
  const h = d.getHours() + d.getMinutes() / 60;
  if (h >= 5 && h < 11) return 'desayuno';
  if (h >= 11 && h < 16) return 'almuerzo';
  if (h >= 16 && h < 19.5) return 'once';
  if (h >= 19.5 && h < 23.5) return 'cena';
  return 'snacks';
}
