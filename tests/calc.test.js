// Cálculos de emagrecimento, composição corporal e cargas (dados fictícios).
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../calc.js');

const HOJE = '2027-03-31';
const serie = (dias, f, passo = 1) => { const l = []; for (let i = dias; i >= 0; i -= passo) l.push({ data: C.addD(HOJE, -i), peso: f(i) }); return l; };
const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) < e, `${a} ≈ ${b}`);

test('peso aceita vírgula ou ponto e recusa texto', () => {
  assert.equal(C.parseNum('82,4'), 82.4); assert.equal(C.parseNum(' 82.45 '), 82.45); assert.equal(C.parseNum('82'), 82);
  for (const x of ['', 'abc', '82,4,1', '-3', '8 2kg']) assert.equal(C.parseNum(x), null, x);
});

test('média móvel de 7 dias usa só as pesagens da janela', () => {
  const ws = C.weights([{ data: '2027-03-20', peso: 90 }, { data: '2027-03-25', peso: 80 }, { data: '2027-03-31', peso: 82 }]);
  near(C.ma7(ws, HOJE).v, 81); assert.equal(C.ma7(ws, HOJE).n, 2);  // 20/03 fica de fora
  assert.equal(C.ma7(ws, '2027-03-21'), null);                       // só 1 pesagem na janela
});

test('perda constante: variação de 7 e 30 dias, ritmo e % por semana', () => {
  const S = C.summary(serie(60, i => 90 - (60 - i) * 0.1), HOJE);    // −0,1 kg/dia, pesando todo dia
  near(S.cur, 84 + 0.3, 1e-9);                                       // média de 84,6..84,0
  near(S.d7, -0.7, 1e-9); near(S.d30, -3, 1e-9);
  near(S.rate, -0.7, 1e-9);
  near(S.pct, -0.7 / 84.3 * 100, 1e-9);
});

test('distância da meta e semanas no ritmo atual (só no sentido certo)', () => {
  const med = serie(60, i => 90 - (60 - i) * 0.1);
  const S = C.summary(med, HOJE, 80);
  near(S.goal.falta, 4.3, 1e-9); near(S.goal.semanas, 4.3 / 0.7, 1e-9);
  const sub = C.summary(serie(60, i => 70 + (60 - i) * 0.1), HOJE, 60);  // ganhando peso com meta de perder
  assert.equal(sub.goal.semanas, null);
});

test('com poucos dados não estima: explica o motivo', () => {
  const um = C.summary([{ data: HOJE, peso: 80 }], HOJE, 75);
  assert.equal(um.cur, null); assert.match(um.why.cur, /1 pesagem/);
  assert.equal(um.d7, null); assert.equal(um.d30, null); assert.equal(um.rate, null);
  assert.ok(um.why.rate);
  assert.equal(um.goal.base, 'ultima'); assert.equal(um.goal.semanas, null);
  const curto = C.summary(serie(8, i => 80 - i * 0.01), HOJE);       // 9 dias: sem 30 dias nem ritmo
  assert.notEqual(curto.cur, null); assert.equal(curto.d30, null); assert.equal(curto.rate, null);
  const vazio = C.summary([], HOJE);
  assert.equal(vazio.last, null); assert.match(vazio.why.cur, /Nenhuma/);
});

test('linha da média: um ponto por pesagem com 2+ pesagens na janela', () => {
  const ws = C.weights(serie(10, () => 80, 3)); // a cada 3 dias
  const l = C.maSeries(ws, C.addD(HOJE, -10), HOJE);
  assert.ok(l.length >= 2); assert.ok(l.every(p => p.v === 80));
  assert.equal(C.maSeries(C.weights([{ data: HOJE, peso: 80 }]), C.addD(HOJE, -30), HOJE).length, 0);
});

test('massa gorda e magra só com peso e gordura do mesmo dia', () => {
  const c = C.comp([{ data: '2027-03-01', peso: 80, gordura: 25 }, { data: '2027-03-02', peso: 79 }, { data: '2027-03-03', gordura: 24 },
    { data: '2027-03-10', peso: 78, gordura: 22.5 }]);
  assert.deepEqual(c.map(x => x.d), ['2027-03-01', '2027-03-10']);
  assert.equal(c[0].gorda, 20); assert.equal(c[0].magra, 60);
  assert.equal(c[1].gorda, 17.55); assert.equal(c[1].magra, 60.45);
  const ch = C.change(c, 'magra', '2027-03-01'); near(ch.delta, 0.45, 1e-9);
});

test('carga anterior e recorde (inclui textos antigos sem mudá-los)', () => {
  const sess = [
    { id: 'a', data: '2027-03-01', ativ: [{ n: 'Supino reto', d: '4×10 · 50 kg' }] },
    { id: 'b', data: '2027-03-08', exs: [{ n: 'supino  reto', s: 4, r: 10, kg: 55 }] },
    { id: 'c', data: '2027-03-15', exs: [{ n: 'Supino reto', s: 4, r: 8, kg: 52.5 }] }
  ];
  assert.deepEqual(C.parseLegacy('3x12 - 22,5kg'), { s: 3, r: 12, kg: 22.5 });
  assert.equal(sess[0].ativ[0].d, '4×10 · 50 kg');
  const p = C.previous(sess, 'Supino Reto', { data: '2027-03-20' });
  assert.equal(p.kg, 52.5); assert.equal(p.data, '2027-03-15');
  assert.equal(C.previous(sess, 'Supino reto', { data: '2027-03-08', id: 'b' }).kg, 50); // texto antigo
  assert.deepEqual(C.record(sess, 'Supino reto', 57.5, { data: '2027-03-20' }), { kg: 57.5, antes: 55, data: '2027-03-08' });
  assert.equal(C.record(sess, 'Supino reto', 55, { data: '2027-03-20' }), null);   // igualar não é recorde
  assert.equal(C.record(sess, 'Remada', 40, { data: '2027-03-20' }), null);        // primeira vez não é recorde
  assert.equal(C.record(sess, 'Supino reto', 55, { data: '2027-03-08', id: 'b' }).antes, 50); // no dia, era recorde
});
