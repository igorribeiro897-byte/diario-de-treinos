// Importação do Apple Watch (texto do Atalhos e CSV). Todos os dados são fictícios.
const test = require('node:test');
const assert = require('node:assert/strict');
const I = require('../importa.js');
const Dados = require('../dados.js');

const HOJE = '2026-12-18';
let n = 0;
const ctx = (agora = '2026-12-18T10:00:00.000Z') => ({ hoje: HOJE, agora, uid: () => 'id' + (++n) });
const base = () => ({
  mods: [{ id: 'mu', nome: 'Musculação', cor: '#000', reg: 'forca' }, { id: 'cf', nome: 'CrossFit', cor: '#111', reg: 'wod' }, { id: 'co', nome: 'Corrida', cor: '#222' }],
  sess: [], med: [], metas: [], watch: [], modelos: []
});
const importa = (S, txt, esc, c) => I.aplicar(S, I.ler(txt, HOJE), esc, c || ctx());

const TXT = `# diario-treinos
passos;2026-12-16;9.120
ativas;2026-12-16;540,5
repouso;2026-12-16;1.700
fcr;2026-12-16;58 bpm
peso;2026-12-16;82,4 kg
gordura;2026-12-16;0,221
passos;2026-12-18;3120
ativas;2026-12-18;180
treino;2026-12-16 07:30;Treino de Força Tradicional;55;420;;128;165
treino;2026-12-16 18:05;Outdoor Run;31,5;350,2;5,21;151;178
linha qualquer
`;

test('lê o texto do Atalhos: vírgula ou ponto, unidades, milhar e % de gordura em fração', () => {
  const R = I.ler(TXT, HOJE);
  assert.equal(R.fonte, 'atalho');
  assert.deepEqual(R.dias['2026-12-16'], { passos: 9120, mov: 541, kcalRep: 1700, fcr: 58 });
  assert.deepEqual(R.pesos['2026-12-16'], { peso: 82.4, gordura: 22.1 });
  assert.equal(R.treinos.length, 2);
  assert.deepEqual(R.treinos[1], { data: '2026-12-16', hora: '18:05', tipo: { id: 'corrida', nome: 'Corrida', reg: '' }, texto: 'Outdoor Run', dur: 32, kcal: 350, dist: 5.21, fc: 151, fcMax: 178 });
  assert.equal(R.ignoradas.length, 1);
  assert.equal(I.num('82.400', 400), 82.4);
  assert.equal(I.num('1.234,5'), 1234.5);
  assert.equal(I.dataHora('18 de dez. de 2026 às 07:30').hora, '07:30');
  assert.deepEqual(I.dataHora('Dec 18, 2026 at 7:05 PM'), { data: '2026-12-18', hora: '19:05' });
  assert.deepEqual(I.dataHora('18/12/2026'), { data: '2026-12-18', hora: null });
  assert.equal(I.tipo('Functional Strength Training').id, I.tipo('Treino de força funcional').id);
  assert.equal(I.tipo('Cross Training').id, 'crossTraining');
});

test('texto inválido não grava nada e explica o formato', () => {
  for (const t of ['', 'oi\ntudo bem?', 'passos;ontem;100', 'peso;2026-12-18;abc', 'Data;Coisa\n2026-12-18;1']) {
    const S = base(), antes = JSON.stringify(S), R = I.ler(t, HOJE);
    assert.ok(R.erro, t);
    assert.equal(R.total, 0);
    assert.equal(JSON.stringify(S), antes);
  }
  const R = I.ler('passos;2027-01-05;100\npeso;2026-12-18;900', HOJE);  // futuro e fora do normal
  assert.equal(R.total, 0);
  assert.deepEqual(R.ignoradas.map(x => x.motivo).sort(), ['data no futuro', 'valor fora do normal']);
});

test('reimportar o mesmo texto não duplica nada nem muda o que já está igual', () => {
  const S = base();
  const r1 = importa(S, TXT);
  assert.equal(r1.n.novos, 5); // 2 dias, 1 medida e 2 treinos
  const snap = JSON.stringify(S);
  const r2 = importa(S, TXT, {}, ctx('2026-12-18T11:00:00.000Z'));
  assert.equal(JSON.stringify(S), snap);
  assert.equal(r2.n.novos + r2.n.atualizados, 0);
  assert.deepEqual(S.watch.map(w => w.id).sort(), ['w-2026-12-16', 'w-2026-12-18']);
  assert.deepEqual(S.med.map(m => m.id), ['m-2026-12-16']);
  assert.deepEqual(S.sess.map(s => s.id).sort(), ['aw-202612160730-forcaTradicional', 'aw-202612161805-corrida']);
  assert.equal(S.sess.find(s => s.id.endsWith('corrida')).mod, 'co');
  assert.equal(S.sess.find(s => s.id.endsWith('Tradicional')).mod, 'mu');
  // texto colado duas vezes de uma vez também não soma
  const R = I.ler(TXT + '\n' + TXT, HOJE);
  assert.equal(R.dias['2026-12-16'].passos, 9120);
  assert.ok(R.repetidas > 0);
});

test('o dia de hoje é parcial: reimportar atualiza; o que eu digitei fica', () => {
  const S = base();
  importa(S, 'passos;2026-12-18;3120\nativas;2026-12-18;180');
  const w = S.watch.find(x => x.data === HOJE);
  w.mov = 200;                                   // digitado pela pessoa
  const r = importa(S, 'passos;2026-12-18;8450\nativas;2026-12-18;520', {}, ctx('2026-12-18T20:00:00.000Z'));
  assert.equal(w.passos, 8450);
  assert.equal(w.mov, 200);
  assert.deepEqual(r.dias[0].mant, [{ campo: 'mov', seu: 200, novo: 520 }]);
  assert.equal(r.dias[0].parcial, true);
  // com "substituir" marcado, o valor digitado é trocado
  importa(S, 'ativas;2026-12-18;530', { substituir: true }, ctx('2026-12-18T21:00:00.000Z'));
  assert.equal(w.mov, 530);
});

test('peso diferente do anotado no dia: fica o meu e a prévia avisa', () => {
  const S = base();
  S.med.push({ id: 'm-2026-12-16', data: '2026-12-16', peso: 82.0, cintura: 90 });
  const r = importa(S, 'peso;2026-12-16;82,4\ngordura;2026-12-16;22,1\npeso;2026-12-17;81,9');
  assert.equal(S.med[0].peso, 82.0);
  assert.equal(S.med[0].gordura, 22.1);          // o que estava vazio foi completado
  assert.equal(S.med[0].cintura, 90);
  assert.deepEqual(r.avisos.filter(a => a.tipo === 'medida'), [{ tipo: 'medida', data: '2026-12-16', campo: 'peso', seu: 82, novo: 82.4 }]);
  assert.equal(S.med.find(m => m.data === '2026-12-17').peso, 81.9);
  // peso igual ao digitado não gera aviso
  assert.equal(importa(S, 'peso;2026-12-16;82').avisos.length, 0);
  // várias pesagens no dia: vale a mais tarde
  assert.equal(I.ler('peso;2026-12-15 21:00;80\npeso;2026-12-15 07:00;79,5', HOJE).pesos['2026-12-15'].peso, 80);
});

test('dois treinos no mesmo dia viram dois registros; sem hora também', () => {
  const S = base();
  importa(S, 'treino;2026-12-16 07:00;Corrida;30;300\ntreino;2026-12-16 19:00;Corrida;20;200');
  assert.equal(S.sess.length, 2);
  const T = base();
  importa(T, 'treino;2026-12-16;Corrida;30;300\ntreino;2026-12-16;Corrida;20;200');
  assert.deepEqual(T.sess.map(s => s.id).sort(), ['aw-20261216-corrida', 'aw-20261216-corrida-2']);
  importa(T, 'treino;2026-12-16;Corrida;30;300\ntreino;2026-12-16;Corrida;20;200');
  assert.equal(T.sess.length, 2);
});

test('treino digitado no mesmo dia e modalidade: junta mantendo exercícios, WOD, esforço e anotações', () => {
  const S = base();
  const manual = { id: 'man1', data: '2026-12-16', mod: 'mu', dur: 60, esf: 8, kcal: null, fc: null, obs: 'perna pesada', ativ: [],
    exs: [{ n: 'Agachamento', s: 4, r: 8, kg: 80 }] };
  const wod = { id: 'man2', data: '2026-12-17', mod: 'cf', dur: 45, esf: 9, kcal: 500, wod: { nome: 'Fran', tipo: 'For time', res: '8:30' } };
  S.sess.push(manual, wod);
  const txt = 'treino;2026-12-16 07:30;Traditional Strength Training;55;420;;128;165\ntreino;2026-12-17 18:00;Cross Training;44;480;;150;182';
  const r = importa(S, txt);
  assert.equal(S.sess.length, 2);                // nada a mais: os dois foram juntados
  assert.equal(r.n.juntados, 2);
  assert.deepEqual({ ...manual, imp: undefined }, { id: 'man1', data: '2026-12-16', mod: 'mu', dur: 60, esf: 8, kcal: 420, fc: 128, fcMax: 165, obs: 'perna pesada', ativ: [],
    exs: [{ n: 'Agachamento', s: 4, r: 8, kg: 80 }], aw: 'aw-202612160730-forcaTradicional', apple: 'Traditional Strength Training', imp: undefined });
  assert.equal(wod.kcal, 500);                   // kcal digitada fica
  assert.equal(wod.fc, 150);
  assert.deepEqual(wod.wod, { nome: 'Fran', tipo: 'For time', res: '8:30' });
  // reimportar não cria outro nem mexe
  const snap = JSON.stringify(S);
  importa(S, txt, {}, ctx('2026-12-18T12:00:00.000Z'));
  assert.equal(JSON.stringify(S), snap);
  // sem juntar: vira registro separado
  const T = base(); T.sess.push({ id: 'man1', data: '2026-12-16', mod: 'mu', dur: 60, esf: 8, ativ: [] });
  const r2 = importa(T, txt, { juntar: { 'aw-202612160730-forcaTradicional': false } });
  assert.equal(T.sess.length, 3);
  assert.equal(r2.treinos[0].podeJuntar.id, 'man1');
});

test('tipos da Apple viram modalidades: pergunta só na primeira vez e lembra (em português ou inglês)', () => {
  const S = base();
  const r1 = importa(S, 'treino;2026-12-16 07:30;Yoga;40;120\ntreino;2026-12-16 09:00;Pilates;50;180', { mapa: { pilates: '' } });
  assert.deepEqual(r1.tipos.map(t => [t.id, t.conhecido]), [['yoga', false], ['pilates', false]]);
  assert.ok(S.mods.some(m => m.nome === 'Yoga'));     // modalidade criada
  assert.equal(S.sess.length, 1);                      // pilates: "não importar"
  const r2 = importa(S, 'treino;2026-12-17 07:30;Ioga;40;120\ntreino;2026-12-17 09:00;Pilates;50;180');
  assert.deepEqual(r2.tipos.map(t => [t.id, t.conhecido]), [['yoga', true], ['pilates', true]]);
  assert.equal(S.mods.filter(m => m.nome === 'Yoga').length, 1);
  assert.equal(r2.treinos.find(t => t.tipo === 'Pilates').status, 'ignorado');
  // a escolha vai junto na sincronização, e modalidades repetidas reapontam o mapa
  const p = Dados.payload(S);
  assert.deepEqual(p.mapaWatch.map(m => m.id).sort(), ['pilates', 'yoga']);
  assert.equal(r1.tipos[0].sugestao, null);
  assert.equal(I.sugerir(I.tipo('Functional Strength Training'), base().mods), 'mu');
  assert.equal(I.sugerir(I.tipo('HIIT'), base().mods), 'cf');
});

test('CSV: continua lendo os dias e agora aceita peso, % de gordura e treinos do Health Auto Export', () => {
  const S = base();
  const csv = 'Data;Movimento;Passos;Peso (kg);Gordura corporal (%);Índice de massa corporal\n16/12/2026;540;9.120;82,4;22,1;25\n17/12/2026;610;10.002;;;';
  const r = importa(S, csv);
  assert.equal(r.n.dias, 2);
  assert.deepEqual(S.watch.find(w => w.data === '2026-12-16').passos, 9120);
  assert.deepEqual(S.med.map(m => [m.data, m.peso, m.gordura]), [['2026-12-16', 82.4, 22.1]]);
  const hae = 'Workout Type,Start,End,Duration,Active Energy (kcal),Distance (km),Avg Heart Rate (count/min),Max Heart Rate (count/min)\n' +
    'Traditional Strength Training,2026-12-16 07:30:05 -0300,2026-12-16 08:25:10 -0300,0:55:05,420.3,,128,165\n' +
    'Outdoor Run,2026-12-16 18:05:00 -0300,2026-12-16 18:36:30 -0300,,350,5.21,151,178';
  const R = I.ler(hae, HOJE);
  assert.equal(R.fonte, 'csv');
  assert.deepEqual(R.treinos.map(t => [t.hora, t.tipo.id, t.dur, t.kcal, t.dist, t.fc, t.fcMax]),
    [['07:30', 'forcaTradicional', 55, 420, undefined, 128, 165], ['18:05', 'corrida', 31, 350, 5.21, 151, 178]]);
  // o mesmo treino vindo do Atalhos e do CSV tem o mesmo id
  importa(S, hae);
  importa(S, 'treino;2026-12-16 07:30;Treino de força tradicional;55;420;;128;165');
  assert.equal(S.sess.length, 2);
});

test('dados.js: treino juntado em outro aparelho substitui o avulso; importações se juntam sem conflito', () => {
  const sess = [
    { id: 'man1', data: '2026-12-16', mod: 'mu', dur: 60, aw: 'aw-1', kcal: null },
    { id: 'aw-1', data: '2026-12-16', mod: 'mu', dur: 55, kcal: 420, fc: 128, imp: { dur: 55, kcal: 420, fc: 128 } }
  ];
  const out = Dados.fixJuntados(sess);
  assert.deepEqual(out.map(s => s.id), ['man1']);
  assert.equal(out[0].kcal, 420); assert.equal(out[0].dur, 60); assert.equal(out[0].fc, 128); // completa só o vazio
  const l = { id: 'w-1', data: '2026-12-18', passos: 3000, mov: 200, imp: { passos: 3000, mov: 180, em: '2026-12-18T10:00Z' } };
  const r = { id: 'w-1', data: '2026-12-18', passos: 9000, mov: 520, imp: { passos: 9000, mov: 520, em: '2026-12-18T20:00Z' } };
  const m = Dados.juntarImportados('watch', l, r, undefined);
  assert.equal(m.passos, 9000);   // os dois importados: vale o mais recente
  assert.equal(m.mov, 200);       // digitado vence importado
  const d1 = { id: 'w-1', data: 'x', mov: 200, imp: {} }, d2 = { id: 'w-1', data: 'x', mov: 300, imp: {} };
  assert.equal(Dados.juntarImportados('watch', d1, d2, {}), undefined); // dois digitados diferentes: conflito normal
  assert.equal(Dados.juntarImportados('metas', l, r, {}), undefined);
});

test('calorias: vírgula é sempre decimal, "0," e "0." também; soma com decimais e arredonda só no fim', () => {
  assert.deepEqual(I.kcalNum('0,512', 'mil'), { v: 0.512, amb: false });
  assert.deepEqual(I.kcalNum('0.512', 'mil'), { v: 0.512, amb: false });
  assert.deepEqual(I.kcalNum('8,512', 'mil'), { v: 8.512, amb: false });
  assert.deepEqual(I.kcalNum('1.702,345', 'dec'), { v: 1702.345, amb: false });
  assert.deepEqual(I.kcalNum('1,702.345', 'mil'), { v: 1702.345, amb: false });
  assert.deepEqual(I.kcalNum('540,5 kcal', 'mil'), { v: 540.5, amb: false });
  const R = I.ler('ativas;18/12/2026;0,512\nativas;18/12/2026;8,512\nativas;18/12/2026;540,25\nrepouso;18/12/2026;1.702,345\npassos;18/12/2026;9.120\npassos;17/12/2026;9,120', HOJE);
  assert.deepEqual(R.dias['2026-12-18'], { mov: 549, kcalRep: 1702, passos: 9120 }); // 549,274: arredondar cada linha daria 550
  assert.equal(R.dias['2026-12-17'].passos, 9120);  // passos continuam com milhar
  assert.equal(R.ambiguos, undefined);
  assert.equal(I.ler('ativas;18/12/2026;0,512', HOJE).dias['2026-12-18'].mov, 1);
  const T = I.ler('treino;2026-12-16 07:30;Corrida;30;8,512;;150;170\ntreino;2026-12-16 08:30;Corrida;30;0.9;;150;170', HOJE);
  assert.deepEqual(T.treinos.map(t => t.kcal), [9, 1]);
});

test('calorias "1.702" (ambíguo): decide pelo texto inteiro e avisa na prévia', () => {
  // vírgula decimal em outras linhas: o ponto é milhar
  const A = I.ler('repouso;17/12/2026;1.702\npeso;17/12/2026;82,4', HOJE);
  assert.equal(A.dias['2026-12-17'].kcalRep, 1702);
  assert.deepEqual(A.ambiguos, { n: 1, ex: [{ texto: '1.702', v: 1702 }], ponto: 'mil', motivo: 'virgula', pista: '82,4' });
  // ponto decimal em outras linhas (inclusive "0.512"): o ponto é decimal
  const B = I.ler('ativas;17/12/2026;1.702\nativas;16/12/2026;0.512\nativas;15/12/2026;540.25', HOJE);
  assert.equal(B.dias['2026-12-17'].mov, 2);
  assert.equal(B.ambiguos.ponto, 'dec');
  // sem pista: padrão brasileiro (milhar), também avisado; passos não servem de pista
  const C = I.ler('repouso;17/12/2026;1.702\npassos;17/12/2026;9.120\nativas;17/12/2026;540', HOJE);
  assert.equal(C.dias['2026-12-17'].kcalRep, 1702);
  assert.equal(C.ambiguos.motivo, 'padrao');
  // texto com vírgula e ponto decimais misturados
  assert.equal(I.ler('repouso;17/12/2026;1.702\npeso;17/12/2026;82,4\nativas;16/12/2026;540.5', HOJE).ambiguos.motivo, 'misto');
  // CSV também: ";" com vírgula decimal → milhar; Health Auto Export com ponto decimal → decimal
  const D = I.ler('Data;Calorias em repouso;Peso\n17/12/2026;1.702;82,4', HOJE);
  assert.equal(D.dias['2026-12-17'].kcalRep, 1702); assert.equal(D.ambiguos.ponto, 'mil');
  const E = I.ler('Workout Type,Start,Duration,Active Energy (kcal),Avg Heart Rate (count/min)\nYoga,2026-12-16 07:00,40,1.702,98.5', HOJE);
  assert.equal(E.treinos[0].kcal, 2); assert.equal(E.ambiguos.ponto, 'dec');
});
