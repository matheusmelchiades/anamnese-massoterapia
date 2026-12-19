// Personalizar: paleta da ficha e perguntas (ligar/desligar, ordem, texto, novas perguntas).
import { state, saveProfile } from '../data.js';
import { toast, confirmDialog, publicUrl } from '../main.js';
import { PALETTES, paletteOf } from '../../shared/palettes.js';
import { formOf, DEFAULT_FORM, clone, typeLabel } from '../../shared/questions.js';
import { esc, $ } from '../../shared/util.js';
import { track } from '../../shared/analytics.js';

const NEW_TYPES = [['sn', 'Sim / Não + "Qual?"'], ['ch', 'Uma escolha'], ['multi', 'Várias escolhas'], ['text', 'Texto curto'], ['area', 'Texto longo'], ['sc', 'Escala de 1 a 5']];
const opts = s => s.split(/[,\n]/).map(x => x.trim()).filter(Boolean).slice(0, 12);

export function renderCustom(el) {
  let pal = state.profile.palette || 'eucalipto';
  let form = clone(formOf(state.profile));
  let sec = 0, editing = null, dirty = false;

  const setDirty = v => { dirty = v; const b = $('#save'); if (b) { b.disabled = !v; b.textContent = v ? 'Salvar alterações' : 'Tudo salvo'; } };
  const leave = e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } };
  addEventListener('beforeunload', leave);

  el.innerHTML = `<h1>Personalizar ficha</h1><div class="mut">As mudanças valem para as próximas fichas.</div>
    <h4>Cores</h4><div class="sw" id="sw" role="radiogroup" aria-label="Paleta de cores"></div><div class="mut" id="pn" style="margin-top:8px;font-weight:700"></div>
    <h4>Perguntas</h4><div class="chips hs" id="secs" role="tablist" aria-label="Partes da ficha"></div>
    <div class="mut" id="si" style="margin:10px 0 8px;font-size:14px"></div>
    <div class="card" id="qs"></div>
    <button class="btn o" id="add">+ Adicionar pergunta</button>
    <p style="text-align:center;margin:14px 0 0"><button class="lnk" id="reset">Voltar para a ficha padrão</button></p>
    <div class="sticky"><div class="row2"><a class="btn o" href="${esc(publicUrl())}#ficha" target="_blank" rel="noopener">Ver como o cliente vê</a><button class="btn" id="save" disabled>Tudo salvo</button></div></div>`;

  const drawPal = () => {
    $('#sw').innerHTML = PALETTES.map(([id, n, c]) => `<button role="radio" aria-pressed="${id === pal}" aria-checked="${id === pal}" aria-label="${esc(n)}" data-p="${id}">${[c[1], c[3], c[2]].map(x => `<i style="background:${x}"></i>`).join('')}</button>`).join('');
    $('#pn').textContent = `Paleta: ${paletteOf(pal)[1]}`;
  };
  $('#sw').onclick = e => { const b = e.target.closest('[data-p]'); if (b && b.dataset.p !== pal) { pal = b.dataset.p; drawPal(); setDirty(true); } };

  const editor = (q, isNew) => {
    const t = isNew ? 'sn' : q.t || 'text';
    return `<div class="edit" id="ed">
      ${isNew ? `<div class="fld"><span class="lab">Tipo de resposta</span><select class="inp" id="et">${NEW_TYPES.map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select></div>` : ''}
      <div class="fld"><span class="lab">Pergunta</span><input class="inp" id="el" maxlength="140" value="${esc(isNew ? '' : q.l)}" placeholder="Ex.: Usa marcapasso?"></div>
      <div class="fld" id="eo" ${['ch', 'multi'].includes(t) && !(q?.f && q.o?.join() === 'Sim,Não') ? '' : 'hidden'}><span class="lab">Opções</span><input class="inp" id="eov" value="${esc(isNew ? '' : (q.o || []).join(', '))}" placeholder="Separe por vírgula: Leve, Média, Forte"></div>
      <div class="fld" id="ef" ${(isNew && t === 'sn') || (!isNew && q.f) ? '' : 'hidden'}><span class="lab">Pergunta extra quando a resposta for "${esc(!isNew && q.f ? q.f.when.join(' ou ') : 'Sim')}"</span><input class="inp" id="efv" maxlength="100" value="${esc(!isNew && q.f ? q.f.q[0].l : 'Qual?')}"></div>
      <div class="row2"><button class="btn o" id="ecancel">Cancelar</button><button class="btn" id="eok">${isNew ? 'Adicionar' : 'Aplicar'}</button></div>
      ${!isNew && q.custom ? '<p style="text-align:center;margin:10px 0 0"><button class="lnk red" id="edel">Excluir esta pergunta</button></p>' : ''}
    </div>`;
  };

  const drawQs = () => {
    const S = form[sec];
    $('#secs').innerHTML = form.map((s, i) => `<button class="chip" role="tab" aria-selected="${i === sec}" aria-pressed="${i === sec}" data-s="${i}">${esc(s.t)}</button>`).join('');
    $('#si').textContent = S.i || '';
    $('#qs').innerHTML = S.q.map((q, i) => `
      <div class="qe ${q.on === false ? 'off' : ''}">
        <div class="mv"><button data-up="${i}" aria-label="Subir" ${i === 0 ? 'disabled' : ''}>▲</button><button data-dn="${i}" aria-label="Descer" ${i === S.q.length - 1 ? 'disabled' : ''}>▼</button></div>
        <div class="t"><b>${esc(q.l)}</b><small>${esc(typeLabel(q))}${q.fixed ? ' · obrigatória' : ''}${q.custom ? ' · sua pergunta' : ''}</small></div>
        <button class="ed" data-ed="${i}" aria-label="Editar">✎</button>
        <button class="tg" role="switch" aria-checked="${q.on !== false}" aria-label="Mostrar na ficha" data-tg="${i}" ${q.fixed ? 'disabled title="Necessária para identificar o cliente"' : ''}></button>
      </div>${editing === i ? editor(q, false) : ''}`).join('') + (editing === 'new' ? editor(null, true) : '');
    const ed = $('#ed'); if (ed) bindEditor(ed);
  };

  const bindEditor = ed => {
    const S = form[sec], isNew = editing === 'new', q = isNew ? null : S.q[editing];
    const et = $('#et', ed);
    if (et) et.onchange = () => { $('#eo', ed).hidden = !['ch', 'multi'].includes(et.value); $('#ef', ed).hidden = et.value !== 'sn'; };
    $('#el', ed).focus();
    $('#ecancel', ed).onclick = () => { editing = null; drawQs(); };
    const del = $('#edel', ed);
    if (del) del.onclick = () => { S.q.splice(editing, 1); editing = null; setDirty(true); drawQs(); };
    $('#eok', ed).onclick = () => {
      const l = $('#el', ed).value.trim();
      if (!l) { $('#el', ed).focus(); return toast('Escreva a pergunta.'); }
      if (isNew) {
        const t = et.value, id = 'c_' + Date.now().toString(36);
        const nq = { id, l, t: t === 'sn' ? 'ch' : t, op: 1, custom: 1 };
        if (t === 'sn') { nq.o = ['Sim', 'Não']; nq.f = { when: ['Sim'], q: [{ id: id + '_q', l: $('#efv', ed).value.trim() || 'Qual?' }] }; }
        if (t === 'ch' || t === 'multi') { nq.o = opts($('#eov', ed).value); if (nq.o.length < 2) return toast('Escreva pelo menos 2 opções, separadas por vírgula.'); }
        if (t === 'sc') nq.o = ['Muito ruim', 'Ruim', 'Regular', 'Bom', 'Ótimo'];
        S.q.push(nq);
      } else {
        q.l = l;
        if (!$('#eo', ed).hidden) { const o = opts($('#eov', ed).value); if (o.length < 2) return toast('Escreva pelo menos 2 opções, separadas por vírgula.'); q.o = o; if (q.f) q.f.when = q.f.when.filter(w => o.includes(w)); }
        if (q.f && !$('#ef', ed).hidden) q.f.q[0].l = $('#efv', ed).value.trim() || q.f.q[0].l;
      }
      editing = null; setDirty(true); drawQs();
    };
  };

  $('#secs').onclick = e => { const b = e.target.closest('[data-s]'); if (b) { sec = +b.dataset.s; editing = null; drawQs(); } };
  $('#qs').onclick = e => {
    const b = e.target.closest('button'); if (!b || b.closest('#ed')) return;
    const S = form[sec].q, d = b.dataset;
    if (d.up) { const i = +d.up; [S[i - 1], S[i]] = [S[i], S[i - 1]]; editing = null; }
    else if (d.dn) { const i = +d.dn; [S[i + 1], S[i]] = [S[i], S[i + 1]]; editing = null; }
    else if (d.tg) { const q = S[+d.tg]; if (q.fixed) return; q.on = q.on === false; }
    else if (d.ed) { editing = editing === +d.ed ? null : +d.ed; drawQs(); return; }
    else return;
    setDirty(true); drawQs();
  };
  $('#add').onclick = () => { editing = 'new'; drawQs(); $('#ed')?.scrollIntoView({ block: 'center', behavior: 'smooth' }); };
  $('#reset').onclick = async () => {
    if (!(await confirmDialog({ title: 'Voltar para a ficha padrão?', text: 'Suas perguntas novas e mudanças de texto e ordem serão desfeitas. As fichas já recebidas não mudam.', ok: 'Voltar ao padrão' }))) return;
    form = clone(DEFAULT_FORM); sec = 0; editing = null; setDirty(true); drawQs();
  };
  $('#save').onclick = async () => {
    const b = $('#save'); b.disabled = true; b.textContent = 'Salvando...';
    try { await saveProfile({ palette: pal, form: clone(form) }); track('ficha_personalizada'); setDirty(false); toast('Ficha salva! Os próximos clientes já veem a nova versão.'); }
    catch (e) { console.error(e); b.disabled = false; b.textContent = 'Salvar alterações'; toast('Não foi possível salvar. Tente de novo.'); }
  };

  drawPal(); drawQs();
  return () => removeEventListener('beforeunload', leave);
}
