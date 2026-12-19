// Página pública do profissional (/f/<endereço>) e a ficha que o cliente preenche.
import './ficha.css';
import { doc, getDoc, collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db, configured } from '../shared/db.js';
import { formOf } from '../shared/questions.js';
import { applyPalette } from '../shared/palettes.js';
import { alertsOf } from '../shared/answers.js';
import { esc, $, initials, waLink, digits } from '../shared/util.js';
import { track, page } from '../shared/analytics.js';

const root = $('#root');
const slug = (location.pathname.match(/^\/f\/([^/?#]+)/)?.[1] || new URLSearchParams(location.search).get('s') || '').toLowerCase();

const LEAF = '<svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="120" cy="80" r="70" fill="var(--peach)"/><g fill="none" stroke="var(--euc)" stroke-width="3" stroke-linecap="round"><path d="M70 190C90 140 110 100 150 40"/><path d="M98 125c-22-4-36-18-40-38 22 2 36 16 40 38z" fill="var(--sage)"/><path d="M112 98c20-8 30-24 30-44-20 6-30 22-30 44z" fill="var(--sage)"/><path d="M128 72c-16-10-22-26-18-44 16 10 22 26 18 44z" fill="var(--sage)"/><path d="M84 158c-20 2-36-8-44-26 20-2 36 8 44 26z" fill="var(--sage)"/></g></svg>';

const fail = msg => { root.innerHTML = `<div class="loading">${esc(msg)}</div>`; };

async function load() {
  if (!configured) return fail('O app ainda não foi ligado ao Firebase. Veja o README.');
  if (!slug) return fail('Endereço incompleto. Confira o link que você recebeu.');
  try {
    const s = await getDoc(doc(db, 'slugs', slug));
    if (!s.exists()) { track('pagina_nao_encontrada'); return fail('Não encontramos esta página. Confira o link que você recebeu.'); }
    const uid = s.data().uid;
    const p = await getDoc(doc(db, 'profiles', uid));
    if (!p.exists()) return fail('Não encontramos esta página. Confira o link que você recebeu.');
    const prof = p.data();
    applyPalette(document.documentElement, prof.palette);
    const route = () => (location.hash === '#ficha' ? renderForm(uid, prof) : renderPublic(prof));
    addEventListener('hashchange', route);
    route();
  } catch (e) {
    console.error(e);
    fail('Não foi possível carregar agora. Verifique sua internet e tente de novo.');
  }
}

function renderPublic(p) {
  document.title = p.marca;
  document.body.className = 'pub';
  page('Página do profissional');
  const tags = (p.especialidades || []).filter(Boolean);
  const wa = digits(p.whatsapp), ig = String(p.instagram || '').replace(/^@/, '');
  root.innerHTML = `
  <header class="hero"><div class="wrap">
    <div class="av">${esc(initials(p.marca))}</div>
    <h1>${esc(p.marca)}</h1>
    ${p.cidade ? `<div class="city">${esc(p.cidade)}</div>` : ''}
    ${tags.length ? `<div class="tags">${tags.map(t => `<span>${esc(t)}</span>`).join('')}</div>` : ''}
  </div></header>
  <main class="wrap">
    ${p.bio ? `<p class="bio">${esc(p.bio)}</p>` : `<p class="bio">Antes da primeira sessão, preencha sua ficha para prepararmos um atendimento seguro e do seu jeito.</p>`}
    <a class="btn ac" href="#ficha">Preencher minha ficha</a>
    ${wa ? `<a class="btn o" href="${esc(waLink(wa))}" target="_blank" rel="noopener">Falar no WhatsApp</a>` : ''}
    ${ig ? `<a class="btn o" href="https://instagram.com/${encodeURIComponent(ig)}" target="_blank" rel="noopener">Ver no Instagram</a>` : ''}
  </main>`;
  scrollTo(0, 0);
}

// ---------- Ficha ----------
function renderForm(uid, p) {
  document.title = `Ficha de anamnese · ${p.marca}`;
  document.body.className = 'fm';
  page('Ficha');
  const S = formOf(p).map(s => ({ ...s, q: s.q.filter(q => q.on !== false) })).filter(s => s.q.length);
  const QUEM = p.nome ? `${p.artigo || 'a'} ${p.nome}` : 'o(a) profissional';
  const N = S.length + 1;
  const KEY = `anamnese-rascunho-${slug}`;

  root.innerHTML = `
  <header class="hero2"><div class="wrap">${LEAF}
    <small>${esc(p.marca)}</small>
    <h1>Que bom ter você aqui!</h1>
    <p>Antes da sua primeira sessão, conte um pouco sobre você e sua saúde. Assim preparamos uma massagem segura e do jeitinho que você precisa.</p>
    <ul><li>Cerca de 5 minutos</li><li>Responda no seu tempo</li><li>Tudo fica em sigilo</li></ul>
  </div></header>
  <div class="bar"><div class="in"><span id="pt"></span><div class="t"><b id="pg"></b></div></div></div>
  <main class="wrap"><form id="f" novalidate></form><section id="done" class="card" hidden></section></main>`;

  const chips = (id, label, o, type = 'radio', cls = 'chips') => `<div class="${cls}" role="${type === 'radio' ? 'radiogroup' : 'group'}" aria-label="${esc(label)}">${o.map((v, i) => `<label><input type="${type}" name="${id}" value="${esc(v)}">${cls.includes('scale') ? `<b>${i + 1}</b>${esc(v)}` : esc(v)}</label>`).join('')}</div>`;
  const field = q => {
    const t = q.t || 'text';
    if (t === 'ch') return chips(q.id, q.l, q.o);
    if (t === 'multi') return chips(q.id, q.l, q.o, 'checkbox');
    if (t === 'sc') return chips(q.id, q.l, q.o, 'radio', 'chips scale');
    if (t === 'area') return `<textarea id="${q.id}" name="${q.id}" placeholder="${esc(q.ph || '')}"></textarea>`;
    if (t === 'pain') return `<div class="pain">${q.rows.map((r, i) => `<div class="row"><span>${esc(r)}</span>${chips(`${q.id}_${i}`, r, q.cols)}</div>`).join('')}</div>`;
    const it = t === 'date' ? 'text" inputmode="numeric" maxlength="10' : t === 'tel' ? 'tel' : 'text';
    return `<input type="${it}" id="${q.id}" name="${q.id}" ${q.ac ? `autocomplete="${q.ac}"` : ''} ${q.ph ? `placeholder="${esc(q.ph)}"` : ''}>`;
  };
  const grouped = q => ['ch', 'multi', 'sc', 'pain'].includes(q.t);
  const qhtml = q => `<div class="q" data-q="${q.id}"><label class="l" ${grouped(q) ? '' : `for="${q.id}"`}>${esc(q.l)}${q.op ? '<small>(opcional)</small>' : ''}${q.hint ? `<small>(${esc(q.hint)})</small>` : ''}</label>${field(q)}${q.f ? `<div class="follow" data-for="${q.id}">${q.f.q.map(s => `<div class="sub"><label class="l" for="${s.id}">${esc(s.l)}</label>${field(s)}</div>`).join('')}</div>` : ''}${q.r ? '<div class="err">Esse campo ficou em branco. Pode preencher, por favor?</div>' : ''}</div>`;

  const F = $('#f');
  const consentTxt = `Confirmo que as informações são verdadeiras e autorizo ${QUEM} a usá-las somente para cuidar do meu atendimento.`;
  F.innerHTML = S.map((s, i) => `<section class="sec"><header><i>${i + 1}</i><h2>${esc(s.t)}</h2></header>${s.i ? `<p class="intro">${esc(s.i)}</p>` : ''}<div class="card">${s.q.map(qhtml).join('')}</div></section>`).join('') +
    `<section class="sec"><header><i>${N}</i><h2>Sua autorização</h2></header><p class="intro">Último passo, prometo.</p><div class="card"><div class="q" data-q="lgpd"><label class="consent"><input type="checkbox" name="lgpd" value="Sim">${esc(consentTxt)}</label><p class="lgpd">Seus dados de saúde ficam em sigilo, como manda a Lei Geral de Proteção de Dados (LGPD). Só ${esc(QUEM)} tem acesso. Eles não são compartilhados com ninguém, e você pode pedir para corrigir ou apagar quando quiser.</p><div class="err">Marque a caixinha acima para podermos continuar.</div></div></div></section>
    <div class="nav"><button type="button" class="sec2" id="prev">Voltar</button><button type="submit" id="next">Próximo</button></div><div class="end"><p id="endp"></p></div>`;

  const all = S.flatMap(s => s.q);
  const els = n => [...F.elements].filter(e => e.name === n);
  const val = n => { const E = els(n); if (!E.length) return ''; const e = E[0]; if (e.type === 'radio') return (E.find(x => x.checked) || {}).value || ''; if (e.type === 'checkbox') return E.filter(x => x.checked).map(x => x.value).join(', '); return e.value.trim(); };
  const sync = () => { for (const q of all) if (q.f) F.querySelector(`[data-for="${q.id}"]`).classList.toggle('on', q.f.when.includes(val(q.id))); };

  let step = 0;
  const secs = [...F.querySelectorAll('.sec')];
  const show = scroll => {
    secs.forEach((s, i) => s.classList.toggle('cur', i === step));
    document.body.classList.toggle('later', step > 0);
    $('#prev').hidden = step === 0;
    const last = step === N - 1;
    $('#next').textContent = step === 0 ? 'Começar' : last ? 'Enviar minha ficha' : 'Próximo';
    $('#endp').textContent = last ? 'Suas respostas vão direto e com segurança para quem vai te atender.' : 'Se precisar parar, suas respostas ficam guardadas neste celular.';
    $('#pt').textContent = `Parte ${step + 1} de ${N}`;
    $('#pg').style.width = Math.round(((step + 1) / N) * 100) + '%';
    if (scroll) scrollTo({ top: 0, behavior: 'smooth' });
  };
  const check = qs => {
    let first = null;
    for (const q of qs) if (!val(q.id)) { const el = F.querySelector(`[data-q="${q.id}"]`); el.classList.add('bad'); first = first || el; }
    if (first) { first.scrollIntoView({ behavior: 'smooth', block: 'center' }); first.querySelector('input')?.focus({ preventScroll: true }); }
    return !first;
  };
  $('#prev').addEventListener('click', () => { if (step > 0) { step--; show(1); } });

  const dateEl = F.querySelector('#nasc');
  dateEl?.addEventListener('input', () => { const d = dateEl.value.replace(/\D/g, '').slice(0, 8); dateEl.value = [d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join('/'); });

  const save = () => { try { const o = {}; for (const e of F.elements) { if (!e.name) continue; if (e.type === 'radio' || e.type === 'checkbox') { if (e.checked) (o[e.name] = o[e.name] || []).push(e.value); } else o[e.name] = e.value; } localStorage.setItem(KEY, JSON.stringify(o)); } catch { /* sem armazenamento */ } };
  try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); if (Object.keys(o).length) track('ficha_retomada'); for (const e of F.elements) { if (!(e.name in o)) continue; if (e.type === 'radio' || e.type === 'checkbox') e.checked = o[e.name].includes(e.value); else e.value = o[e.name]; } } catch { /* ignora */ }
  F.addEventListener('input', e => { e.target.closest('.q')?.classList.remove('bad'); sync(); save(); });

  const buildAnswers = () => S.map(s => ({
    id: s.id, s: s.t,
    items: s.q.map(q => {
      if (q.t === 'pain') { const v = {}; q.rows.forEach((r, i) => { const x = val(`${q.id}_${i}`); if (x) v[r] = x; }); return { id: q.id, l: q.l, t: q.t, v }; }
      const it = { id: q.id, l: q.l, t: q.t || 'text', v: val(q.id) };
      if (q.t === 'sc' && it.v) it.n = q.o.indexOf(it.v) + 1;
      if (q.f && q.f.when.includes(it.v)) it.f = q.f.q.map(x => ({ l: x.l, v: val(x.id) })).filter(x => x.v);
      return it;
    }),
  }));

  let sending = false;
  F.addEventListener('submit', async e => {
    e.preventDefault();
    if (sending) return;
    if (step < N - 1) {
      if (!check(S[step].q.filter(q => q.r))) return;
      step++; show(1);
      track(step === 1 ? 'ficha_iniciada' : 'ficha_etapa', { etapa: step + 1, total_etapas: N });
      return;
    }
    for (let i = 0; i < S.length; i++) if (S[i].q.some(q => q.r && !val(q.id))) { step = i; show(0); check(S[i].q.filter(q => q.r)); return; }
    if (!check([{ id: 'lgpd' }])) return;
    const answers = buildAnswers();
    const nb = $('#next'); sending = true; nb.disabled = true; nb.textContent = 'Enviando...';
    $('.fail')?.remove();
    try {
      await addDoc(collection(db, 'profiles', uid, 'fichas'), {
        nome: val('nome').slice(0, 120), nascimento: val('nasc').slice(0, 10), telefone: val('tel').slice(0, 30),
        answers, alertas: alertsOf(answers),
        consent: { aceito: true, texto: consentTxt, em: serverTimestamp() },
        status: 'nova', createdAt: serverTimestamp(),
      });
      try { localStorage.removeItem(KEY); } catch { /* ignora */ }
      track('ficha_enviada', { total_etapas: N });
      done(p, val('nome'), QUEM);
    } catch (err) {
      console.error(err);
      track('ficha_erro_envio', { codigo: String(err?.code || 'desconhecido').slice(0, 40) });
      sending = false; nb.disabled = false; nb.textContent = 'Tentar enviar de novo';
      $('.nav').insertAdjacentHTML('beforebegin', '<div class="fail">Não conseguimos enviar agora. Verifique sua internet e toque em "Tentar enviar de novo". Suas respostas continuam salvas.</div>');
    }
  });

  sync(); show(0);
}

function done(p, nome, QUEM) {
  $('#f').hidden = true; $('.bar').hidden = true;
  const wa = digits(p.whatsapp);
  const d = $('#done'); d.hidden = false;
  d.innerHTML = `<h2>${p.artigo === 'a' ? 'Muito obrigada!' : p.artigo === 'o' ? 'Muito obrigado!' : 'Tudo certo!'} 🌿</h2><p>Sua ficha chegou para ${esc(QUEM)}. Agora é só aguardar o contato para combinar sua sessão.</p>
    ${wa ? `<a class="btn wa" href="${esc(waLink(wa, `Olá! Acabei de enviar minha ficha de anamnese. ${nome ? '— ' + nome : ''}`))}" target="_blank" rel="noopener">Avisar pelo WhatsApp</a>` : ''}`;
  d.querySelector('.wa')?.addEventListener('click', () => track('ficha_aviso_whatsapp'));
  document.body.classList.add('later');
  d.scrollIntoView({ block: 'start' });
}

load();
