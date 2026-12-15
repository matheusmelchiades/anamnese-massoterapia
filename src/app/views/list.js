// Fichas: busca pelo nome, filtro por status (rolagem horizontal) e lista com alertas.
import { state } from '../data.js';
import { fichaItem } from './home.js';
import { $ } from '../../shared/util.js';

const ST = [['todas', 'Todas'], ['nova', 'Novas'], ['agendada', 'Agendadas'], ['atendida', 'Atendidas'], ['arquivada', 'Arquivadas']];
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
let mem = { q: '', st: 'todas' };

export function renderList(el, arg) {
  if (arg && ST.some(s => s[0] === arg)) mem.st = arg;
  el.innerHTML = `<h1>Fichas</h1><div class="mut" id="cnt"></div>
    <label class="srch"><svg width="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg><input id="q" type="search" placeholder="Buscar pelo nome" aria-label="Buscar pelo nome" value=""></label>
    <div class="chips hs" id="st" role="toolbar" aria-label="Filtrar por status"></div>
    <div class="card" id="list" style="margin-top:12px"></div>`;
  const q = $('#q'); q.value = mem.q;
  const draw = () => {
    const F = state.fichas;
    if (state.fichasErr) { $('#list').innerHTML = '<div class="empty">Não foi possível carregar as fichas.</div>'; return; }
    if (!F) { $('#list').innerHTML = '<div class="empty">Carregando…</div>'; return; }
    const count = s => (s === 'todas' ? F.length : F.filter(f => (f.status || 'nova') === s).length);
    $('#cnt').textContent = `${F.length} ${F.length === 1 ? 'cliente' : 'clientes'}`;
    $('#st').innerHTML = ST.map(([k, n]) => `<button class="chip" data-st="${k}" aria-pressed="${mem.st === k}">${n}${k !== 'todas' && count(k) ? ` · ${count(k)}` : ''}</button>`).join('');
    const t = norm(mem.q);
    const L = F.filter(f => (mem.st === 'todas' || (f.status || 'nova') === mem.st) && (!t || norm(f.nome).includes(t)));
    $('#list').innerHTML = L.length ? L.map(fichaItem).join('')
      : F.length ? '<div class="empty"><b>Nada encontrado</b>Tente outro nome ou outro filtro.</div>'
        : '<div class="empty"><b>Nenhuma ficha ainda</b>Compartilhe seu link na tela Início.</div>';
  };
  q.oninput = () => { mem.q = q.value; draw(); };
  $('#st').onclick = e => { const b = e.target.closest('[data-st]'); if (b) { mem.st = b.dataset.st; draw(); } };
  state.listeners.add(draw); draw();
}
