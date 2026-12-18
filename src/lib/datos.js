import {
  doc, collection, onSnapshot, setDoc, getDoc, deleteDoc, arrayUnion, serverTimestamp
} from 'firebase/firestore';
import { db } from '../firebase';

// Estructura en Firestore:
//   users/{uid}                     → perfil, objetivo, meta, favoritos y recientes
//   users/{uid}/dias/{AAAA-MM-DD}   → { items: [...], metaKcal } (la meta de ESE día queda guardada)
//   users/{uid}/alimentos/{id}      → alimentos y recetas propias

export function escucharUsuario(uid, cb) {
  return onSnapshot(doc(db, 'users', uid), (s) => cb(s.exists() ? s.data() : {}), () => cb({}));
}

export function guardarUsuario(uid, datos) {
  return setDoc(doc(db, 'users', uid), { ...datos, actualizado: serverTimestamp() }, { merge: true });
}

export function escucharDia(uid, clave, cb) {
  return onSnapshot(
    doc(db, 'users', uid, 'dias', clave),
    (s) => cb(s.exists() ? s.data() : { items: [] }),
    () => cb({ items: [] })
  );
}

export async function leerDia(uid, clave) {
  try {
    const s = await getDoc(doc(db, 'users', uid, 'dias', clave));
    return s.exists() ? s.data() : { items: [] };
  } catch {
    return { items: [] };
  }
}

export function agregarItems(uid, clave, items, metaKcal) {
  return setDoc(
    doc(db, 'users', uid, 'dias', clave),
    { items: arrayUnion(...items), metaKcal, actualizado: serverTimestamp() },
    { merge: true }
  );
}

export function reemplazarItems(uid, clave, items) {
  return setDoc(
    doc(db, 'users', uid, 'dias', clave),
    { items, actualizado: serverTimestamp() },
    { merge: true }
  );
}

// ── Alimentos propios ──
export function escucharPropios(uid, cb) {
  return onSnapshot(
    collection(db, 'users', uid, 'alimentos'),
    (s) => cb(s.docs.map((d) => ({ ...d.data(), id: d.id }))),
    () => cb([])
  );
}

export function guardarPropio(uid, alimento) {
  const { id, _n, _a, ...resto } = alimento;
  return setDoc(doc(db, 'users', uid, 'alimentos', id), { ...resto, actualizado: serverTimestamp() });
}

export function eliminarPropio(uid, id) {
  return deleteDoc(doc(db, 'users', uid, 'alimentos', id));
}
