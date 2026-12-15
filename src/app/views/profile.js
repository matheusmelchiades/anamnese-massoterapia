// Perfil: dados da página pública, endereço da ficha e conta.
import { state, saveProfile, changeSlug, slugStatus } from '../data.js';
import { toast, publicUrl } from '../main.js';
import { auth } from '../../shared/firebase.js';
import { esc, $, $$, slugify, validSlug, digits, initials } from '../../shared/util.js';

export function renderProfile(el) {
  const p = state.profile;
  let artigo = p.artigo ?? 'a';
  const field = (id, label, value, attrs = '', hint = '') =>
    `<label class="fld"><span class="lab">${label}</span><input class="inp" id="${id}" value="${esc(value || '')}" ${attrs}>${hint ? `<span class="hint">${hint}</span>` : ''}</label>`;

  el.innerHTML = `<h1>Perfil</h1><div class="mut">Isso aparece na sua página pública e na ficha.</div>
    <div class="card" style="display:flex;gap:14px;align-items:center;margin-top:14px">
      <div class="av" aria-hidden="true">${esc(initials(p.marca))}</div>
      <div><b>${esc(p.marca)}</b><div class="mut" style="font-size:14px">${esc(publicUrl())}</div></div>
    </div>
    <h4>Sua página</h4>
    <div class="card">
      ${field('pm', 'Nome do seu espaço', p.marca, 'maxlength="80" required')}
      <label class="fld"><span class="lab">Endereço da ficha</span><span class="fi" style="gap:2px"><span class="pre">${esc(location.host)}/f/</span><input id="ps" maxlength="40" autocapitalize="off" spellcheck="false" value="${esc(p.slug)}"><span class="ok" id="pss" aria-live="polite"></span></span><span class="hint">Se mudar, o link antigo deixa de funcionar.</span></label>
      ${field('pn', 'Como o cliente chama você', p.nome, 'maxlength="40" placeholder="Seu primeiro nome"', 'Usado em frases como "autorizo a Ana...". Pode deixar vazio.')}
      <div class="fld"><span class="lab">Tratamento</span><div class="chips" id="pa" role="radiogroup">
        ${[['a', 'a profissional'], ['o', 'o profissional'], ['', 'neutro']].map(([v, n]) => `<button class="chip" role="radio" data-a="${v}" aria-pressed="${v === artigo}" aria-checked="${v === artigo}">${n}</button>`).join('')}
      </div></div>
      ${field('pc', 'Cidade', p.cidade, 'maxlength="60" placeholder="Ex.: Florianópolis, SC"')}
      ${field('pe', 'Especialidades', (p.especialidades || []).join(', '), 'maxlength="200" placeholder="Relaxante, Drenagem, Desportiva"', 'Separe por vírgula. Até 8.')}
      <label class="fld"><span class="lab">Sobre você</span><textarea class="inp" id="pb" rows="4" maxlength="600" placeholder="Conte um pouco do seu trabalho">${esc(p.bio || '')}</textarea></label>
    </div>
    <h4>Contato</h4>
    <div class="card">
      ${field('pw', 'WhatsApp', p.whatsapp, 'inputmode="tel" maxlength="20" placeholder="(48) 99999-9999"', 'Com DDD. Aparece como botão na sua página.')}
      ${field('pi', 'Instagram', p.instagram, 'maxlength="40" autocapitalize="off" placeholder="@seuperfil"')}
    </div>
    <h4>Conta</h4>
    <div class="card"><div class="mut" style="font-size:14px">Você entra com</div><b>${esc(auth.currentUser?.email || '')}</b></div>
    <div class="sticky"><div class="row2"><a class="btn o" href="${esc(publicUrl())}" target="_blank" rel="noopener">Ver minha página</a><button class="btn" id="psave">Salvar</button></div></div>`;

  $('#pa').onclick = e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    artigo = b.dataset.a;
    $$('#pa [data-a]').forEach(x => { const on = x.dataset.a === artigo; x.setAttribute('aria-pressed', on); x.setAttribute('aria-checked', on); });
  };

  const s = $('#ps'), st = $('#pss');
  let t = null;
  s.addEventListener('input', () => {
    const c = slugify(s.value); if (s.value !== c && !s.value.endsWith('-')) s.value = c;
    clearTimeout(t); st.textContent = '';
    const v = slugify(s.value);
    if (!v || v === p.slug) return;
    t = setTimeout(async () => {
      try {
        const r = await slugStatus(v);
        if (slugify(s.value) !== v) return;
        st.textContent = { livre: '✓ livre', seu: '✓ seu', ocupado: 'já existe', invalido: 'inválido' }[r];
        st.style.color = r === 'livre' || r === 'seu' ? '#2e7d4f' : '#9b2f1f';
      } catch { /* sem rede: verifica ao salvar */ }
    }, 400);
  });

  $('#psave').onclick = async () => {
    const btn = $('#psave');
    const marca = $('#pm').value.trim();
    if (!marca) { toast('Preencha o nome do seu espaço.'); $('#pm').focus(); return; }
    const slug = slugify(s.value);
    const wa = digits($('#pw').value);
    if (wa && (wa.length < 10 || wa.length > 13)) { toast('Confira o WhatsApp com DDD.'); $('#pw').focus(); return; }
    btn.disabled = true; btn.textContent = 'Salvando...';
    try {
      if (slug !== p.slug) {
        if (!validSlug(slug)) throw new Error('Endereço inválido. Use letras minúsculas, números e hífen (3 a 40).');
        const r = await slugStatus(slug);
        if (r === 'ocupado') throw new Error('Esse endereço já é de outra pessoa.');
        await changeSlug(slug);
      }
      await saveProfile({
        marca,
        nome: $('#pn').value.trim(),
        artigo,
        cidade: $('#pc').value.trim(),
        especialidades: $('#pe').value.split(',').map(x => x.trim()).filter(Boolean).slice(0, 8),
        bio: $('#pb').value.trim(),
        whatsapp: wa,
        instagram: $('#pi').value.trim().replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/\/$/, ''),
      });
      toast('Perfil salvo.');
    } catch (e) {
      console.error(e);
      toast(e.message?.startsWith('Esse') || e.message?.startsWith('Endereço') ? e.message : 'Não foi possível salvar. Tente de novo.');
    } finally { btn.disabled = false; btn.textContent = 'Salvar'; }
  };
}
