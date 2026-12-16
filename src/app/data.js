// Acesso ao Firestore e estado compartilhado da área do profissional.
import { doc, getDoc, writeBatch, updateDoc, deleteDoc, collection, query, orderBy, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { db, auth } from '../shared/firebase.js';
import { DEFAULT_FORM, clone } from '../shared/questions.js';
import { validSlug } from '../shared/util.js';

export const state = { user: null, profile: null, fichas: null, fichasErr: null, listeners: new Set() };
export const notify = () => state.listeners.forEach(f => f());

// O perfil (página pública e perguntas, sem dados de clientes) fica guardado no aparelho
// para a área abrir na hora; a versão do servidor chega logo depois.
const CACHE = uid => `am-perfil-${uid}`;
export function cachedProfile(uid) {
  try { return JSON.parse(localStorage.getItem(CACHE(uid)) || 'null'); } catch { return null; }
}
function remember(uid) {
  try {
    if (!state.profile) return localStorage.removeItem(CACHE(uid));
    const { createdAt, updatedAt, ...p } = state.profile;
    localStorage.setItem(CACHE(uid), JSON.stringify(p));
  } catch { /* sem espaço ou modo privado */ }
}
export const forgetProfile = uid => { try { localStorage.removeItem(CACHE(uid)); } catch { /* */ } };

export async function loadProfile(uid) {
  const s = await getDoc(doc(db, 'profiles', uid));
  state.profile = s.exists() ? s.data() : null;
  remember(uid);
  return state.profile;
}

// 'livre' | 'seu' | 'ocupado' | 'invalido'
export async function slugStatus(slug) {
  if (!validSlug(slug)) return 'invalido';
  const s = await getDoc(doc(db, 'slugs', slug));
  if (!s.exists()) return 'livre';
  return s.data().uid === auth.currentUser?.uid ? 'seu' : 'ocupado';
}

export async function createProfile({ marca, slug, nome = '', artigo = 'a' }) {
  const uid = auth.currentUser.uid;
  const b = writeBatch(db);
  const p = {
    slug, marca, nome, artigo, cidade: '', especialidades: [], bio: '', whatsapp: '', instagram: '',
    palette: 'eucalipto', form: clone(DEFAULT_FORM), createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  };
  b.set(doc(db, 'slugs', slug), { uid });
  b.set(doc(db, 'profiles', uid), p);
  await b.commit();
  state.profile = { ...p, createdAt: new Date(), updatedAt: new Date() };
  remember(uid);
  return state.profile;
}

export async function saveProfile(patch) {
  const uid = auth.currentUser.uid;
  await updateDoc(doc(db, 'profiles', uid), { ...patch, updatedAt: serverTimestamp() });
  Object.assign(state.profile, patch);
  remember(uid);
  notify();
}

export async function changeSlug(slug) {
  const uid = auth.currentUser.uid, old = state.profile.slug;
  if (slug === old) return;
  const b = writeBatch(db);
  b.set(doc(db, 'slugs', slug), { uid });
  b.update(doc(db, 'profiles', uid), { slug, updatedAt: serverTimestamp() });
  b.delete(doc(db, 'slugs', old));
  await b.commit();
  state.profile.slug = slug;
  remember(uid);
  notify();
}

let unsub = null;
export function watchFichas(uid) {
  unsub?.();
  state.fichas = null; state.fichasErr = null;
  unsub = onSnapshot(query(collection(db, 'profiles', uid, 'fichas'), orderBy('createdAt', 'desc')),
    snap => { state.fichas = snap.docs.map(d => ({ id: d.id, ...d.data() })); notify(); },
    err => { console.error(err); state.fichasErr = err; notify(); });
}
export function stopWatching() { unsub?.(); unsub = null; state.fichas = null; }

export const updateFicha = (id, patch) => updateDoc(doc(db, 'profiles', auth.currentUser.uid, 'fichas', id), { ...patch, updatedAt: serverTimestamp() });
export const removeFicha = id => deleteDoc(doc(db, 'profiles', auth.currentUser.uid, 'fichas', id));
