export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const digits = s => String(s || '').replace(/\D/g, '');
export const initials = s => String(s || '?').trim().split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';

export const slugify = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
export const validSlug = s => /^[a-z0-9]([a-z0-9-]{1,38})[a-z0-9]$/.test(s);

export const toDate = t => (t && typeof t.toDate === 'function' ? t.toDate() : t instanceof Date ? t : t ? new Date(t) : null);
const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
export function when(t) {
  const d = toDate(t); if (!d) return '';
  const now = new Date(), y = new Date(now); y.setDate(now.getDate() - 1);
  const hm = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  if (sameDay(d, now)) return `hoje, ${hm}`;
  if (sameDay(d, y)) return `ontem, ${hm}`;
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: d.getFullYear() === now.getFullYear() ? undefined : '2-digit' });
}
export function age(nasc) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(nasc || ''); if (!m) return null;
  const b = new Date(+m[3], +m[2] - 1, +m[1]), n = new Date();
  let a = n.getFullYear() - b.getFullYear();
  if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) a--;
  return a >= 0 && a < 130 ? a : null;
}
export const phoneFmt = s => { const d = digits(s).replace(/^55(?=\d{10,11}$)/, ''); return d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : d.length === 10 ? `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}` : s || ''; };
export const waLink = (phone, text = '') => { let d = digits(phone); if (d && d.length <= 11) d = '55' + d; return `https://wa.me/${d}${text ? '?text=' + encodeURIComponent(text) : ''}`; };
