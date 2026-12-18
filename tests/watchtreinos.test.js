// "Uso o Watch só nos treinos": kcal ativas por hora viram sessões de treino. Todos os dados são fictícios.
const test = require('node:test');
const assert = require('node:assert/strict');
const I = require('../importa.js');
const Dados = require('../dados.js');

const HOJE = '2026-12-18', SO = { soTreinos: true };
let n = 0;
const ctx = (agora = '2026-12-18T10:00:00.000Z') => ({ hoje: HOJE, agora, uid: () => 'id' + (++n) });
const tr = (id, data, extra) => ({ id, data, mod: 'mu', dur: 50, esf: 6, ativ: [], obs: '', ...extra });
const base = extra => ({ mods: [{ id: 'mu', nome: 'Musculação', cor: '#000' }, { id: 'co', nome: 'Corrida', cor: '#111' }], sess: [], med: [], metas: [], watch: [], ...extra });
const L = (d, h, k) => `ativas;Dec ${d}, 2026 at ${h};${k}`;
const importa = (S, txt, esc, agora) => I.aplicar(S, I.ler(txt, HOJE, SO), esc, ctx(agora));

test('horas seguidas formam uma sessão; 2 horas ou mais sem dados separam; menos de 30 kcal é ignorado', () => {
  const R = I.ler([
    L(11, '10:04 AM', 280), L(11, '11:04 AM', '543.217'),   // formato em inglês: 543,217 kcal (antes era recusado)
    L(11, '12:04 PM', 12),                                     // segue colada: entra na mesma sessão
    L(11, '3:04 PM', 200),                                     // 2 h sem dados (13:04–15:04): outra sessão
    L(11, '8:04 PM', 18),                                      // sozinha e pequena: ignorada
    'passos;Dec 11, 2026;9,120'
  ].join('\n'), HOJE, SO);
  assert.equal(R.erro, '');
  assert.ok(R.ingles);
  assert.deepEqual(R.sessoes, [
    { id: 'ws-20261211-1004', data: '2026-12-11', ini: '10:04', fim: '13:04', horas: 3, kcal: 835 },
    { id: 'ws-20261211-1504', data: '2026-12-11', ini: '15:04', fim: '16:04', horas: 1, kcal: 200 }
  ]);
  assert.deepEqual(R.pequenas.map(x => [x.ini, x.kcal]), [['20:04', 18]]);
  assert.equal(R.dias['2026-12-11'].passos, 9120);          // passos continuam do dia
  assert.equal(R.dias['2026-12-11'].mov, undefined);       // ativas não viram movimento do dia
  assert.equal(R.ambiguos, undefined);                     // em inglês o ponto é decimal, sem dúvida
  // intervalo de 1 hora sem dados não separa; exatamente 2 horas separa
  assert.equal(I.ler([L(12, '9:00 AM', 100), L(12, '11:00 AM', 100)].join('\n'), HOJE, SO).sessoes.length, 1);
  assert.equal(I.ler([L(12, '9:00 AM', 100), L(12, '12:00 PM', 100)].join('\n'), HOJE, SO).sessoes.length, 2);
  // treino que passa da meia-noite continua uma sessão só, no dia em que começou
  const M = I.ler([L(12, '11:10 PM', 150), L(13, '12:10 AM', 90)].join('\n'), HOJE, SO);
  assert.deepEqual(M.sessoes.map(x => [x.data, x.ini, x.fim, x.kcal]), [['2026-12-12', '23:10', '01:10', 240]]);
  // "543.217" em inglês também com a opção desligada; em português continua milhar ambíguo
  assert.equal(I.ler(L(11, '10:04 AM', '543.217'), HOJE).dias['2026-12-11'].mov, 543);
  assert.deepEqual(I.kcalNum('1,702', 'en'), { v: 1702, amb: false });
  assert.equal(I.kcalNum('543.217', 'mil').v, 543217);
});

test('com a opção desligada, as linhas por hora continuam somando no movimento do dia', () => {
  const R = I.ler([L(11, '10:04 AM', 280), L(11, '11:04 AM', 300)].join('\n'), HOJE);
  assert.equal(R.sessoes, undefined);
  assert.equal(R.dias['2026-12-11'].mov, 580);
});

test('um treino no dia: a sessão vai para ele e preenche só as kcal vazias', () => {
  const S = base({ sess: [tr('t1', '2026-12-11')] });
  const rel = importa(S, [L(11, '10:04 AM', 280), L(11, '11:04 AM', 300)].join('\n'));
  assert.equal(rel.sessoes[0].acao.tipo, 'treino'); assert.equal(rel.sessoes[0].acao.id, 't1');
  assert.equal(S.sess[0].kcal, 580); assert.equal(S.sess[0].ws, 'ws-20261211-1004');
  assert.equal(S.sess[0].dur, 50);                         // nada além das kcal muda
  // kcal digitadas nunca são trocadas
  const T = base({ sess: [tr('t1', '2026-12-11', { kcal: 410 })] });
  const r2 = importa(T, L(11, '10:04 AM', 280));
  assert.equal(T.sess[0].kcal, 410);
  assert.deepEqual(r2.sessoes[0].mant, [{ campo: 'kcal', seu: 410, novo: 280 }]);
  assert.equal(T.sess[0].ws, 'ws-20261211-1004');          // fica ligado, mas com o valor seu
});

test('dois treinos no dia: sugere pela ordem e deixa trocar; um treino recebe uma sessão só', () => {
  const txt = [L(11, '7:10 AM', 300), L(11, '6:20 PM', 250)].join('\n');
  const S = base({ sess: [tr('manha', '2026-12-11'), tr('noite', '2026-12-11', { mod: 'co' })] });
  const rel = I.aplicar(JSON.parse(JSON.stringify(S)), I.ler(txt, HOJE, SO), {}, ctx());
  assert.deepEqual(rel.sessoes.map(x => [x.ini, x.acao.id, x.acao.sug]), [['07:10', 'manha', 'ordem'], ['18:20', 'noite', 'ordem']]);
  assert.equal(rel.sessoes[0].opcoes.length, 2);
  // a pessoa troca: a sessão da manhã vai para "noite"; a outra perde o par e fica guardada
  const esc = { sessoes: { 'ws-20261211-0710': { tipo: 'treino', id: 'noite' } } };
  const r2 = I.aplicar(S, I.ler(txt, HOJE, SO), esc, ctx());
  assert.equal(S.sess.find(s => s.id === 'noite').kcal, 300);
  assert.equal(r2.sessoes.find(x => x.ini === '18:20').acao.id, 'manha');   // sobrou o treino da manhã, pela ordem
  assert.equal(S.sess.find(s => s.id === 'manha').kcal, 250);
  // com horário de início em todos os treinos, a ordem é pelo horário, não pelo registro
  const H = base({ sess: [tr('b', '2026-12-11', { ini: '18:00' }), tr('a', '2026-12-11', { ini: '07:00' })] });
  const r3 = I.aplicar(H, I.ler(txt, HOJE, SO), {}, ctx());
  assert.deepEqual(r3.sessoes.map(x => x.acao.id), ['a', 'b']);
});

test('reimportar atualiza o valor importado sem somar e mantém a escolha feita', () => {
  const S = base({ sess: [tr('manha', '2026-12-11'), tr('noite', '2026-12-11')] });
  const esc = { sessoes: { 'ws-20261211-0710': { tipo: 'treino', id: 'noite' } } };
  importa(S, L(11, '7:10 AM', 200), esc, '2026-12-11T08:30:00.000Z');          // no meio do treino
  assert.equal(S.sess.find(s => s.id === 'noite').kcal, 200);
  const rel = importa(S, [L(11, '7:10 AM', 200), L(11, '8:10 AM', 150)].join('\n'), {}, '2026-12-11T10:00:00.000Z');
  assert.equal(rel.sessoes[0].acao.id, 'noite');           // ligação existente vence a sugestão pela ordem
  assert.equal(rel.sessoes[0].status, 'atualizado');
  assert.equal(S.sess.find(s => s.id === 'noite').kcal, 350);
  assert.equal(S.sess.find(s => s.id === 'manha').kcal, undefined);
  assert.equal(S.sessoesWatch.length, 1);
  const r3 = importa(S, [L(11, '7:10 AM', 200), L(11, '8:10 AM', 150)].join('\n'), {}, '2026-12-11T11:00:00.000Z');
  assert.equal(r3.sessoes[0].status, 'igual');
  assert.equal(S.sess.find(s => s.id === 'noite').kcal, 350);
  // a pessoa corrige as kcal à mão: a próxima importação não troca
  const t = S.sess.find(s => s.id === 'noite'); t.kcal = 330;
  importa(S, [L(11, '7:10 AM', 200), L(11, '8:10 AM', 170)].join('\n'), {}, '2026-12-11T12:00:00.000Z');
  assert.equal(t.kcal, 330);
  assert.equal(S.sessoesWatch[0].kcal, 370);               // a sessão guarda o valor novo
});

test('dia sem treino: guarda a sessão por padrão, cria treino com a modalidade escolhida, ou associa depois', () => {
  const txt = L(12, '6:00 PM', 320);
  const S = base();
  const rel = importa(S, txt);
  assert.deepEqual(rel.sessoes[0].acao, { tipo: 'guardar', sug: 'semTreino' });
  assert.equal(S.sess.length, 0);
  assert.equal(S.sessoesWatch[0].kcal, 320);
  // associar depois: a pessoa registra o treino e liga a sessão guardada
  S.sess.push(tr('tarde', '2026-12-12', { kcal: null }));
  I.aplicarSessoes(S, [S.sessoesWatch[0]], { 'ws-20261212-1800': { tipo: 'treino', id: 'tarde' } }, ctx());
  assert.equal(S.sess[0].kcal, 320); assert.equal(S.sess[0].ws, 'ws-20261212-1800');
  // ou criar na prévia: treino com a modalidade escolhida, id fixo e sem duração inventada
  const T = base();
  const r2 = importa(T, txt, { sessoes: { 'ws-20261212-1800': { tipo: 'criar', mod: 'co' } } });
  assert.equal(r2.sessoes[0].criado, 'tw-20261212-1800');
  const c = T.sess[0];
  assert.equal(c.id, 'tw-20261212-1800'); assert.equal(c.mod, 'co'); assert.equal(c.ini, '18:00'); assert.equal(c.kcal, 320);
  assert.equal(c.dur, undefined);
  // criar de novo (reimportação ou outro aparelho) não duplica o treino
  importa(T, txt, { sessoes: { 'ws-20261212-1800': { tipo: 'criar', mod: 'co' } } });
  assert.equal(T.sess.length, 1);
});

test('kcal ativas antigas do movimento do dia: só convertem com confirmação e não somam depois', () => {
  const D = '2026-12-10';
  const S = base({
    sess: [tr('t1', D)],
    watch: [{ id: 'w-' + D, data: D, mov: 640, passos: 8000, imp: { mov: 640, passos: 8000, em: 'x' } },
      { id: 'w-2026-12-09', data: '2026-12-09', mov: 500 },                                              // digitado: não entra
      { id: 'w-2026-12-08', data: '2026-12-08', mov: 12, imp: { mov: 12, em: 'x' } }]                    // pequeno: não entra
  });
  const l = I.diasParaConverter(S);
  assert.deepEqual(l.map(x => [x.id, x.kcal]), [['ws-20261210', 640]]);
  assert.equal(S.watch[0].mov, 640);                       // só listar não muda nada
  const rel = I.aplicar(S, { dias: {}, pesos: {}, treinos: [], conv: true, sessoes: l }, {}, ctx());
  assert.equal(rel.sessoes[0].acao.id, 't1');
  assert.equal(S.sess[0].kcal, 640);
  assert.equal(S.watch[0].mov, undefined); assert.equal(S.watch[0].passos, 8000);
  assert.equal(S.watch[1].mov, 500);
  assert.deepEqual(I.diasParaConverter(S), []);
  // depois, o atalho por hora traz o mesmo dia: o total convertido é trocado pelas sessões, sem somar
  const r2 = importa(S, [L(10, '6:00 PM', 400), L(10, '7:00 PM', 230)].join('\n'));
  assert.ok(r2.avisos.some(a => a.tipo === 'diaTrocado'));
  assert.deepEqual(S.sessoesWatch.map(x => x.id), ['ws-20261210-1800']);
  assert.equal(S.sess[0].kcal, 630);
});

test('ligar e desligar a opção não apaga nada; ajustes e sessões entram na sincronização e no "vazio"', () => {
  const S = base({ watch: [{ id: 'w-2026-12-11', data: '2026-12-11', mov: 600, exe: 40, sono: 420 }], ajustes: [{ id: 'watchTreinos', on: true }] });
  const antes = JSON.stringify(S.watch);
  S.ajustes[0].on = false; S.ajustes[0].on = true;
  assert.equal(JSON.stringify(S.watch), antes);
  const p = Dados.payload({ ...S, sessoesWatch: [{ id: 'ws-20261211-1004', data: '2026-12-11', kcal: 300 }] });
  assert.deepEqual(p.ajustes, [{ id: 'watchTreinos', on: true }]);
  assert.equal(p.sessoesWatch.length, 1);
  assert.equal(Dados.isEmpty({ ajustes: [{ id: 'watchTreinos', on: true }] }), true);   // ajuste sozinho não é "dados"
  assert.equal(Dados.isEmpty({ sessoesWatch: [{ id: 'ws-1', data: '2026-12-11', kcal: 300 }] }), false);
});
