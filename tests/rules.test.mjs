// Testes das regras do Firestore. Rode com: npm run test:rules (usa o emulador).
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, addDoc, collection, getDocs, writeBatch, serverTimestamp } from 'firebase/firestore';

let env;
const PROFILE = (slug = 'espaco-teste') => ({ slug, marca: 'Espaço Teste', nome: 'Ana', artigo: 'a', palette: 'eucalipto', createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
const FICHA = (extra = {}) => ({
  nome: 'Cliente Teste', nascimento: '1970-01-01', telefone: '48999999999',
  answers: [{ id: 'saude', s: 'Saúde', items: [] }], alertas: ['Hipertensão'],
  consent: { aceito: true, texto: 'Autorizo', em: serverTimestamp() }, status: 'nova', createdAt: serverTimestamp(), ...extra,
});

before(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-anamnese', firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 } });
});
after(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async c => {
    const db = c.firestore();
    await setDoc(doc(db, 'slugs/espaco-teste'), { uid: 'pro' });
    await setDoc(doc(db, 'profiles/pro'), PROFILE());
    await setDoc(doc(db, 'profiles/pro/fichas/f1'), { ...FICHA(), status: 'nova' });
  });
});

const anon = () => env.unauthenticatedContext().firestore();
const as = uid => env.authenticatedContext(uid).firestore();

test('página pública: qualquer pessoa lê perfil e slug, mas não lista perfis', async () => {
  await assertSucceeds(getDoc(doc(anon(), 'profiles/pro')));
  await assertSucceeds(getDoc(doc(anon(), 'slugs/espaco-teste')));
  await assertFails(getDocs(collection(anon(), 'profiles')));
});

test('cliente sem login envia ficha válida', async () => {
  await assertSucceeds(addDoc(collection(anon(), 'profiles/pro/fichas'), FICHA()));
});

test('ficha inválida é recusada', async () => {
  const c = collection(anon(), 'profiles/pro/fichas');
  await assertFails(addDoc(c, FICHA({ status: 'atendida' })));
  await assertFails(addDoc(c, FICHA({ consent: { aceito: false } })));
  await assertFails(addDoc(c, FICHA({ nome: '' })));
  await assertFails(addDoc(c, FICHA({ notas: 'x' })));
  await assertFails(addDoc(c, FICHA({ createdAt: new Date(2000, 0, 1) })));
  await assertFails(addDoc(collection(anon(), 'profiles/ninguem/fichas'), FICHA()));
});

test('dados de saúde: só o dono lê, lista e apaga', async () => {
  await assertFails(getDoc(doc(anon(), 'profiles/pro/fichas/f1')));
  await assertFails(getDocs(collection(anon(), 'profiles/pro/fichas')));
  await assertFails(getDoc(doc(as('outro'), 'profiles/pro/fichas/f1')));
  await assertFails(getDocs(collection(as('outro'), 'profiles/pro/fichas')));
  await assertFails(deleteDoc(doc(as('outro'), 'profiles/pro/fichas/f1')));
  await assertSucceeds(getDocs(collection(as('pro'), 'profiles/pro/fichas')));
  await assertSucceeds(deleteDoc(doc(as('pro'), 'profiles/pro/fichas/f1')));
});

test('dono só muda status e anotações', async () => {
  const f = doc(as('pro'), 'profiles/pro/fichas/f1');
  await assertSucceeds(updateDoc(f, { status: 'agendada', notas: 'Ok', updatedAt: serverTimestamp() }));
  await assertFails(updateDoc(f, { status: 'qualquer' }));
  await assertFails(updateDoc(f, { nome: 'Outro' }));
  await assertFails(updateDoc(doc(anon(), 'profiles/pro/fichas/f1'), { status: 'atendida' }));
});

test('criar conta: reserva endereço e cria perfil juntos', async () => {
  const db = as('nova');
  const b = writeBatch(db);
  b.set(doc(db, 'slugs/novo-espaco'), { uid: 'nova' });
  b.set(doc(db, 'profiles/nova'), PROFILE('novo-espaco'));
  await assertSucceeds(b.commit());
});

test('não dá para pegar endereço ou perfil de outra pessoa', async () => {
  const db = as('intrusa');
  await assertFails(setDoc(doc(db, 'slugs/espaco-teste'), { uid: 'intrusa' }));
  await assertFails(setDoc(doc(db, 'slugs/x-y-z'), { uid: 'pro' }));
  await assertFails(setDoc(doc(db, 'profiles/intrusa'), PROFILE('espaco-teste')));
  await assertFails(updateDoc(doc(db, 'profiles/pro'), { marca: 'Hack' }));
  await assertFails(deleteDoc(doc(db, 'slugs/espaco-teste')));
  await assertFails(setDoc(doc(db, 'slugs/AB'), { uid: 'intrusa' }));
});

test('trocar endereço: novo slug + perfil + apaga antigo', async () => {
  const db = as('pro');
  const b = writeBatch(db);
  b.set(doc(db, 'slugs/espaco-novo'), { uid: 'pro' });
  b.update(doc(db, 'profiles/pro'), { slug: 'espaco-novo', updatedAt: serverTimestamp() });
  b.delete(doc(db, 'slugs/espaco-teste'));
  await assertSucceeds(b.commit());
});

test('perfil rejeita campos extras', async () => {
  await assertFails(updateDoc(doc(as('pro'), 'profiles/pro'), { admin: true }));
  await assertSucceeds(updateDoc(doc(as('pro'), 'profiles/pro'), { bio: 'Olá', cidade: 'Floripa', updatedAt: serverTimestamp() }));
});
