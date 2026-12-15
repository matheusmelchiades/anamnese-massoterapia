// Ficha padrão de anamnese para massoterapia.
// Cada profissional começa com esta ficha e pode ligar/desligar, reordenar,
// renomear perguntas e criar perguntas novas (aba Personalizar).
//
// Tipos: text, date, tel, area, ch (uma escolha), multi (várias), sc (escala 1-5), pain (grade de dores)
// f = pergunta extra que aparece quando a resposta está em f.when
// fixed = não pode ser desligada (necessária para identificar o cliente)

const SN = ['Sim', 'Não'];

export const DEFAULT_FORM = [
  { id: 'voce', t: 'Sobre você', i: 'Seus dados básicos para entrarmos em contato.', q: [
    { id: 'nome', l: 'Qual é o seu nome?', t: 'text', r: 1, fixed: 1, ac: 'name', ph: 'Nome completo' },
    { id: 'nasc', l: 'Data de nascimento', t: 'date', r: 1, fixed: 1, ph: 'dd/mm/aaaa' },
    { id: 'tel', l: 'Telefone ou WhatsApp', t: 'tel', r: 1, fixed: 1, ac: 'tel', ph: '(00) 00000-0000' },
    { id: 'end', l: 'Endereço', t: 'text', ac: 'street-address', ph: 'Rua, número, bairro e cidade', op: 1 },
    { id: 'prof', l: 'Profissão', t: 'text', op: 1 },
  ]},
  { id: 'dia', t: 'Seu dia a dia', i: 'Sua rotina diz muito sobre onde o corpo acumula tensão.', q: [
    { id: 'pos', l: 'Como você passa a maior parte do dia?', t: 'ch', o: ['Sentada(o)', 'Em pé', 'Andando', 'Um pouco de tudo', 'Outra'],
      f: { when: ['Outra'], q: [{ id: 'pos_o', l: 'Pode contar como é?' }] } },
    { id: 'sono', l: 'Como anda o seu sono?', t: 'sc', o: ['Muito ruim', 'Ruim', 'Regular', 'Bom', 'Ótimo'] },
    { id: 'sono_ok', l: 'Sente que dorme o suficiente?', t: 'ch', o: SN },
    { id: 'agua', l: 'Quanta água costuma beber por dia?', t: 'ch', o: ['Menos de 1 litro', '1 a 2 litros', '2 a 3 litros', 'Mais de 3 litros'] },
    { id: 'ativ', l: 'Pratica alguma atividade física?', t: 'ch', o: SN,
      f: { when: ['Sim'], q: [
        { id: 'ativ_q', l: 'Qual atividade?', ph: 'Ex.: caminhada, pilates, hidroginástica' },
        { id: 'ativ_f', l: 'Quantas vezes por semana?', t: 'ch', o: ['1 vez', '2 a 3 vezes', '4 ou mais'] },
        { id: 'ativ_t', l: 'Há quanto tempo pratica?' },
      ] } },
  ]},
  { id: 'dores', t: 'Dores e incômodos', i: 'Marque com que frequência sente dor em cada parte do corpo.', q: [
    { id: 'dor', l: 'Com que frequência sente dor em cada região?', t: 'pain',
      rows: ['Cabeça', 'Pescoço', 'Ombros', 'Costas', 'Lombar (parte baixa das costas)', 'Ciático (dor que desce pela perna)'],
      cols: ['Nunca', 'Às vezes', 'Sempre'] },
    { id: 'dor_o', l: 'Sente dor ou incômodo em outro lugar?', t: 'text', ph: 'Ex.: joelhos, mãos, pés', op: 1 },
  ]},
  { id: 'saude', t: 'Sua saúde', i: 'Essas perguntas são importantes para a sua segurança durante a massagem.', q: [
    { id: 'has', l: 'Tem pressão alta?', t: 'ch', o: ['Sim', 'Não', 'Não sei'] },
    { id: 'card', l: 'Tem algum problema no coração?', t: 'ch', o: SN, f: { when: ['Sim'], q: [{ id: 'card_q', l: 'Qual?' }] } },
    { id: 'trom', l: 'Já teve trombose ou problema de circulação?', t: 'ch', o: SN, f: { when: ['Sim'], q: [{ id: 'trom_q', l: 'Quando foi?' }] } },
    { id: 'cir', l: 'Já fez alguma cirurgia?', t: 'ch', o: SN, f: { when: ['Sim'], q: [{ id: 'cir_q', l: 'Qual e há quanto tempo?' }] } },
    { id: 'med', l: 'Toma algum remédio?', t: 'ch', o: SN, f: { when: ['Sim'], q: [{ id: 'med_q', l: 'Quais?' }] } },
    { id: 'grav', l: 'Está grávida ou pode estar?', t: 'ch', o: ['Sim', 'Não', 'Não se aplica'], f: { when: ['Sim'], q: [{ id: 'grav_q', l: 'De quantas semanas?' }] } },
    { id: 'alerg', l: 'Tem alergia a algum óleo, creme ou perfume?', t: 'ch', o: SN, f: { when: ['Sim'], q: [{ id: 'alerg_q', l: 'A quê?' }] } },
    { id: 'doenca', l: 'Tem mais alguma coisa sobre sua saúde que devemos saber?', t: 'area', op: 1, ph: 'Ex.: diabetes, osteoporose, fibromialgia, varizes...' },
  ]},
  { id: 'massagem', t: 'Sua massagem', i: 'Para preparar uma sessão do seu jeito.', q: [
    { id: 'massa', l: 'Já fez massagem antes?', t: 'ch', o: SN, f: { when: ['Sim'], q: [{ id: 'massa_q', l: 'Qual tipo?', ph: 'Ex.: relaxante, drenagem, terapêutica' }] } },
    { id: 'obj', l: 'O que você gostaria de sentir depois da sessão?', t: 'multi', hint: 'Pode marcar mais de uma',
      o: ['Relaxar', 'Aliviar dores', 'Desinchar', 'Dormir melhor', 'Recuperar do treino', 'Outro'] },
    { id: 'pressao', l: 'Que tipo de toque prefere?', t: 'ch', o: ['Suave', 'Médio', 'Firme', 'Ainda não sei'] },
  ]},
];

export const TYPES = {
  text: 'Texto curto', area: 'Texto longo', ch: 'Uma escolha', multi: 'Várias escolhas', sn: 'Sim / Não + qual', sc: 'Escala de 1 a 5',
  date: 'Data', tel: 'Telefone', pain: 'Grade de dores',
};

export const typeLabel = q => q.f && q.o && q.o.join() === 'Sim,Não' ? 'Sim / Não + ' + q.f.q[0].l.toLowerCase() : (TYPES[q.t || 'text'] || 'Texto');

// Ficha do profissional: a salva no perfil ou a padrão
export const formOf = profile => (profile && Array.isArray(profile.form) && profile.form.length ? profile.form : DEFAULT_FORM);

export const clone = v => JSON.parse(JSON.stringify(v));
