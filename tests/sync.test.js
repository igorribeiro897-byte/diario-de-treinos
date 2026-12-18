// Testes da sincronização: regras dos dados, junção, criptografia, cliente REST e motor.
// Só dados fictícios.
const test = require('node:test');
const assert = require('node:assert/strict');
const Sync = require('../sync.js');
const Importa = require('../importa.js');
const Dados = require('../dados.js');

const mod = (id, nome) => ({ id, nome, cor: '#2347d8' });
const sess = (id, mod, data, dur, extra) => ({ id, data, mod, dur, esf: 6, ativ: [{ n: 'Agachamento', d: '4x10' }], obs: '', ...extra });
const med = (id, data, peso) => ({ id, data, peso });
const dia = (data, extra) => ({ id: 'qualquer-' + Math.random(), data, passos: 8000, ...extra });
// Estado do app num aparelho (com campos que não sincronizam).
const app = extra => ({ v: 2, mods: [mod('m-yoga', 'Yoga'), mod('m-corr', 'Corrida')], sess: [], med: [], metas: [], watch: [],
  exemplo: false, ui: { med: 'peso', wk: 'passos' }, lastBackup: '2026-12-01T10:00:00.000Z', ...extra });
const ids = l => l.map(x => x.id).sort();

/* ---------- o que sobe ---------- */
test('sobem os registros (com versão do formato); exemplos, ui e data do backup ficam no aparelho', () => {
  const S = app({ exemplo: true, sess: [sess('s1', 'm-yoga', '2026-12-01', 60), sess('ex1', 'm-yoga', '2026-11-01', 30, { ex: true })],
    med: [med('e2', '2026-11-01', 80), med('d2', '2026-12-01', 79)].map((x, i) => i ? x : { ...x, ex: true }),
    watch: [{ ...dia('2026-11-02'), ex: true }], metas: [{ id: 'g1', ex: true, tipo: 'sessoes', alvo: 4, mod: '' }] });
  const p = Dados.payload(S);
  assert.deepEqual(Object.keys(p).sort(), ['ajustes', 'dieta', 'dietaCfg', 'favoritos', 'fmt', 'mapaWatch', 'med', 'metas', 'modelos', 'mods', 'refeicoes', 'sess', 'sessoesWatch', 'suplementos', 'watch']);
  assert.equal(p.fmt, Dados.FMT);
  assert.deepEqual(ids(p.sess), ['s1']);
  assert.deepEqual(p.med.map(m => m.data), ['2026-12-01']);
  assert.equal(p.watch.length, 0); assert.equal(p.metas.length, 0);
  assert.ok(!JSON.stringify(p).includes('lastBackup') && !JSON.stringify(p).includes('"ui"'));
});

test('exemplo antigo sem marca (exLegacy) bloqueia o envio até a pessoa decidir', () => {
  assert.ok(Dados.legacyBlocked(app({ exemplo: true, exLegacy: true })));
  assert.ok(!Dados.legacyBlocked(app({ exemplo: false, exLegacy: true })));
  assert.ok(!Dados.legacyBlocked(app()));
});

test('dia do Watch tem id fixo pela data; o mesmo dia não se repete', () => {
  const p = Dados.normalize({ watch: [dia('2026-12-02', { passos: 9000 }), dia('2026-12-01'), dia('2026-12-02', { sono: 420 })] });
  assert.deepEqual(p.watch.map(w => w.id), ['w-2026-12-01', 'w-2026-12-02']);
  assert.equal(p.watch[1].passos, 9000); assert.equal(p.watch[1].sono, 420); // o segundo só completa campos vazios
});

test('modalidades de mesmo nome viram uma só e treinos e metas são reapontados', () => {
  const p = Dados.normalize({ mods: [mod('b2', 'Musculação'), mod('a1', ' musculacao '), mod('c3', 'Yoga')],
    sess: [sess('s1', 'b2', '2026-12-01', 50), sess('s2', 'a1', '2026-12-02', 40)], metas: [{ id: 'g', tipo: 'sessoes', alvo: 2, mod: 'b2' }] });
  assert.deepEqual(ids(p.mods), ['a1', 'c3']);
  assert.deepEqual(p.sess.map(s => s.mod), ['a1', 'a1']);
  assert.equal(p.metas[0].mod, 'a1');
  assert.deepEqual(ids(p.sess), ['s1', 's2']); // treinos manuais mantêm o próprio id
});

test('dados da nuvem tiram os exemplos; nuvem vazia mantém exemplos com as modalidades certas', () => {
  const local = app({ exemplo: true, mods: [mod('loc-yoga', 'Yoga')], sess: [sess('ex1', 'loc-yoga', '2026-11-01', 30, { ex: true })] });
  const cheio = Dados.combine(local, { mods: [mod('nuv-yoga', 'Yoga')], sess: [sess('s1', 'nuv-yoga', '2026-12-01', 60)] });
  assert.deepEqual(ids(cheio.sess), ['s1']); assert.equal(cheio.exemplo, false);
  assert.deepEqual(cheio.ui, local.ui); assert.equal(cheio.lastBackup, local.lastBackup);
  const vazio = Dados.combine(local, { mods: [mod('nuv-yoga', 'Yoga')] });
  assert.equal(vazio.sess[0].id, 'ex1'); assert.equal(vazio.sess[0].mod, 'nuv-yoga');
});

/* ---------- junção ---------- */
test('mudanças em itens diferentes são juntadas sem perder nenhuma', () => {
  const base = Dados.normalize(app({ sess: [sess('a', 'm-yoga', '2026-12-01', 60), sess('b', 'm-corr', '2026-12-02', 30)] }));
  const local = Dados.normalize(app({ sess: [sess('a', 'm-yoga', '2026-12-01', 75), sess('b', 'm-corr', '2026-12-02', 30), sess('c', 'm-yoga', '2026-12-03', 20)] }));
  const remote = Dados.normalize(app({ sess: [sess('a', 'm-yoga', '2026-12-01', 60), sess('d', 'm-corr', '2026-12-04', 45)] }));
  const { merged, conflicts } = Sync.merge3(base, local, remote);
  assert.equal(conflicts.length, 0);
  assert.deepEqual(merged.sess.map(t => [t.id, t.dur]), [['a', 75], ['c', 20], ['d', 45]]);
});

/* ---------- criptografia ---------- */
const FAST = { name: 'PBKDF2-SHA256', iter: 1000, salt: 'AAECAwQFBgcICQoLDA0ODw==' };

test('criptografa com o identificador deste app; frase errada não abre', async () => {
  assert.equal(Sync.AAD, 'diario-treinos|v1|');
  const k = await Sync.deriveKey('girafa azul pula muro', FAST);
  const env = await Sync.seal(k, FAST, { obs: 'treino fictício' }, 'user-1');
  assert.ok(!JSON.stringify(env).includes('fictício'));
  assert.deepEqual(await Sync.open(k, env, 'user-1'), { obs: 'treino fictício' });
  const errada = await Sync.deriveKey('girafa azul pula mura', FAST);
  await assert.rejects(Sync.open(errada, env, 'user-1'), e => e.code === 'bad-phrase');
  await assert.rejects(Sync.open(k, env, 'user-2'), e => e.code === 'bad-phrase'); // outro usuário
});

test('dados cifrados pelo outro app (outro identificador) não abrem aqui', async () => {
  const k = await Sync.deriveKey('girafa azul pula muro', FAST);
  const te = new TextEncoder(), iv = new Uint8Array(12);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: te.encode('minhas-financas|v1|user-1') }, k, te.encode('{"a":1}'));
  const env = { v: 1, alg: 'AES-256-GCM', kdf: FAST, iv: Sync.b64(iv), ct: Sync.b64(new Uint8Array(ct)) };
  await assert.rejects(Sync.open(k, env, 'user-1'), e => e.code === 'bad-phrase');
});

test('regras da frase-senha', () => {
  assert.match(Sync.phraseProblem('curta'), /12 caracteres/);
  assert.match(Sync.phraseProblem('SenhaFicticia#2027', 'SenhaFicticia#2027'), /diferente da senha/);
  assert.equal(Sync.phraseProblem('girafa azul pula muro', 'SenhaFicticia#2027'), '');
  assert.equal(Sync.newKdf().iter, 600000);
});

/* ---------- cliente REST ---------- */
function fakeFetch(handler) {
  const calls = [];
  const f = async (url, o) => {
    calls.push({ url, ...o, body: o.body && JSON.parse(o.body) });
    const [status, data] = await handler(url, o, calls.length);
    return { ok: status < 400, status, text: async () => data === undefined ? '' : JSON.stringify(data) };
  };
  f.calls = calls; return f;
}
const URL0 = 'https://exemplo.supabase.co', KEY0 = 'sb_publishable_teste';
const loginResp = exp => ({ access_token: 'tok1', refresh_token: 'ref1', expires_at: exp, user: { id: 'u1', email: 'pessoa@exemplo.com' } });

test('cliente usa a tabela treinos, sem cache, e não tem cadastro', async () => {
  const f = fakeFetch(async (url, o) => url.includes('/auth/') ? [200, loginResp(9e9)] : o.method === 'PATCH' ? [200, []] : [200, [{ rev: 3, enc: { v: 1 }, device: 'iPhone' }]]);
  const c = Sync.createClient({ url: URL0, key: KEY0, fetch: f });
  assert.equal(c.signUp, undefined); assert.equal(c.recover, undefined); assert.equal(c.updatePassword, undefined);
  await c.signIn('pessoa@exemplo.com', 'senha-ficticia');
  assert.equal(f.calls[0].headers.Authorization, undefined);
  assert.equal((await c.getRow()).rev, 3);
  assert.match(f.calls[1].url, /\/rest\/v1\/treinos\?select=rev,enc,device,updated_at&user_id=eq\.u1$/);
  assert.equal(f.calls[1].headers.Authorization, 'Bearer tok1');
  assert.equal(await c.updateRow(7, { v: 1 }, 'iPhone'), null);
  assert.match(f.calls[2].url, /\/rest\/v1\/treinos\?user_id=eq\.u1&rev=eq\.7$/);
  assert.equal(f.calls[2].body.rev, 8);
  assert.ok(f.calls.every(x => x.cache === 'no-store'));
});

test('sem internet vira erro "offline"; sessão inválida desloga', async () => {
  const off = Sync.createClient({ url: URL0, key: KEY0, fetch: async () => { throw new TypeError('Failed to fetch'); } });
  off.useSession(loginResp(9e9));
  await assert.rejects(off.getRow(), e => e.code === 'offline');
  const f = fakeFetch(async url => url.includes('refresh') ? [400, { error_code: 'refresh_token_not_found' }] : [401, { message: 'JWT expired' }]);
  const c = Sync.createClient({ url: URL0, key: KEY0, fetch: f });
  c.useSession(loginResp(9e9));
  await assert.rejects(c.getRow(), e => e.code === 'auth');
  assert.equal(c.session(), null);
});

/* ---------- motor (Supabase falso com as regras do banco: uma linha por conta, rev sobe de 1 em 1) ---------- */
function fakeCloud() {
  const rows = {}, writes = [];
  let online = true;
  const net = () => { if (!online) throw Object.assign(new Error('Sem conexão'), { code: 'offline' }); };
  return {
    rows, writes, setOnline(v) { online = v; },
    api(user) {
      return {
        async getRow() { net(); return rows[user] ? JSON.parse(JSON.stringify(rows[user])) : null; },
        async insertRow(enc, device) { net(); if (rows[user]) return null; rows[user] = { rev: 1, enc, device }; writes.push('insert'); return { ...rows[user] }; },
        async updateRow(rev, enc, device) { net(); if (!rows[user] || rows[user].rev !== rev) return null; rows[user] = { rev: rev + 1, enc, device }; writes.push('update'); return { ...rows[user] }; }
      };
    }
  };
}
// Um aparelho: estado do app (com exemplos e preferências), meta da sincronização e respostas da pessoa.
// A nuvem guarda o envelope cifrado de verdade (AES-GCM com chave de teste).
function device(cloud, user, S, answers, phrase) {
  const d = { S, meta: null, asked: [], answers: answers || {} };
  const ui = {
    async beforeFirst() { d.asked.push('backup'); return d.answers.backup !== false; },
    async chooseFirst() { d.asked.push('first'); return d.answers.first || null; },
    async emptyLocal() { d.asked.push('empty'); return d.answers.empty || null; },
    async resolve(c) { d.asked.push('conflict:' + c.length); d.lastConflicts = c; return d.answers.resolve ? c.map(() => d.answers.resolve) : null; }
  };
  const keyP = Sync.deriveKey(phrase || 'girafa azul pula muro', FAST);
  d.engine = Sync.createEngine({
    api: cloud.api(user), device: 'teste',
    seal: async s => Sync.seal(await keyP, FAST, s, user), open: async e => Sync.open(await keyP, e, user),
    getLocal: () => Dados.payload(d.S), setLocal: s => { d.S = Dados.combine(d.S, s); },
    getMeta: () => d.meta, setMeta: m => { d.meta = m; },
    normalize: Dados.normalize, tooNew: Dados.tooNew, adopt: Dados.adopt, auto: Dados.autoMerge, isEmpty: Dados.isEmpty, ui
  });
  d.run = () => d.engine.run();
  return d;
}
const cloudData = async (cloud, user, phrase) => Sync.open(await Sync.deriveKey(phrase || 'girafa azul pula muro', FAST), cloud.rows[user].enc, user);

test('primeira sincronização pede backup antes de gravar; exemplos e preferências não sobem', async () => {
  const cloud = fakeCloud();
  const A = device(cloud, 'u1', app({ exemplo: true, sess: [sess('s1', 'm-yoga', '2026-12-01', 60), sess('ex1', 'm-yoga', '2026-11-01', 30, { ex: true })] }));
  A.answers.backup = false;
  assert.equal((await A.run()).status, 'cancelled');
  assert.equal(cloud.writes.length, 0);
  A.answers.backup = true;
  assert.equal((await A.run()).status, 'uploaded');
  const c = await cloudData(cloud, 'u1');
  assert.deepEqual(ids(c.sess), ['s1']);
  assert.equal(c.ui, undefined); assert.equal(c.lastBackup, undefined);
  assert.ok(A.S.sess.some(s => s.id === 'ex1')); // o exemplo continua neste aparelho
});

test('dois aparelhos: mudanças feitas offline nos dois são juntadas sem perder nada', async () => {
  const cloud = fakeCloud();
  const A = device(cloud, 'u1', app({ sess: [sess('a', 'm-yoga', '2026-12-01', 60)] }), { backup: true });
  await A.run();
  const B = device(cloud, 'u1', app({ mods: [mod('outro-id', 'Corrida')] }), { backup: true });
  assert.equal((await B.run()).status, 'pulled'); // aparelho novo e vazio recebe a nuvem, sem gravar
  assert.equal(cloud.writes.length, 1);
  cloud.setOnline(false);
  A.S.sess.push(sess('x', 'm-corr', '2026-12-05', 30));
  A.S.watch.push(dia('2026-12-05', { passos: 12000 }));
  B.S.med.push(med('y', '2026-12-05', 78.4));
  await assert.rejects(A.run(), e => e.code === 'offline'); // offline: nada se perde, só espera
  await assert.rejects(B.run(), e => e.code === 'offline');
  cloud.setOnline(true);
  assert.equal((await A.run()).status, 'pushed');
  assert.equal((await B.run()).status, 'merged');
  assert.equal((await A.run()).status, 'pulled');
  for (const d of [A, B]) {
    assert.deepEqual(ids(d.S.sess), ['a', 'x']);
    assert.deepEqual(ids(d.S.med), ['m-2026-12-05']);
    assert.deepEqual(d.S.watch.map(w => w.id), ['w-2026-12-05']);
  }
  assert.equal(cloud.rows.u1.rev, 3);
});

test('o mesmo dia do Watch lançado nos dois aparelhos não duplica', async () => {
  const cloud = fakeCloud();
  const A = device(cloud, 'u1', app({ sess: [sess('a', 'm-yoga', '2026-12-01', 60)] }), { backup: true });
  await A.run();
  const B = device(cloud, 'u1', app(), { backup: true });
  await B.run();
  A.S.watch.push(dia('2026-12-07', { passos: 7000 }));
  B.S.watch.push(dia('2026-12-07', { passos: 7000 })); // mesmo dado, ids aleatórios diferentes
  await A.run();
  assert.equal((await B.run()).status, 'merged');
  assert.deepEqual((await cloudData(cloud, 'u1')).watch.map(w => w.id), ['w-2026-12-07']);
});

test('conflito no mesmo item pergunta e só grava depois da escolha', async () => {
  const cloud = fakeCloud();
  const A = device(cloud, 'u1', app({ sess: [sess('a', 'm-yoga', '2026-12-01', 60)] }), { backup: true });
  await A.run();
  const B = device(cloud, 'u1', app(), { backup: true });
  await B.run();
  A.S.sess[0].dur = 70;
  B.S.sess[0].dur = 90;
  await A.run();
  const r = await B.run();
  assert.equal(r.status, 'conflict');
  assert.equal(B.asked.at(-1), 'conflict:1');
  assert.equal(B.lastConflicts[0].key, 'sess');
  assert.equal((await cloudData(cloud, 'u1')).sess[0].dur, 70); // nada foi sobrescrito
  assert.equal(B.S.sess[0].dur, 90);
  B.answers.resolve = 'local';
  assert.equal((await B.run()).status, 'merged');
  assert.equal((await cloudData(cloud, 'u1')).sess[0].dur, 90);
});

test('frase-senha errada não abre a nuvem e não grava nada', async () => {
  const cloud = fakeCloud();
  await device(cloud, 'u1', app({ sess: [sess('a', 'm-yoga', '2026-12-01', 60)] }), { backup: true }).run();
  const B = device(cloud, 'u1', app({ sess: [sess('b', 'm-yoga', '2026-12-02', 30)] }), { backup: true, first: 'merge' }, 'outra frase qualquer');
  await assert.rejects(B.run(), e => e.code === 'bad-phrase');
  assert.equal(cloud.writes.length, 1);
  assert.deepEqual(ids((await cloudData(cloud, 'u1')).sess), ['a']);
  assert.deepEqual(ids(B.S.sess), ['b']);
});

test('modalidades repetidas em dois aparelhos viram uma só, reapontando treinos e metas', async () => {
  const cloud = fakeCloud();
  const A = device(cloud, 'u1', app({ mods: [mod('a-musc', 'Musculação')], sess: [sess('s1', 'a-musc', '2026-12-01', 60)] }), { backup: true });
  await A.run();
  const B = device(cloud, 'u1', app({ mods: [mod('b-musc', 'musculação'), mod('b-pil', 'Pilates')], sess: [sess('s2', 'b-musc', '2026-12-02', 45)],
    metas: [{ id: 'g1', tipo: 'sessoes', alvo: 3, mod: 'b-musc' }] }), { backup: true, first: 'merge' });
  assert.equal((await B.run()).status, 'merged');
  assert.equal((await A.run()).status, 'pulled');
  for (const d of [A, B]) {
    const musc = d.S.mods.filter(m => Dados.normName(m.nome) === 'musculacao');
    assert.equal(musc.length, 1);
    assert.ok(d.S.sess.every(s => s.mod === musc[0].id));
    assert.equal(d.S.metas[0].mod, musc[0].id);
    assert.deepEqual(ids(d.S.sess), ['s1', 's2']);
  }
});

test('aparelho vazio nunca sobrescreve a nuvem', async () => {
  const cloud = fakeCloud();
  const A = device(cloud, 'u1', app({ sess: [sess('a', 'm-yoga', '2026-12-01', 60)] }), { backup: true });
  await A.run();
  A.S = app(); // apagou tudo neste aparelho
  assert.equal((await A.run()).status, 'blocked');
  assert.equal(A.asked.at(-1), 'empty');
  assert.equal(cloud.writes.length, 1);
  assert.deepEqual(ids((await cloudData(cloud, 'u1')).sess), ['a']);
  A.answers.empty = 'cloud';
  assert.equal((await A.run()).status, 'pulled');
  assert.deepEqual(ids(A.S.sess), ['a']);
});

test('primeira vez com dados nos dois lados: pergunta entre juntar e usar a nuvem', async () => {
  const cloud = fakeCloud();
  await device(cloud, 'u1', app({ sess: [sess('a', 'm-yoga', '2026-12-01', 60)] }), { backup: true }).run();
  const C = device(cloud, 'u1', app({ sess: [sess('c', 'm-yoga', '2026-12-03', 20)] }), { backup: true });
  assert.equal((await C.run()).status, 'cancelled');
  assert.deepEqual(C.asked, ['backup', 'first']);
  C.answers.first = 'cloud';
  assert.equal((await C.run()).status, 'pulled');
  assert.deepEqual(ids(C.S.sess), ['a']);
  assert.equal(cloud.writes.length, 1);
});

test('cada conta só enxerga a própria linha', async () => {
  const cloud = fakeCloud();
  await device(cloud, 'u1', app({ sess: [sess('a', 'm-yoga', '2026-12-01', 60)] }), { backup: true }).run();
  const outra = device(cloud, 'u2', app(), { backup: true });
  assert.equal((await outra.run()).status, 'uploaded');
  assert.equal(outra.S.sess.length, 0);
});

/* ---------- proteção dos dados entre versões do app ---------- */
// Aparelho com a versão antiga (formato 1): só conhecia 5 listas e descartava o resto ao gravar.
const V1 = ['mods', 'sess', 'med', 'metas', 'watch'];
const v1normalize = s => Object.fromEntries(V1.map(k => [k, JSON.parse(JSON.stringify((s && s[k]) || [])).filter(x => !x.ex)]));
function oldDevice(cloud, user, S) {
  const d = { S, meta: null };
  d.engine = Sync.createEngine({
    api: cloud.api(user), device: 'antigo',
    seal: async s => Sync.seal(await Sync.deriveKey('girafa azul pula muro', FAST), FAST, s, user),
    open: async e => Sync.open(await Sync.deriveKey('girafa azul pula muro', FAST), e, user),
    getLocal: () => v1normalize(d.S), setLocal: s => { d.S = { ...d.S, ...s }; },
    getMeta: () => d.meta, setMeta: m => { d.meta = m; }, normalize: v1normalize,
    ui: { beforeFirst: async () => true, chooseFirst: async () => 'merge', emptyLocal: async () => null, resolve: async () => null }
  });
  d.run = () => d.engine.run();
  return d;
}

test('listas e campos desconhecidos são preservados na sincronização, na junção e na volta', async () => {
  const S = app({ sess: [sess('s1', 'm-yoga', '2026-12-01', 60, { novoCampo: { x: 1 } })], suplementos: [{ id: 'k1', nome: 'Creatina' }], diario: 'texto' });
  const p = Dados.payload(S);
  assert.deepEqual(p.suplementos, [{ id: 'k1', nome: 'Creatina' }]);
  assert.equal(p.diario, 'texto');
  assert.deepEqual(p.sess[0].novoCampo, { x: 1 });
  const cloud = fakeCloud();
  await device(cloud, 'u1', S, { backup: true }).run();
  const B = device(cloud, 'u1', app(), { backup: true });
  await B.run();
  assert.deepEqual(B.S.suplementos, [{ id: 'k1', nome: 'Creatina' }]);
  assert.deepEqual(B.S.sess[0].novoCampo, { x: 1 });
  B.S.suplementos.push({ id: 'k2', nome: 'Whey' });
  const A2 = device(cloud, 'u1', JSON.parse(JSON.stringify(S)), { backup: true });
  A2.S.suplementos.push({ id: 'k3', nome: 'Cafeína' });
  A2.meta = { rev: 1, base: Sync.canon(Dados.payload(S)) };
  await B.run(); await A2.run();
  assert.deepEqual(ids((await cloudData(cloud, 'u1')).suplementos), ['k1', 'k2', 'k3']);
});

test('nuvem com formato mais novo: o app não grava nada e pede para atualizar', async () => {
  const cloud = fakeCloud();
  const k = await Sync.deriveKey('girafa azul pula muro', FAST);
  cloud.rows.u1 = { rev: 4, enc: await Sync.seal(k, FAST, { fmt: Dados.FMT + 1, sess: [sess('a', 'x', '2026-12-01', 60)], coisaNova: [{ id: 'n1' }] }, 'u1'), device: 'novo' };
  const A = device(cloud, 'u1', app({ sess: [sess('b', 'm-yoga', '2026-12-02', 30)] }), { backup: true, first: 'merge' });
  await assert.rejects(A.run(), e => e.code === 'too-new');
  A.meta = { rev: 4, base: Sync.canon(Dados.payload(app())) };
  await assert.rejects(A.run(), e => e.code === 'too-new');
  assert.equal(cloud.rows.u1.rev, 4); // nada foi gravado
  assert.equal(cloud.writes.length, 0);
  assert.deepEqual(ids(A.S.sess), ['b']);
});

test('aparelho com versão antiga não apaga da nuvem os modelos nem os campos novos', async () => {
  const cloud = fakeCloud();
  const modelos = [{ id: 'mdA', nome: 'A', mod: 'm-musc', exs: [{ n: 'Supino', s: 4, r: 10, kg: 60 }] }];
  const A = device(cloud, 'u1', app({ mods: [mod('m-musc', 'Musculação')], modelos,
    sess: [sess('s1', 'm-musc', '2026-12-01', 60, { exs: [{ n: 'Supino', s: 4, r: 10, kg: 60 }], modelo: 'mdA' })] }), { backup: true });
  await A.run();
  const velho = oldDevice(cloud, 'u1', { mods: [], sess: [], med: [], metas: [], watch: [] });
  await velho.run();                       // recebe da nuvem (sem modelos: ele não conhece)
  const s1 = velho.S.sess.find(s => s.id === 's1');
  delete s1.exs; delete s1.modelo; s1.dur = 65; // o app antigo reescrevia o treino sem os campos novos
  velho.S.med = [med('v1', '2026-12-03', 81)];
  assert.equal((await velho.run()).status, 'pushed');
  assert.equal((await cloudData(cloud, 'u1')).modelos, undefined); // a versão antiga gravou sem modelos
  assert.equal((await A.run()).status, 'pulled');  // A não mudou nada: recebe e devolve à nuvem o que faltava
  const c = await cloudData(cloud, 'u1');
  assert.deepEqual(ids(c.modelos), ['mdA']);
  assert.deepEqual(ids(A.S.modelos), ['mdA']);
  const t = c.sess.find(s => s.id === 's1');
  assert.equal(t.dur, 65);                 // a mudança da versão antiga entra
  assert.equal(t.exs[0].kg, 60);           // e os campos novos continuam
  assert.equal(t.modelo, 'mdA');
  assert.equal(c.med.length, 1);
  assert.equal(c.fmt, Dados.FMT);
});

test('modelos de treino: dois aparelhos juntam sem duplicar e sem perder', async () => {
  const cloud = fakeCloud();
  const ex = n => [{ n, s: 4, r: 10, kg: 50 }];
  const A = device(cloud, 'u1', app({ mods: [mod('a-musc', 'Musculação')], sess: [sess('s1', 'a-musc', '2026-12-01', 60)],
    modelos: [{ id: 'a-A', nome: 'A', mod: 'a-musc', exs: ex('Supino') }] }), { backup: true });
  await A.run();
  // B (outro id para a mesma modalidade) criou o mesmo A e um B diferente
  const B = device(cloud, 'u1', app({ mods: [mod('b-musc', 'musculação')], sess: [sess('s2', 'b-musc', '2026-12-02', 50, { modelo: 'b-A' })],
    modelos: [{ id: 'b-A', nome: 'A', mod: 'b-musc', exs: ex('Supino') }, { id: 'b-B', nome: 'B', mod: 'b-musc', exs: ex('Agachamento') }] }), { backup: true, first: 'merge' });
  assert.equal((await B.run()).status, 'merged');
  await A.run();
  for (const d of [A, B]) {
    assert.deepEqual(d.S.modelos.map(m => m.nome).sort(), ['A', 'B']);
    assert.ok(d.S.modelos.every(m => m.mod === 'a-musc'));
    assert.equal(d.S.sess.find(s => s.id === 's2').modelo, 'a-A');
  }
  // os dois editam modelos diferentes: as duas mudanças ficam
  A.S.modelos.find(m => m.nome === 'A').exs[0].kg = 55;
  B.S.modelos.find(m => m.nome === 'B').exs.push({ n: 'Afundo', s: 3, r: 12, kg: null });
  await A.run(); assert.equal((await B.run()).status, 'merged'); await A.run();
  for (const d of [A, B]) {
    assert.equal(d.S.modelos.find(m => m.nome === 'A').exs[0].kg, 55);
    assert.equal(d.S.modelos.find(m => m.nome === 'B').exs.length, 2);
  }
  // o mesmo modelo editado nos dois: pergunta
  A.S.modelos.find(m => m.nome === 'A').exs[0].kg = 60;
  B.S.modelos.find(m => m.nome === 'A').exs[0].kg = 57.5;
  await A.run();
  assert.equal((await B.run()).status, 'conflict');
  assert.equal(B.lastConflicts[0].key, 'modelos');
});

test('peso repetido no mesmo dia: uma anotação por dia, sem perder outras medidas', async () => {
  const p = Dados.normalize({ med: [{ id: 'x1', data: '2026-12-10', cintura: 90 }, { id: 'x2', data: '2026-12-10', peso: 80.2 }] });
  assert.deepEqual(p.med, [{ id: 'm-2026-12-10', data: '2026-12-10', cintura: 90, peso: 80.2 }]);
  // valores diferentes no mesmo campo: os dois ficam (nada é descartado)
  const q = Dados.normalize({ med: [{ id: 'x1', data: '2026-12-10', peso: 80 }, { id: 'x2', data: '2026-12-10', peso: 81 }] });
  assert.equal(q.med.length, 2); assert.equal(q.med[0].id, 'm-2026-12-10');
  // dois aparelhos pesam no mesmo dia: mesmo item; valores diferentes viram pergunta
  const cloud = fakeCloud();
  const A = device(cloud, 'u1', app({ sess: [sess('s', 'm-yoga', '2026-12-01', 30)] }), { backup: true }); await A.run();
  const B = device(cloud, 'u1', app(), { backup: true }); await B.run();
  A.S.med.push({ id: Dados.mid('2026-12-10'), data: '2026-12-10', peso: 80.1 });
  B.S.med.push({ id: Dados.mid('2026-12-10'), data: '2026-12-10', cintura: 89 });
  await A.run();
  const r = await B.run();
  assert.equal(r.status, 'conflict');
  B.answers.resolve = 'remote'; await B.run();
  assert.equal((await cloudData(cloud, 'u1')).med.filter(m => m.data === '2026-12-10').length, 1);
});

test('Apple Watch em dois aparelhos: importar no iPhone e no iPad não duplica nem pede para escolher', async () => {
  // Importa já vem do topo do arquivo
  const imp = (S, txt, agora) => { Importa.aplicar(S, Importa.ler(txt, '2026-12-18'), {}, { hoje: '2026-12-18', agora, uid: () => 'novo-' + agora }); Dados.tidy(S); };
  const cloud = fakeCloud();
  const A = device(cloud, 'u1', app(), { backup: true }), B = device(cloud, 'u1', app(), { backup: true });
  await A.run(); await B.run();
  // de manhã no iPhone, à noite no iPad (o dia de hoje cresce); ontem igual nos dois
  const manha = 'passos;2026-12-17;10200\nativas;2026-12-17;610\npassos;2026-12-18;3120\nativas;2026-12-18;180\npeso;2026-12-18;82,4\ntreino;2026-12-17 18:05;Outdoor Run;31;350;5,2;151;178';
  const noite = 'passos;2026-12-17;10200\nativas;2026-12-18;520\npassos;2026-12-17;10200\nativas;2026-12-17;610\npassos;2026-12-18;8450\npeso;2026-12-18;82,4\ntreino;2026-12-17 18:05;Corrida ao ar livre;31;350;5,2;151;178';
  imp(A.S, manha, '2026-12-18T10:00:00.000Z');
  imp(B.S, noite, '2026-12-18T20:00:00.000Z');
  B.S.watch.find(w => w.data === '2026-12-17').exe = 45;      // digitado no iPad
  assert.ok(['pushed', 'merged'].includes((await A.run()).status));
  assert.equal((await B.run()).status, 'merged');
  await A.run();
  assert.deepEqual(A.asked.filter(x => x.startsWith('conflict')), []);
  assert.deepEqual(B.asked.filter(x => x.startsWith('conflict')), []);
  const c = await cloudData(cloud, 'u1');
  assert.deepEqual(ids(c.watch), ['w-2026-12-17', 'w-2026-12-18']);
  assert.deepEqual(ids(c.med), ['m-2026-12-18']);
  assert.deepEqual(ids(c.sess), ['aw-202612171805-corrida']);
  const hoje = c.watch.find(w => w.data === '2026-12-18');
  assert.equal(hoje.passos, 8450); assert.equal(hoje.mov, 520);   // a importação mais recente vale
  assert.equal(c.watch.find(w => w.data === '2026-12-17').exe, 45);
  assert.equal(c.mapaWatch.length, 1);
  assert.equal(Dados.canon(Dados.payload(A.S)), Dados.canon(Dados.payload(B.S)));
});

test('Dieta em dois aparelhos no mesmo dia: refeições somam, campos do dia se juntam e a água soma, sem perguntar', async () => {
  const cloud = fakeCloud();
  const A = device(cloud, 'u1', app({ refeicoes: [], dieta: [], suplementos: [{ id: 'cre', nome: 'Creatina' }] }), { backup: true });
  await A.run();
  const B = device(cloud, 'u1', app(), { backup: true });
  await B.run();
  const D = '2026-12-18', did = Dados.did(D);
  // iPhone: refeição, aderência, creatina e 600 ml; iPad: outra refeição, plantão e 500 ml — antes de sincronizar
  A.S.refeicoes.push({ id: 'r-a', data: D, g: 40, nome: 'Marmita', fav: 'f1' });
  A.S.dieta.push({ id: did, data: D, ader: 'plano', sup: { cre: true }, agua: { iphone: 600 } });
  B.S.refeicoes.push({ id: 'r-b', data: D, g: 24, nome: 'Whey' });
  B.S.dieta.push({ id: did, data: D, plantao: true, agua: { ipad: 500 } });
  await A.run(); assert.equal((await B.run()).status, 'merged'); await A.run();
  assert.deepEqual([...A.asked, ...B.asked].filter(x => x.startsWith('conflict')), []);
  const c = await cloudData(cloud, 'u1');
  assert.deepEqual(ids(c.refeicoes), ['r-a', 'r-b']);
  assert.deepEqual(c.dieta, [{ id: did, data: D, ader: 'plano', plantao: true, sup: { cre: true }, agua: { iphone: 600, ipad: 500 } }]);
  assert.equal(Dados.canon(Dados.payload(A.S)), Dados.canon(Dados.payload(B.S)));
  // mais água nos dois aparelhos (cada um na própria chave): soma
  A.S.dieta[0].agua.iphone = 900; B.S.dieta[0].agua.ipad = 1000;
  await A.run(); await B.run(); await A.run();
  const c2 = await cloudData(cloud, 'u1');
  assert.deepEqual(c2.dieta[0].agua, { iphone: 900, ipad: 1000 });
  // desfazer uma refeição no iPhone apaga também no iPad
  A.S.refeicoes = A.S.refeicoes.filter(r => r.id !== 'r-a');
  await A.run(); await B.run();
  assert.deepEqual(ids(B.S.refeicoes), ['r-b']);
  // aderência mudada para valores diferentes nos dois: aí pergunta
  A.S.dieta[0].ader = 'fora'; B.S.dieta[0].ader = 'meio';
  await A.run();
  assert.equal((await B.run()).status, 'conflict');
});

test('aparelho só com dieta não é "vazio": a nuvem não apaga suas refeições', async () => {
  const cloud = fakeCloud();
  const A = device(cloud, 'u1', app({ sess: [sess('s1', 'm-yoga', '2026-12-01', 60)] }), { backup: true });
  await A.run();
  const B = device(cloud, 'u1', app({ refeicoes: [{ id: 'r1', data: '2026-12-18', g: 30, nome: '' }] }), { backup: true, first: 'merge' });
  await B.run();
  assert.ok(B.asked.includes('first'));            // perguntou: juntar ou usar a nuvem (não substituiu calado)
  const c = await cloudData(cloud, 'u1');
  assert.deepEqual(ids(c.refeicoes), ['r1']);
  assert.deepEqual(ids(c.sess), ['s1']);
});

test('Watch só nos treinos em dois aparelhos: a mesma sessão importada no iPhone e no iPad não soma nem pergunta', async () => {
  const cloud = fakeCloud();
  const D = '2026-12-11';
  const A = device(cloud, 'u1', app({ sess: [sess('t1', 'm-corr', D, 50, { kcal: null })], ajustes: [{ id: 'watchTreinos', on: true }] }), { backup: true });
  await A.run();
  const B = device(cloud, 'u1', app(), { backup: true });
  await B.run();
  assert.deepEqual(B.S.ajustes, [{ id: 'watchTreinos', on: true }]);           // a opção vai para o outro aparelho
  const linha = (h, k) => `ativas;Dec 11, 2026 at ${h};${k}`;
  // iPhone importa no meio do treino; iPad importa depois, com a sessão completa — antes de sincronizar
  const imp = (S, txt, agora) => Importa.aplicar(S, Importa.ler(txt, '2026-12-18', { soTreinos: true }), {}, { hoje: '2026-12-18', agora, uid: () => 'x' });
  imp(A.S, linha('10:04 AM', 280), '2026-12-11T13:20:00.000Z');
  imp(B.S, [linha('10:04 AM', 280), linha('11:04 AM', '300.5')].join('\n'), '2026-12-11T15:00:00.000Z');
  assert.equal(A.S.sess[0].kcal, 280); assert.equal(B.S.sess[0].kcal, 581);
  await A.run(); assert.equal((await B.run()).status, 'merged'); await A.run();
  assert.deepEqual([...A.asked, ...B.asked].filter(x => x.startsWith('conflict')), []);
  const c = await cloudData(cloud, 'u1');
  assert.deepEqual(ids(c.sessoesWatch), ['ws-20261211-1004']);
  assert.equal(c.sessoesWatch[0].kcal, 581);                                  // fica a importação mais recente
  assert.equal(c.sess.find(s => s.id === 't1').kcal, 581);                     // 581, não 861
  assert.equal(Dados.canon(Dados.payload(A.S)), Dados.canon(Dados.payload(B.S)));
  // reimportar no iPhone o texto completo de novo: nada muda
  imp(A.S, [linha('10:04 AM', 280), linha('11:04 AM', '300.5')].join('\n'), '2026-12-11T16:00:00.000Z');
  assert.equal(A.S.sess.find(s => s.id === 't1').kcal, 581);
  // ligar ou desligar a opção num aparelho chega ao outro e não mexe nos dados
  B.S.ajustes[0].on = false; await B.run(); await A.run();
  assert.equal(A.S.ajustes[0].on, false);
  assert.equal(A.S.sess.find(s => s.id === 't1').kcal, 581);
});
