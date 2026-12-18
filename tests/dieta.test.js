// Dieta: cálculos e regras de dados. Todos os dados são fictícios.
const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../dieta.js');
const Dados = require('../dados.js');

const ref = (id, data, g, extra) => ({ id, data, g, nome: 'Refeição', ...extra });
const dia = (data, extra) => ({ id: 'd-' + data, data, ...extra });
const S0 = extra => ({ refeicoes: [], dieta: [], favoritos: [], suplementos: [], dietaCfg: [], ...extra });

test('dia sem registro é "sem dados" (null), nunca zero; médias usam só os dias com registro', () => {
  const S = S0({ refeicoes: [ref('a', '2026-12-18', 40), ref('b', '2026-12-18', 45.5), ref('c', '2026-12-16', 100)] });
  const F = D.fonte(S);
  assert.equal(D.proteina(F, '2026-12-18'), 85.5);
  assert.equal(D.proteina(F, '2026-12-17'), null);
  const m = D.media(F, '2026-12-18', 7);
  assert.deepEqual(m, { media: 93, dias: 2, janela: 7, pouco: true }); // (85,5 + 100) / 2, não dividido por 7
  // dia com aderência marcada mas sem refeição: proteína continua sem dados
  S.dieta.push(dia('2026-12-17', { ader: 'plano' }));
  assert.equal(D.proteina(D.fonte(S), '2026-12-17'), null);
});

test('média com poucos dados avisa; com 3 dias ou mais, não', () => {
  const S = S0({ refeicoes: [ref('a', '2026-12-18', 120), ref('b', '2026-12-10', 100)] });
  assert.equal(D.media(D.fonte(S), '2026-12-18', 30).pouco, true);
  assert.equal(D.media(D.fonte(S0()), '2026-12-18', 7).media, null);
  S.refeicoes.push(ref('c', '2026-12-12', 110));
  const m = D.media(D.fonte(S), '2026-12-18', 30);
  assert.deepEqual([m.media, m.dias, m.pouco], [110, 3, false]);
  const nm = D.naMeta(D.fonte(S), '2026-12-18', 30, 110);
  assert.deepEqual([nm.bateu, nm.dias], [2, 3]);
});

test('virada de semana: domingo fica na semana anterior, segunda abre a nova', () => {
  // 2026-12-20 é domingo; 2026-12-21, segunda
  const S = S0({
    refeicoes: [ref('a', '2026-12-20', 100), ref('b', '2026-12-21', 140), ref('c', '2026-12-14', 120)],
    dieta: [dia('2026-12-20', { ader: 'fora' }), dia('2026-12-21', { ader: 'plano', plantao: true })]
  });
  const W = D.semanas(D.fonte(S), '2026-12-22', 3, [{ d: '2026-12-15', v: 82 }, { d: '2026-12-19', v: 81 }, { d: '2026-12-21', v: 80.6 }]);
  assert.deepEqual(W.map(w => w.ini), ['2026-12-21', '2026-12-14', '2026-12-07']);
  assert.deepEqual(W[0].prot, { media: 140, dias: 1 });
  assert.deepEqual(W[1].prot, { media: 110, dias: 2 });
  assert.deepEqual([W[0].ader.plano, W[0].ader.n, W[1].ader.fora], [1, 1, 1]);
  assert.deepEqual([W[0].peso.media, W[1].peso.media], [80.6, 81.5]);
  assert.deepEqual(W[2], { ini: '2026-12-07', fim: '2026-12-13', prot: { media: null, dias: 0 }, ader: { plano: 0, meio: 0, fora: 0, n: 0 }, peso: { media: null, n: 0 } });
});

test('aderência separada em plantão e folga; dias sem marcação ficam de fora', () => {
  const S = S0({ dieta: [
    dia('2026-12-18', { ader: 'plano', plantao: true }), dia('2026-12-17', { ader: 'fora', plantao: true }),
    dia('2026-12-16', { ader: 'plano' }), dia('2026-12-15', { ader: 'plano' }), dia('2026-12-14', { ader: 'meio' }),
    dia('2026-12-13', { plantao: true }) // plantão sem aderência
  ] });
  const A = D.aderencia(D.fonte(S), '2026-12-18', 30);
  assert.deepEqual(A.plantao, { plano: 1, meio: 0, fora: 1, n: 2, pouco: true });
  assert.deepEqual(A.folga, { plano: 2, meio: 1, fora: 0, n: 3, pouco: false });
});

test('favoritos: mais usados primeiro; editar o favorito não muda refeições antigas', () => {
  const S = S0({ favoritos: [{ id: 'f1', nome: 'Whey', g: 24 }, { id: 'f2', nome: 'Marmita', g: 40 }, { id: 'f3', nome: 'Atum', g: 25 }],
    refeicoes: [ref('a', '2026-12-17', 40, { fav: 'f2', nome: 'Marmita' }), ref('b', '2026-12-18', 40, { fav: 'f2', nome: 'Marmita' }), ref('c', '2026-12-18', 24, { fav: 'f1', nome: 'Whey' })] });
  assert.deepEqual(D.favoritos(S).map(f => f.nome), ['Marmita', 'Whey', 'Atum']);
  S.favoritos[1].g = 45;
  assert.equal(D.proteina(D.fonte(S), '2026-12-18'), 64);
});

test('sugestão de meta pela média de peso (1,6 a 2,2 g/kg), sem gravar nada', () => {
  assert.deepEqual(D.sugerirMeta(80), { peso: 80, min: 128, max: 176, sug: 145 });
  assert.equal(D.sugerirMeta(null), null);
  assert.equal(D.pesoMedio([{ d: '2026-12-10', v: 84 }, { d: '2026-12-16', v: 82 }, { d: '2026-12-18', v: 81 }], '2026-12-18'), 81.5);
  assert.equal(D.pesoMedio([{ d: '2026-11-01', v: 84 }], '2026-12-18'), 84);
  assert.equal(D.meta(S0()), null);
  assert.equal(D.meta(S0({ dietaCfg: [{ id: 'meta', g: 140 }] })), 140);
});

test('exemplos só aparecem enquanto não há registro próprio, e nunca sobem', () => {
  const S = S0({ refeicoes: [ref('e1', '2026-12-17', 90, { ex: true })], dieta: [{ id: 'ex-d-2026-12-17', ex: true, data: '2026-12-17', ader: 'plano' }] });
  assert.equal(D.proteina(D.fonte(S), '2026-12-17'), 90);
  S.refeicoes.push(ref('r1', '2026-12-18', 30));
  assert.equal(D.proteina(D.fonte(S), '2026-12-17'), null);
  const p = Dados.payload({ ...S, mods: [], sess: [], med: [], metas: [], watch: [], modelos: [] });
  assert.deepEqual(p.refeicoes.map(r => r.id), ['r1']);
  assert.deepEqual(p.dieta, []);
  assert.equal(Dados.isEmpty({ refeicoes: [ref('r1', '2026-12-18', 30)] }), false);  // só dieta já conta como dados
  assert.equal(Dados.isEmpty({ favoritos: [{ id: 'f', nome: 'Whey', g: 24 }], suplementos: [{ id: 's', nome: 'Creatina' }] }), true);
});

test('dia da dieta: campos diferentes se juntam sem perguntar; água soma os aparelhos', () => {
  const b = dia('2026-12-18', { ader: 'meio' });
  const l = dia('2026-12-18', { ader: 'plano', sup: { cre: true }, agua: { iphone: 600 } });
  const r = dia('2026-12-18', { ader: 'meio', plantao: true, sup: { vitd: true }, agua: { ipad: 500 } });
  const m = Dados.juntarDia(l, r, b);
  assert.deepEqual(m, { id: 'd-2026-12-18', data: '2026-12-18', ader: 'plano', plantao: true, sup: { cre: true, vitd: true }, agua: { iphone: 600, ipad: 500 } });
  assert.equal(D.agua(m), 1100);
  // o mesmo campo mudado para valores diferentes nos dois: aí pergunta
  assert.equal(Dados.juntarDia(dia('x', { ader: 'plano' }), dia('x', { ader: 'fora' }), dia('x', {})), undefined);
  // desmarcar num aparelho e marcar outro suplemento no outro
  const m2 = Dados.juntarDia(dia('x', { sup: {} }), dia('x', { sup: { cre: true, vitd: true } }), dia('x', { sup: { cre: true } }));
  assert.deepEqual(m2.sup, { vitd: true });
  // dois registros do mesmo dia (ids diferentes) viram um
  const f = Dados.fixDias([{ id: 'qualquer', data: '2026-12-18', ader: 'plano', agua: { a: 300 } }, { id: 'd-2026-12-18', data: '2026-12-18', plantao: true, agua: { b: 500 } }]);
  assert.deepEqual(f, [{ id: 'd-2026-12-18', data: '2026-12-18', ader: 'plano', agua: { a: 300, b: 500 }, plantao: true }]);
});
