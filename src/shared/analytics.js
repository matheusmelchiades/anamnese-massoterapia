// Google Analytics (Firebase). Mede só USO do app: telas vistas e ações (ficha iniciada, enviada,
// link copiado...). Nunca envia respostas, nomes, telefones, e-mails nem ids de fichas (LGPD).
// Fica desligado até existir measurementId em src/firebase-config.js, e no emulador.
import { firebaseConfig } from '../firebase-config.js';
import { app, EMU } from './db.js';

const ON = !EMU && !!firebaseConfig.measurementId;
let ready = null, send = null;
const queue = [];

function load() {
  if (!ON || ready) return ready;
  ready = import('firebase/analytics').then(async ({ isSupported, initializeAnalytics, logEvent }) => {
    if (!(await isSupported())) return null;
    const a = initializeAnalytics(app, {
      config: {
        send_page_view: false, // as telas são enviadas por page() com o endereço já limpo
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
      },
    });
    send = (name, params) => logEvent(a, name, params);
    queue.splice(0).forEach(([n, p]) => send(n, p));
  }).catch(() => { /* sem analytics: o app segue normal */ });
  return ready;
}

// Endereço sem ids de ficha nem parâmetros: #/ficha/abc123 vira #/ficha
const clean = () => location.origin + location.pathname + location.hash.replace(/^(#\/ficha)\/.*/, '$1');

// Registra um evento. params só com valores de uso (números, status, método de login).
// Todo evento leva o endereço limpo, para o Google não gravar o endereço completo da barra.
export function track(name, params = {}) {
  if (!ON) return;
  params = { page_location: clean(), ...params };
  if (send) return send(name, params);
  if (queue.length < 50) queue.push([name, params]);
  load();
}

export function page(title = document.title) {
  track('page_view', { page_title: title });
}
