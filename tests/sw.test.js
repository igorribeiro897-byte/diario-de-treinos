// Service worker: só mexe nos caches deste app (outros apps no mesmo github.io dividem a origem)
// e nunca guarda nem responde nada do Supabase.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function load(store) {
  const handlers = {}, puts = [];
  const cacheObj = name => ({
    match: async req => { const k = typeof req === 'string' ? req : req.url; return (store[name] || {})[k] || (store[name] || {})[k.replace(/\?.*$/, '')]; },
    put: async (req, res) => { puts.push(req.url); (store[name] = store[name] || {})[req.url] = res; },
    addAll: async () => {}
  });
  const caches = {
    keys: async () => Object.keys(store),
    delete: async k => delete store[k],
    open: async name => { store[name] = store[name] || {}; return cacheObj(name); },
    match: async () => { throw new Error('caches.match global não deve ser usado'); }
  };
  const self = { addEventListener: (t, f) => { handlers[t] = f; }, location: { origin: 'https://exemplo.github.io' }, skipWaiting: () => {}, clients: { claim: () => {} } };
  const ctx = { self, caches, URL, Request: function (u) { this.url = u; }, fetch: async () => { throw new Error('offline'); } };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8'), ctx);
  return { handlers, puts, CACHE: vm.runInNewContext('CACHE', ctx), SHELL: vm.runInNewContext('SHELL', ctx) };
}
const run = async (h, ev) => { let p, responded = false; h({ ...ev, waitUntil: x => { p = x; }, respondWith: x => { p = x; responded = true; } }); return { responded, value: p && await p.catch(e => 'FALHOU') }; };

test('activate apaga só versões antigas deste app', async () => {
  const store = { 'diario-treinos-app-velho': {}, 'diario-treinos-fontes': {}, 'minhas-financas-v3': {}, 'outro-app': {} };
  const { handlers, CACHE } = load(store);
  store[CACHE] = {};
  await run(handlers.activate, {});
  assert.deepEqual(Object.keys(store).sort(), [CACHE, 'diario-treinos-fontes', 'minhas-financas-v3', 'outro-app'].sort());
});

test('sem internet, busca só no cache deste app', async () => {
  const U = 'https://exemplo.github.io/diario-de-treinos/';
  const store = { 'minhas-financas-v3': { [U + 'app.js']: 'do outro app' } };
  const { handlers, CACHE } = load(store);
  const get = (url, mode) => run(handlers.fetch, { request: { method: 'GET', url, mode } });
  assert.equal((await get(U + 'app.js')).value, 'FALHOU', 'não usa o cache do outro app');
  store[CACHE] = { [U + 'app.js']: 'nosso app.js', './index.html': 'nosso index' };
  assert.equal((await get(U + 'app.js?v=2')).value, 'nosso app.js');
  assert.equal((await get(U + 'treinos', 'navigate')).value, 'nosso index');
});

test('Supabase nunca passa pelo cache', async () => {
  const { handlers, puts } = load({});
  for (const url of ['https://projeto.supabase.co/rest/v1/treinos?select=rev', 'https://projeto.supabase.co/auth/v1/token?grant_type=password']) {
    const r = await run(handlers.fetch, { request: { method: 'GET', url, mode: 'cors' } });
    assert.equal(r.responded, false);
  }
  assert.equal(puts.length, 0);
});

test('arquivos novos estão no SHELL e o cache tem o prefixo do app', () => {
  const { CACHE, SHELL } = load({});
  assert.match(CACHE, /^diario-treinos-app-/);
  for (const f of ['./app.js', './dados.js', './calc.js', './importa.js', './dieta.js', './sync.js', './index.html']) assert.ok(SHELL.includes(f), f);
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8'), sw = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
  assert.equal(/APP_VERSION='([^']+)'/.exec(app)[1], /VERSION = '([^']+)'/.exec(sw)[1]);
});

test('nomes próprios: localStorage, IndexedDB e sessão começam com diario-treinos', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  for (const k of ['SESS_KEY', 'META_KEY', 'COPY_KEY', 'IDB']) assert.match(app, new RegExp(k + "='diario-treinos[.\\w]*'"), k);
  assert.ok(!/financas\./.test(app));
  assert.ok(!/signUp|\/signup|sb_secret|service_role/.test(app + fs.readFileSync(path.join(__dirname, '..', 'sync.js'), 'utf8')));
});
