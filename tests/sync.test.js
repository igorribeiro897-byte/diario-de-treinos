// Testes da sincronização: regras dos dados, junção, criptografia, cliente REST e motor.
// Só dados fictícios.
const test = require('node:test');
const assert = require('node:assert/strict');
const Sync = require('../sync.js');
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
test('só sobem sess, med, metas, mods e watch; exemplos, ui e data do backup ficam no aparelho', () => {
  const S = app({ exemplo: true, sess: [sess('s1', 'm-yoga', '2026-12-01', 60), sess('ex1', 'm-yoga', '2026-11-01', 30, { ex: true })],
    med: [med('e2', '2026-11-01', 80), med('d2', '2026-12-01', 79)].map((x, i) => i ? x : { ...x, ex: true }),
    watch: [{ ...dia('2026-11-02'), ex: true }], metas: [{ id: 'g1', ex: true, tipo: 'sessoes', alvo: 4, mod: '' }] });
  const p = Dados.payload(S);
  assert.deepEqual(Object.keys(p).sort(), ['med', 'metas', 'mods', 'sess', 'watch']);
  assert.deepEqual(ids(p.sess), ['s1']);
  assert.deepEqual(ids(p.med), ['d2']);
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
    normalize: Dados.normalize, ui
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
    assert.deepEqual(ids(d.S.med), ['y']);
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
