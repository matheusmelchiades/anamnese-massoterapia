// Área do profissional: login, menu e rotas.
import './app.css';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { auth, configured } from '../shared/firebase.js';
import { state, loadProfile, cachedProfile, watchFichas, stopWatching } from './data.js';
import { esc, $, initials } from '../shared/util.js';
import { renderLogin, renderSignup, renderOnboarding } from './views/auth.js';
import { renderHome } from './views/home.js';
import { renderList } from './views/list.js';
import { renderDetail } from './views/detail.js';
import { renderCustom } from './views/custom.js';
import { renderProfile } from './views/profile.js';
import { track, page } from '../shared/analytics.js';

const root = $('#root');

export const ICON = {
  leaf: '<svg viewBox="0 0 40 40" width="22" fill="none" stroke="#3f6b5c" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M10 34C14 24 20 16 30 6"/><path d="M17 23c-5-1-8-4-9-9 5 0 8 4 9 9zM22 16c5-2 7-6 7-10-5 1-7 5-7 10z" fill="#a9c4b5"/></svg>',
  burger: '<svg viewBox="0 0 24 24" width="22" fill="none" stroke="#3f6b5c" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
  home: '<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  brush: '<path d="M14 4l6 6-9 9H5v-6z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  out: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>',
};
export const svg = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;

const NAV = [['inicio', 'Início', 'home'], ['fichas', 'Fichas', 'list'], ['personalizar', 'Personalizar', 'brush'], ['perfil', 'Perfil', 'user']];
export const publicUrl = () => `${location.origin}/f/${state.profile.slug}`;

export function toast(msg) {
  document.querySelector('.toast')?.remove();
  const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
  document.body.append(t); setTimeout(() => t.remove(), 2800);
}

export function confirmDialog({ title, text, ok = 'Confirmar', danger = false }) {
  return new Promise(res => {
    const d = document.createElement('div'); d.className = 'dlg';
    d.innerHTML = `<div class="box" role="dialog" aria-modal="true" aria-labelledby="dlgt"><h3 id="dlgt">${esc(title)}</h3><p class="mut">${esc(text)}</p><div class="row2"><button class="btn o" data-v="0">Cancelar</button><button class="btn ${danger ? 'red' : ''}" data-v="1">${esc(ok)}</button></div></div>`;
    const close = v => { d.remove(); res(v); };
    d.addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b) close(b.dataset.v === '1'); else if (e.target === d) close(false); });
    d.addEventListener('keydown', e => { if (e.key === 'Escape') close(false); });
    document.body.append(d); d.querySelector('[data-v="1"]').focus();
  });
}

// Moldura com topo e menu à direita
function shell(route, title) {
  const p = state.profile;
  root.innerHTML = `
  <header class="top"><span class="lg">${ICON.leaf}</span><span class="tt">${esc(title)}</span>
    <button class="mn" id="menu" aria-label="Abrir menu" aria-expanded="false" aria-controls="drawer">${ICON.burger}</button></header>
  <main class="page" id="view"></main>
  <div class="ov" id="ov" aria-hidden="true"><nav class="dr" id="drawer" aria-label="Menu">
    <button class="x" id="mx" aria-label="Fechar menu">✕</button>
    <div class="who"><div class="av">${esc(initials(p.marca))}</div><div><b>${esc(p.marca)}</b><div class="mut" style="font-size:13px">${esc(state.user.email || '')}</div></div></div>
    ${NAV.map(([r, n, k]) => `<a href="#/${r}" class="${r === route ? 'on' : ''}" ${r === route ? 'aria-current="page"' : ''}>${svg(k)}${n}</a>`).join('')}
    <div class="sep"></div>
    <a href="/f/${esc(p.slug)}" target="_blank" rel="noopener">${svg('eye')}Ver minha página</a>
    <button class="it" id="logout" style="color:var(--red)">${svg('out')}Sair</button>
  </nav></div>`;
  const ov = $('#ov'), mb = $('#menu');
  const open = v => { ov.classList.toggle('on', v); ov.setAttribute('aria-hidden', String(!v)); mb.setAttribute('aria-expanded', String(v)); if (v) $('#mx').focus(); else mb.focus(); };
  mb.onclick = () => open(true);
  $('#mx').onclick = () => open(false);
  ov.onclick = e => { if (e.target === ov) open(false); };
  ov.addEventListener('keydown', e => { if (e.key === 'Escape') open(false); });
  ov.querySelectorAll('a').forEach(a => a.addEventListener('click', () => open(false)));
  $('#logout').onclick = async () => { track('logout'); stopWatching(); await signOut(auth); location.hash = '#/entrar'; };
  return $('#view');
}

let cleanup = null;
function route() {
  cleanup?.(); cleanup = null; state.listeners.clear();
  const [r, arg] = (location.hash.replace(/^#\/?/, '') || '').split('/');
  if (!state.user) {
    if (r === 'criar-conta') { page('Criar conta'); return renderSignup(root); }
    page('Entrar'); return renderLogin(root);
  }
  if (!state.profile) { page('Completar cadastro'); return renderOnboarding(root); }
  const views = {
    inicio: ['Início', renderHome], fichas: ['Fichas', renderList], ficha: ['Ficha', renderDetail],
    personalizar: ['Personalizar', renderCustom], perfil: ['Perfil', renderProfile],
  };
  const v = views[r];
  if (!v) { location.replace('#/inicio'); return; }
  const el = shell(r === 'ficha' ? 'fichas' : r, v[0]);
  page(v[0]);
  cleanup = v[1](el, arg) || null;
  scrollTo(0, 0);
}
export const rerender = route;

if (!configured) {
  root.innerHTML = '<div class="loading">O app ainda não foi ligado ao Firebase.<br>Siga o passo a passo do README e cole a configuração em src/firebase-config.js.</div>';
} else {
  addEventListener('hashchange', route);
  onAuthStateChanged(auth, async u => {
    if (state.busy) return; // cadastro em andamento: a tela de cadastro cuida do resto
    state.user = u;
    if (u) {
      if (/^#\/(entrar|criar-conta)?$/.test(location.hash) || !location.hash) history.replaceState(null, '', '#/inicio');
      const cached = cachedProfile(u.uid);
      if (cached) {
        // Abre na hora com o que está no aparelho e confere com o servidor em seguida
        state.profile = cached; watchFichas(u.uid); route();
        const before = JSON.stringify(cached);
        loadProfile(u.uid).then(p => {
          const { createdAt, updatedAt, ...now } = p || {};
          if (!p || JSON.stringify(now) !== before) route();
        }).catch(e => console.error(e));
        return;
      }
      root.innerHTML = '<div class="loading">Abrindo sua conta…</div>';
      watchFichas(u.uid); // começa a buscar as fichas junto com o perfil
      try { await loadProfile(u.uid); } catch (e) { console.error(e); root.innerHTML = '<div class="loading">Não foi possível carregar sua conta. Verifique a internet e recarregue a página.</div>'; return; }
      if (!state.profile) stopWatching();
    } else stopWatching();
    route();
  });
}
