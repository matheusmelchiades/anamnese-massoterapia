// Firebase app + Firestore (sem login). A ficha do cliente usa só isto, para carregar mais rápido.
import { initializeApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore';
import { firebaseConfig } from '../firebase-config.js';

export const EMU = import.meta.env.VITE_EMULATOR === '1';
const cfg = EMU ? { apiKey: 'demo-key', authDomain: 'localhost', projectId: 'demo-anamnese', appId: 'demo' } : firebaseConfig;

export const configured = EMU || !String(firebaseConfig.apiKey).startsWith('COLE');
export const app = initializeApp(cfg);
export const db = getFirestore(app);
if (EMU) connectFirestoreEmulator(db, location.hostname, 8080);
