// Detalhe da ficha: alertas, resumo visual, respostas completas, status, anotações, PDF e apagar.
import { state, updateFicha, removeFicha } from '../data.js';
import { toast, confirmDialog } from '../main.js';
import { esc, $, initials, when, age, waLink, phoneFmt, toDate } from '../../shared/util.js';
import { summaryOf, BODY_SPOTS, regionKey } from '../../shared/answers.js';
import { track } from '../../shared/analytics.js';

const ST = [['nova', 'Nova'], ['agendada', 'Agendada'], ['atendida', 'Atendida'], ['arquivada', 'Arquivada']];

function body(pain) {
  const dots = [];
  for (const [r, v] of Object.entries(pain)) {
    if (v === 'Nunca') continue;
    const pos = BODY_SPOTS[regionKey(r)]; if (!pos) continue;
    const list = Array.isArray(pos[0]) ? pos : [pos];
    for (const [x, y] of list) dots.push(`<circle cx="${x}" cy="${y}" r="${v === 'Sempre' ? 7 : 5}" fill="#c9683e" opacity="${v === 'Sempre' ? 1 : 0.5}"/>`);
  }
  return `<svg viewBox="0 0 120 200" width="120" role="img" aria-label="Mapa do corpo com os pontos de dor"><g fill="#e4ede7" stroke="#a9c4b5" stroke-width="2"><circle cx="60" cy="22" r="15"/><rect x="38" y="44" width="44" height="66" rx="16"/><rect x="20" y="48" width="14" height="58" rx="7"/><rect x="86" y="48" width="14" height="58" rx="7"/><rect x="41" y="108" width="16" height="78" rx="8"/><rect x="63" y="108" width="16" height="78" rx="8"/></g>${dots.join('')}</svg>`;
}

function summary(a) {
  const s = summaryOf(a);
  const by = v => Object.entries(s.pain).filter(([, x]) => x === v).map(([r]) => regionKey(r).toLowerCase());
  const always = by('Sempre'), some = by('Às vezes');
  const mini = (label, big, small, red = false) => `<div class="card"><span>${label}</span><b ${red ? 'style="color:var(--red)"' : ''}>${esc(big)}</b>${small ? `<span>${esc(small)}</span>` : ''}</div>`;
  const minis = [
    s.sono && mini('Sono', `${s.sono.n} de 5`, s.sono.ok === 'Não' ? 'acha insuficiente' : s.sono.t, s.sono.n <= 2),
    s.rotina && mini('Rotina', s.rotina.t, s.rotina.prof),
    s.agua && mini('Água', s.agua.replace(/ litros?/, ' L'), 'por dia', /Menos/.test(s.agua)),
    s.ativ && mini('Exercício', s.ativ.sim ? (s.ativ.freq || 'Sim') : 'Não pratica', s.ativ.sim ? s.ativ.det : ''),
  ].filter(Boolean);
  const hasPain = Object.keys(s.pain).length;
  if (!hasPain && !minis.length && !s.obj.length) return '';
  return `<h4>Resumo</h4>
    ${hasPain ? `<div class="card sumg">${body(s.pain)}<div style="font-size:15px"><div style="font-weight:800;margin-bottom:8px">Onde dói</div>
      ${always.length ? `<div style="margin-bottom:6px"><span class="dotk"></span><b>Sempre:</b> ${esc(always.join(', '))}</div>` : ''}
      ${some.length ? `<div><span class="dotk" style="opacity:.5"></span><b>Às vezes:</b> ${esc(some.join(', '))}</div>` : ''}
      ${!always.length && !some.length ? '<div class="mut">Não marcou dores</div>' : ''}</div></div>` : ''}
    ${minis.length ? `<div class="minis">${minis.join('')}</div>` : ''}
    ${s.obj.length || s.pressao ? `<div class="card" style="margin-top:10px"><div style="font-weight:800;margin-bottom:8px">O que busca</div><div class="chips">${s.obj.map(o => `<span class="chip on" style="cursor:default">${esc(o)}</span>`).join('')}${s.pressao ? `<span class="chip" style="cursor:default">Toque ${esc(s.pressao.toLowerCase())}</span>` : ''}</div></div>` : ''}`;
}

function qa(it) {
  if (it.t === 'pain') {
    const v = it.v || {}; const rows = Object.keys(v);
    if (!rows.length) return `<div class="qa"><div class="q">${esc(it.l)}</div><div class="a n">Não respondeu</div></div>`;
    const cols = ['Nunca', 'Às vezes', 'Sempre'];
    return `<div class="pg"><div></div>${cols.map(c => `<span>${c}</span>`).join('')}${rows.map(r => `<em>${esc(regionKey(r))}</em>${cols.map(c => `<u class="${v[r] === c ? 'on' : ''}" aria-label="${c}"></u>`).join('')}`).join('')}</div>`;
  }
  let A;
  if (!it.v) A = '<div class="a n">Não respondeu</div>';
  else if (it.t === 'sc') A = `<div class="a">${it.n} de 5 · ${esc(it.v)}</div><div class="dots5">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= it.n ? 'on' : ''}"></i>`).join('')}</div>`;
  else A = `<div class="a ${it.v === 'Sim' && it.f ? 'y' : ''}">${esc(it.v)}</div>`;
  return `<div class="qa"><div class="q">${esc(it.l)}</div>${A}${(it.f || []).map(x => `<div class="f"><b>${esc(x.l)}</b>${esc(x.v)}</div>`).join('')}</div>`;
}

export function renderDetail(el, id) {
  let notesTimer = null, editing = false, flush = null;
  const draw = () => {
    if (state.fichasErr) { el.innerHTML = '<div class="empty">Não foi possível carregar.</div>'; return; }
    if (!state.fichas) { el.innerHTML = '<div class="empty">Carregando…</div>'; return; }
    const f = state.fichas.find(x => x.id === id);
    if (!f) { el.innerHTML = '<a class="back" href="#/fichas">← Fichas</a><div class="empty"><b>Ficha não encontrada</b>Ela pode ter sido apagada.</div>'; return; }
    if (editing && $('#notes')) { // não redesenha enquanto digita as anotações
      document.querySelectorAll('[data-st]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.st === (f.status || 'nova'))));
      return;
    }
    const a = f.answers || [], idade = age(f.nascimento), st = f.status || 'nova';
    const consentAt = toDate(f.consent?.em) || toDate(f.createdAt);
    el.innerHTML = `
      <a class="back noprint" href="#/fichas">← Fichas</a>
      <div class="hrow" style="margin:12px 0"><div class="av" style="width:58px;height:58px;font-size:20px">${esc(initials(f.nome))}</div>
        <div><h1 style="font-size:22px">${esc(f.nome)}</h1><div class="mut">${idade != null ? `${idade} anos · ` : ''}recebida ${esc(when(f.createdAt) || 'agora')}</div><div class="mut">${esc(phoneFmt(f.telefone))}</div></div></div>
      <div class="chips hs noprint" role="toolbar" aria-label="Status">${ST.map(([k, n]) => `<button class="chip" data-st="${k}" aria-pressed="${st === k}">${n}</button>`).join('')}</div>
      ${(f.alertas || []).length ? `<div class="alert" role="note">⚠ Atenção antes da sessão<ul>${f.alertas.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : '<div class="card" style="margin-top:12px;font-size:15px">✓ Nenhum alerta de saúde marcado.</div>'}
      ${summary(a)}
      <h4>Respostas completas</h4>
      ${a.map((s, i) => `<details class="acc" ${s.id === 'saude' ? 'open' : ''}><summary><i>${i + 1}</i>${esc(s.s)}<small>${(s.items || []).length} resp. ▾</small></summary>${(s.items || []).map(qa).join('')}</details>`).join('')}
      <details class="acc"><summary><i>✓</i>Autorização (LGPD)<small>▾</small></summary><div class="qa"><div class="q">${esc(f.consent?.texto || 'Aceite do termo')}</div><div class="a">Aceito${consentAt ? ` em ${consentAt.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}` : ''}</div></div></details>
      <h4>Suas anotações</h4>
      <textarea class="inp" id="notes" placeholder="Ex.: usar pressão média, evitar joelho direito…" aria-label="Suas anotações">${esc(f.notas || '')}</textarea>
      <div class="saved" id="sv" aria-live="polite"></div>
      <div class="row2 noprint" style="margin-top:10px"><a class="btn wa" href="${esc(waLink(f.telefone))}" target="_blank" rel="noopener">WhatsApp</a><button class="btn o" id="pdf">Exportar PDF</button></div>
      <p class="noprint" style="text-align:center;margin-top:18px"><button class="lnk red" id="del">Apagar ficha (pedido do cliente)</button></p>`;

    el.querySelector('[role=toolbar]').onclick = async e => {
      const b = e.target.closest('[data-st]'); if (!b || b.dataset.st === (f.status || 'nova')) return;
      try { await updateFicha(id, { status: b.dataset.st }); track('ficha_status', { status: b.dataset.st }); toast(`Marcada como ${b.textContent.toLowerCase()}`); } catch { toast('Não foi possível salvar. Tente de novo.'); }
    };
    const n = $('#notes'), sv = $('#sv');
    n.onfocus = () => { editing = true; };
    n.onblur = () => { editing = false; };
    n.oninput = () => {
      sv.textContent = 'Salvando…'; clearTimeout(notesTimer);
      const v = n.value.slice(0, 5000);
      flush = async () => { flush = null; try { await updateFicha(id, { notas: v }); if (sv.isConnected) sv.textContent = 'Salvo'; } catch { if (sv.isConnected) sv.textContent = 'Não foi possível salvar.'; else toast('Não foi possível salvar as anotações.'); } };
      notesTimer = setTimeout(() => flush?.(), 700);
    };
    $('#pdf').onclick = () => { track('ficha_pdf'); el.querySelectorAll('details').forEach(d => { d.open = true; }); print(); };
    $('#del').onclick = async () => {
      if (!(await confirmDialog({ title: 'Apagar esta ficha?', text: `Todas as respostas de ${f.nome} serão apagadas para sempre. Faça isso quando o cliente pedir a exclusão dos dados.`, ok: 'Apagar', danger: true }))) return;
      try { await removeFicha(id); track('ficha_apagada'); toast('Ficha apagada.'); location.hash = '#/fichas'; } catch { toast('Não foi possível apagar. Tente de novo.'); }
    };
  };
  state.listeners.add(draw); draw();
  return () => { clearTimeout(notesTimer); flush?.(); };
}
