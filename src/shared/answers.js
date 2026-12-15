// Respostas guardadas na ficha: uma "foto" das perguntas no momento do envio,
// para que o detalhe continue certo mesmo se o profissional mudar a ficha depois.
// answers = [{ id, s, items: [{ id, l, t, v, n?, f?: [{ l, v }] }] }]

export const find = (answers, id) => {
  for (const s of answers || []) for (const it of s.items || []) if (it.id === id) return it;
  return null;
};
const val = (a, id) => find(a, id)?.v || '';
const extra = (a, id) => (find(a, id)?.f || []).map(x => x.v).filter(Boolean).join(' · ');

// Alertas de saúde (contraindicações) para destacar na lista e no detalhe
export function alertsOf(a) {
  const out = [];
  const add = (id, label) => { if (val(a, id) === 'Sim') { const x = extra(a, id); out.push(x ? `${label}: ${x}` : label); } };
  add('has', 'Pressão alta');
  add('card', 'Coração');
  add('trom', 'Trombose/circulação');
  add('cir', 'Cirurgia');
  add('med', 'Remédios');
  add('grav', 'Gestante');
  add('alerg', 'Alergia');
  return out;
}

// Rótulo curto para os selos da lista (antes dos dois-pontos)
export const shortAlert = s => s.split(':')[0];

// Resumo visual do detalhe
export function summaryOf(a) {
  const dor = find(a, 'dor');
  const pain = dor && dor.v && typeof dor.v === 'object' ? dor.v : {};
  const sono = find(a, 'sono');
  const ativ = find(a, 'ativ');
  return {
    pain, // { 'Cabeça': 'Às vezes', ... }
    sono: sono && sono.v ? { n: sono.n || 0, t: sono.v, ok: val(a, 'sono_ok') } : null,
    rotina: val(a, 'pos') ? { t: val(a, 'pos') === 'Outra' ? (extra(a, 'pos') || 'Outra') : val(a, 'pos'), prof: val(a, 'prof') } : null,
    agua: val(a, 'agua'),
    ativ: ativ && ativ.v ? (ativ.v === 'Sim' ? { sim: true, freq: (ativ.f || []).find(x => /semana/i.test(x.l))?.v || '', det: (ativ.f || []).filter(x => !/semana/i.test(x.l)).map(x => x.v).filter(Boolean).join(', ') } : { sim: false }) : null,
    obj: val(a, 'obj') ? val(a, 'obj').split(', ') : [],
    pressao: val(a, 'pressao'),
  };
}

// Mapa do corpo: posição de cada região no desenho (viewBox 120x200)
export const BODY_SPOTS = {
  'Cabeça': [60, 16], 'Pescoço': [60, 40], 'Ombros': [[40, 50], [80, 50]], 'Costas': [60, 68],
  'Lombar': [60, 96], 'Ciático': [[49, 140], [71, 140]],
};
export const regionKey = r => r.split(' (')[0];
