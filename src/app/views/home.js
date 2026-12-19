// Início: números, gráfico por mês, compartilhar (link, QR, Instagram, WhatsApp) e últimas fichas.
import qrcode from 'qrcode-generator';
import { state } from '../data.js';
import { publicUrl, toast } from '../main.js';
import { esc, $, initials, when, toDate } from '../../shared/util.js';
import { shortAlert } from '../../shared/answers.js';
import { track } from '../../shared/analytics.js';

const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export const statusPill = s => `<span class="pill st-${esc(s || 'nova')}">${{ nova: 'Nova', agendada: 'Agendada', atendida: 'Atendida', arquivada: 'Arquivada' }[s] || 'Nova'}</span>`;
export const fichaItem = f => `<a class="item" href="#/ficha/${esc(f.id)}"><div class="av" style="width:40px;height:40px;font-size:14px">${esc(initials(f.nome))}</div>
  <div class="t"><b>${esc(f.nome)}</b><small>${esc(when(f.createdAt) || 'agora')}</small>${(f.alertas || []).length ? `<div class="tags">${f.alertas.slice(0, 3).map(a => `<span class="pill warn">${esc(shortAlert(a))}</span>`).join('')}</div>` : ''}</div>${statusPill(f.status)}</a>`;

async function copy(text, ok) {
  try { await navigator.clipboard.writeText(text); toast(ok); } catch { prompt('Copie o link:', text); }
}

function qrSvg(url) {
  const q = qrcode(0, 'M'); q.addData(url); q.make();
  return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
}

function downloadQr(url, name) {
  const q = qrcode(0, 'M'); q.addData(url); q.make();
  const n = q.getModuleCount(), cell = 24, pad = cell * 4, size = n * cell + pad * 2;
  const c = document.createElement('canvas'); c.width = size; c.height = size + 120;
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = '#26302c';
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) x.fillRect(pad + k * cell, pad + r * cell, cell, cell);
  x.fillStyle = '#3f6b5c'; x.font = 'bold 44px Nunito, sans-serif'; x.textAlign = 'center';
  x.fillText('Preencha sua ficha de anamnese', size / 2, size + 50);
  x.fillStyle = '#5f6a65'; x.font = '32px Nunito, sans-serif';
  x.fillText(url.replace(/^https?:\/\//, ''), size / 2, size + 96);
  const a = document.createElement('a'); a.download = `qrcode-${name}.png`; a.href = c.toDataURL('image/png'); a.click();
}

export function renderHome(el) {
  const p = state.profile, url = publicUrl();
  const hour = new Date().getHours();
  el.innerHTML = `
    <div class="hrow"><div class="av">${esc(initials(p.marca))}</div><div style="flex:1"><div class="mut" style="font-size:14px">${hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite'}</div><b style="font-size:20px">${esc(p.marca)}</b></div></div>
    <h4>Suas fichas</h4>
    <div id="nums"></div>
    <h4>Compartilhe sua ficha</h4>
    <div class="card">
      <div class="share"><div class="qr" aria-label="QR code do seu link">${qrSvg(url)}</div>
        <div><div class="lab" style="margin-bottom:6px">Seu link</div><div class="link">${esc(url.replace(/^https?:\/\//, ''))}</div>
        <button class="lnk" id="dlqr" style="margin-top:6px">Baixar QR code para imprimir</button></div></div>
      <div class="sbtn">
        <button class="btn ig" id="ig">Instagram</button>
        <a class="btn wa" href="https://wa.me/?text=${encodeURIComponent(`Olá! Antes da sua sessão, preencha sua ficha de anamnese por aqui: ${url}`)}" target="_blank" rel="noopener">WhatsApp</a>
        <button class="btn o" id="cp">Copiar link</button>
        <a class="btn o" href="${esc(url)}" target="_blank" rel="noopener">Ver página</a>
      </div>
    </div>
    <h4>Chegaram agora</h4>
    <div class="card" id="recent"></div>`;

  $('#cp').onclick = () => { track('share', { method: 'copiar_link' }); copy(url, 'Link copiado!'); };
  $('#ig').onclick = () => { track('share', { method: 'instagram' }); copy(url, 'Link copiado! Cole na bio do Instagram ou num sticker de link nos Stories.'); };
  $('#dlqr').onclick = () => { track('share', { method: 'qrcode' }); downloadQr(url, p.slug); };
  el.querySelector('.sbtn .wa').addEventListener('click', () => track('share', { method: 'whatsapp' }));

  const draw = () => {
    const F = state.fichas;
    if (state.fichasErr) { $('#nums').innerHTML = '<div class="card mut">Não foi possível carregar as fichas.</div>'; $('#recent').innerHTML = ''; return; }
    if (!F) { $('#nums').innerHTML = '<div class="card mut">Carregando…</div>'; $('#recent').innerHTML = ''; return; }
    const now = new Date();
    const thisMonth = F.filter(f => { const d = toDate(f.createdAt) || now; return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); }).length;
    const months = [...Array(6)].map((_, i) => { const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1); return { m: d.getMonth(), y: d.getFullYear(), n: 0 }; });
    for (const f of F) { const d = toDate(f.createdAt) || now; const b = months.find(x => x.m === d.getMonth() && x.y === d.getFullYear()); if (b) b.n++; }
    const max = Math.max(1, ...months.map(x => x.n));
    $('#nums').innerHTML = `<div class="stats"><div class="card"><b>${F.length}</b><span>no total</span></div><a class="card" href="#/fichas/nova" style="text-decoration:none;color:inherit"><b style="color:var(--ac)">${F.filter(f => (f.status || 'nova') === 'nova').length}</b><span>novas</span></a><div class="card"><b>${thisMonth}</b><span>este mês</span></div></div>
      <div class="card" style="margin-top:10px"><div class="lab">Fichas por mês</div><div class="bars" role="img" aria-label="${months.map(x => `${MES[x.m]}: ${x.n}`).join(', ')}">${months.map(x => `<div><i style="height:${Math.round((x.n / max) * 100)}%"></i>${MES[x.m]}</div>`).join('')}</div></div>`;
    $('#recent').innerHTML = F.length ? F.slice(0, 4).map(fichaItem).join('') + (F.length > 4 ? '<a class="lnk" href="#/fichas" style="display:block;text-align:center;margin-top:6px">Ver todas</a>' : '')
      : '<div class="empty"><b>Nenhuma ficha ainda</b>Mande seu link para os clientes. As fichas aparecem aqui assim que chegarem.</div>';
  };
  state.listeners.add(draw); draw();
}
