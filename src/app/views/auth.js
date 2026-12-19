// Entrar, criar conta e completar cadastro (quem entrou com Google pela primeira vez).
import { GoogleAuthProvider, getAdditionalUserInfo, signInWithPopup, signInWithRedirect, signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail, signOut } from 'firebase/auth';
import { auth } from '../../shared/firebase.js';
import { state, createProfile, slugStatus, watchFichas } from '../data.js';
import { ICON, rerender } from '../main.js';
import { esc, $, slugify } from '../../shared/util.js';
import { track } from '../../shared/analytics.js';

const G = '<svg width="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.6a4.8 4.8 0 0 1-2 3.1v2.6h3.3c1.9-1.8 3.1-4.4 3.1-7.5z"/><path fill="#34A853" d="M12 22c2.7 0 5-.9 6.7-2.4l-3.3-2.6c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3v2.6A10 10 0 0 0 12 22z"/><path fill="#FBBC05" d="M6.4 13.9a6 6 0 0 1 0-3.8V7.5H3a10 10 0 0 0 0 9z"/><path fill="#EA4335" d="M12 6c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3 7.5l3.4 2.6C7.2 7.8 9.4 6 12 6z"/></svg>';
const MAIL = '<svg width="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>';
const LOCK = '<svg width="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>';
const HOUSE = '<svg width="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 11 12 4l8 7v9H4z"/></svg>';

const ERR = {
  'auth/invalid-credential': 'E-mail ou senha incorretos.',
  'auth/wrong-password': 'E-mail ou senha incorretos.',
  'auth/user-not-found': 'Não encontramos uma conta com esse e-mail.',
  'auth/invalid-email': 'Esse e-mail não parece certo.',
  'auth/email-already-in-use': 'Já existe uma conta com esse e-mail. Tente entrar.',
  'auth/weak-password': 'A senha precisa ter pelo menos 8 caracteres.',
  'auth/too-many-requests': 'Muitas tentativas. Espere um pouco e tente de novo.',
  'auth/network-request-failed': 'Sem conexão. Verifique a internet.',
  'auth/popup-closed-by-user': '',
  'auth/cancelled-popup-request': '',
};
const errMsg = e => (e?.code in ERR ? ERR[e.code] : 'Algo deu errado. Tente de novo.');
const show = (el, msg, ok = false) => { el.hidden = !msg; el.className = `msg ${ok ? 'ok' : 'err'}`; el.textContent = msg; };

async function google(msgEl, btn) {
  const p = new GoogleAuthProvider();
  p.setCustomParameters({ prompt: 'select_account' });
  const label = btn?.innerHTML;
  if (btn) { btn.disabled = true; btn.lastChild.textContent = 'Abrindo o Google…'; }
  try { const r = await signInWithPopup(auth, p); track(getAdditionalUserInfo(r)?.isNewUser ? 'sign_up' : 'login', { method: 'google' }); if (btn) btn.lastChild.textContent = 'Entrando…'; } catch (e) {
    if (btn) { btn.disabled = false; btn.innerHTML = label; }
    if (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment') return signInWithRedirect(auth, p);
    show(msgEl, errMsg(e));
  }
}

const pwField = (id, auto) => `<label><span class="lab">Senha</span><span class="fi">${LOCK}<input id="${id}" type="password" autocomplete="${auto}" required minlength="${auto === 'new-password' ? 8 : 1}"><button type="button" class="sh" data-for="${id}">Mostrar</button></span></label>`;
const bindShow = el => el.querySelectorAll('.sh').forEach(b => { b.onclick = () => { const i = $('#' + b.dataset.for); const v = i.type === 'password'; i.type = v ? 'text' : 'password'; b.textContent = v ? 'Ocultar' : 'Mostrar'; }; });

export function renderLogin(root) {
  root.innerHTML = `<main class="auth">
    <div class="logo">${ICON.leaf}</div>
    <h1>Anamnese Massoterapia</h1><p class="mut sub">Suas fichas de anamnese organizadas num lugar só.</p>
    <button class="btn o gbtn" id="g" style="background:#fff">${G}Continuar com Google</button>
    <div class="or"><i></i>ou com e-mail<i></i></div>
    <form class="lf" id="lf" novalidate>
      <label><span class="lab">E-mail</span><span class="fi">${MAIL}<input id="em" type="email" autocomplete="email" inputmode="email" required></span></label>
      ${pwField('pw', 'current-password')}
      <button type="button" class="lnk fg" id="forgot">Esqueci minha senha</button>
      <div id="msg" hidden></div>
      <button class="btn" id="go">Entrar</button>
    </form>
    <p class="foot mut">Ainda não tem conta? <a href="#/criar-conta"><b>Criar conta</b></a></p>
  </main>`;
  const msg = $('#msg');
  bindShow(root);
  $('#g').onclick = () => google(msg, $('#g'));
  $('#forgot').onclick = async () => {
    const em = $('#em').value.trim();
    if (!em) { show(msg, 'Digite seu e-mail acima e toque de novo em "Esqueci minha senha".'); $('#em').focus(); return; }
    try { await sendPasswordResetEmail(auth, em); show(msg, 'Enviamos um link para criar uma nova senha. Confira seu e-mail.', true); } catch (e) { show(msg, errMsg(e)); }
  };
  $('#lf').onsubmit = async e => {
    e.preventDefault();
    const em = $('#em').value.trim(), pw = $('#pw').value;
    if (!em || !pw) return show(msg, 'Preencha e-mail e senha.');
    const b = $('#go'); b.disabled = true; b.textContent = 'Entrando...';
    try { await signInWithEmailAndPassword(auth, em, pw); track('login', { method: 'email' }); } catch (err) { show(msg, errMsg(err)); b.disabled = false; b.textContent = 'Entrar'; }
  };
}

// Campos de nome do espaço + endereço com aviso de disponibilidade
function spaceFields(prefix = '') {
  return `<label><span class="lab">Nome do seu espaço</span><span class="fi">${HOUSE}<input id="${prefix}marca" autocomplete="organization" maxlength="80" placeholder="Ex.: Studio Equilíbrio" required></span></label>
  <label><span class="lab">Endereço da sua ficha</span><span class="fi" style="gap:2px"><span class="pre">${esc(location.host)}/f/</span><input id="${prefix}slug" maxlength="40" autocapitalize="off" spellcheck="false" required><span class="ok" id="${prefix}sst" aria-live="polite"></span></span><span class="hint">Só letras minúsculas, números e hífen. É o link que você vai mandar aos clientes.</span></label>`;
}
function bindSpace(prefix = '') {
  const m = $('#' + prefix + 'marca'), s = $('#' + prefix + 'slug'), st = $('#' + prefix + 'sst');
  let touched = false, t = null, last = '';
  const check = () => {
    clearTimeout(t);
    const v = s.value; st.textContent = ''; last = v;
    if (!v) return;
    t = setTimeout(async () => {
      try {
        const r = await slugStatus(v);
        if (last !== v) return;
        st.textContent = { livre: '✓ livre', seu: '✓ seu', ocupado: 'já existe', invalido: 'inválido' }[r];
        st.style.color = r === 'livre' || r === 'seu' ? '#2e7d4f' : '#9b2f1f';
      } catch { st.textContent = ''; }
    }, 400);
  };
  m.addEventListener('input', () => { if (!touched) { s.value = slugify(m.value); check(); } });
  s.addEventListener('input', () => { touched = true; const c = slugify(s.value).replace(/-$/, ''); if (s.value !== c && !s.value.endsWith('-')) s.value = c; check(); });
  return { marca: () => m.value.trim(), slug: () => slugify(s.value) };
}

async function finishProfile(f, msg, checked = false) {
  const marca = f.marca(), slug = f.slug();
  if (!marca) { show(msg, 'Escreva o nome do seu espaço.'); return false; }
  const st = checked ? 'livre' : await slugStatus(slug);
  if (st === 'invalido') { show(msg, 'O endereço precisa ter de 3 a 40 letras minúsculas, números ou hífen.'); return false; }
  if (st === 'ocupado') { show(msg, 'Esse endereço já existe. Escolha outro.'); return false; }
  await createProfile({ marca, slug });
  track('perfil_criado');
  return true;
}

function enter() {
  state.busy = false;
  state.user = auth.currentUser;
  watchFichas(state.user.uid);
  if (location.hash !== '#/inicio') location.hash = '#/inicio'; else rerender();
}

export function renderSignup(root) {
  root.innerHTML = `<main class="auth" style="padding-top:28px">
    <a class="back" href="#/entrar">← Voltar</a>
    <h1 style="margin-top:10px">Crie sua conta</h1><p class="mut sub" style="margin-bottom:24px">Grátis. Em 2 minutos sua ficha está pronta para enviar aos clientes.</p>
    <button class="btn o gbtn" id="g" style="background:#fff">${G}Continuar com Google</button>
    <div class="or"><i></i>ou com e-mail<i></i></div>
    <form class="lf" id="sf" novalidate>
      ${spaceFields()}
      <label><span class="lab">E-mail</span><span class="fi">${MAIL}<input id="em" type="email" autocomplete="email" inputmode="email" required></span></label>
      ${pwField('pw', 'new-password')}<span class="hint" style="margin-top:-8px">Pelo menos 8 caracteres</span>
      <label class="ck"><input type="checkbox" id="tos"><span>Li e aceito os termos de uso e a política de privacidade (LGPD). Os dados de saúde dos meus clientes ficam só na minha conta.</span></label>
      <div id="msg" hidden></div>
      <button class="btn" id="go">Criar minha conta</button>
    </form>
    <p class="foot mut">Já tem conta? <a href="#/entrar"><b>Entrar</b></a></p>
  </main>`;
  const msg = $('#msg');
  bindShow(root);
  const f = bindSpace();
  $('#g').onclick = () => google(msg, $('#g')); // quem entra com Google completa o cadastro na tela seguinte
  $('#sf').onsubmit = async e => {
    e.preventDefault();
    const em = $('#em').value.trim(), pw = $('#pw').value;
    if (!f.marca()) return show(msg, 'Escreva o nome do seu espaço.');
    if (!em) return show(msg, 'Escreva seu e-mail.');
    if (pw.length < 8) return show(msg, 'A senha precisa ter pelo menos 8 caracteres.');
    if (!$('#tos').checked) return show(msg, 'Para continuar, aceite os termos e a política de privacidade.');
    const b = $('#go'); b.disabled = true; b.textContent = 'Criando...';
    let checked = false;
    // Confere o endereço antes de criar a conta (leitura pública, não precisa de login)
    try {
      const st = await slugStatus(f.slug());
      if (st !== 'livre') { b.disabled = false; b.textContent = 'Criar minha conta'; return show(msg, st === 'ocupado' ? 'Esse endereço já existe. Escolha outro.' : 'O endereço precisa ter de 3 a 40 letras minúsculas, números ou hífen.'); }
      checked = true;
    } catch { /* confere de novo depois */ }
    state.busy = true;
    try {
      await createUserWithEmailAndPassword(auth, em, pw);
      track('sign_up', { method: 'email' });
      if (!(await finishProfile(f, msg, checked))) { state.busy = false; state.user = auth.currentUser; b.disabled = false; b.textContent = 'Criar minha conta'; return rerender(); }
      enter();
    } catch (err) {
      console.error(err);
      state.busy = false;
      if (auth.currentUser) { state.user = auth.currentUser; show(msg, 'Sua conta foi criada, mas faltou terminar o cadastro.'); return rerender(); }
      show(msg, errMsg(err)); b.disabled = false; b.textContent = 'Criar minha conta';
    }
  };
}

// Quem entrou (ex.: com Google) mas ainda não tem perfil
export function renderOnboarding(root) {
  const nome = (auth.currentUser?.displayName || '').split(' ')[0];
  root.innerHTML = `<main class="auth" style="padding-top:36px">
    <div class="logo">${ICON.leaf}</div>
    <h1>Falta pouco${nome ? ', ' + esc(nome) : ''}!</h1><p class="mut sub" style="margin-bottom:24px">Como seus clientes vão encontrar você?</p>
    <form class="lf" id="of" novalidate>
      ${spaceFields()}
      <label class="ck"><input type="checkbox" id="tos"><span>Li e aceito os termos de uso e a política de privacidade (LGPD). Os dados de saúde dos meus clientes ficam só na minha conta.</span></label>
      <div id="msg" hidden></div>
      <button class="btn" id="go">Criar minha ficha</button>
    </form>
    <p class="foot mut">Entrou com a conta errada? <button class="lnk" id="out">Sair</button></p>
  </main>`;
  const msg = $('#msg');
  const f = bindSpace();
  $('#out').onclick = () => signOut(auth);
  $('#of').onsubmit = async e => {
    e.preventDefault();
    if (!$('#tos').checked) return show(msg, 'Para continuar, aceite os termos e a política de privacidade.');
    const b = $('#go'); b.disabled = true; b.textContent = 'Criando...';
    try { if (await finishProfile(f, msg)) return enter(); } catch (err) { console.error(err); show(msg, 'Não foi possível criar agora. Tente de novo.'); }
    b.disabled = false; b.textContent = 'Criar minha ficha';
  };
}
