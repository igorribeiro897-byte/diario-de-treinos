/* Diário de treinos: sincronização entre aparelhos.
 * Adaptado do app minhas-financas (mesmo projeto Supabase e mesma conta; tabela própria "treinos").
 * - Cliente REST do Supabase (só login com e-mail e senha + tabela treinos), sem bibliotecas externas.
 *   Não há cadastro nem troca de senha por aqui: os cadastros do projeto estão desligados.
 * - Criptografia no aparelho (Web Crypto): AES-256-GCM com chave derivada da frase-senha (PBKDF2-SHA256).
 *   A frase-senha nunca sai do aparelho e nunca é salva.
 * - Junção em três vias (base = última versão sincronizada) e o motor de sincronização.
 * Funciona no navegador (window.Sync) e no Node (testes).
 */
(function (root, factory) {
  const m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m; else root.Sync = m;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const subtle = () => globalThis.crypto.subtle;
  const te = new TextEncoder(), td = new TextDecoder();
  const err = (code, message, extra) => Object.assign(new Error(message || code), { code }, extra || {});

  /* ---------- JSON canônico (chaves ordenadas) ---------- */
  function canon(x) {
    if (x === undefined) return 'null';
    if (x === null || typeof x !== 'object') return JSON.stringify(x);
    if (Array.isArray(x)) return '[' + x.map(v => v === undefined ? 'null' : canon(v)).join(',') + ']';
    return '{' + Object.keys(x).filter(k => x[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + canon(x[k])).join(',') + '}';
  }
  const same = (a, b) => canon(a) === canon(b);
  const clone = x => x === undefined ? undefined : JSON.parse(JSON.stringify(x));

  /* ---------- estado vazio ---------- */
  // Vazio = sem treinos, medidas, metas nem dias do Watch lançados pela pessoa
  // (modalidades sozinhas e itens de exemplo contam como vazio).
  const DATA_LISTS = ['sess', 'med', 'metas', 'watch'];
  function isEmptyPadrao(S) {
    if (!S || typeof S !== 'object') return true;
    return !DATA_LISTS.some(k => Array.isArray(S[k]) && S[k].some(x => x && !x.ex));
  }
  function counts(S) {
    const n = k => (S && Array.isArray(S[k]) ? S[k].filter(x => x && !x.ex).length : 0);
    return { sess: n('sess'), med: n('med'), metas: n('metas'), watch: n('watch'), mods: n('mods') };
  }

  /* ---------- junção em três vias ---------- */
  const MAPS = [];
  const isColl = a => Array.isArray(a) && a.every(x => x && typeof x === 'object' && typeof x.id === 'string');
  const isMap = o => o && typeof o === 'object' && !Array.isArray(o);
  const defaultDerived = () => false;

  // Devolve { merged, conflicts }. Em conflito, merged fica com a versão deste aparelho até a pessoa escolher.
  function merge3(base, local, remote, opts) {
    opts = opts || {};
    const derived = opts.derived || defaultDerived;
    base = base || {}; local = local || {}; remote = remote || {};
    const out = {}, conflicts = [];
    const keys = [...new Set([...Object.keys(local), ...Object.keys(remote), ...Object.keys(base)])];
    for (const k of keys) {
      const b = base[k], l = local[k], r = remote[k];
      if (same(l, r)) { if (l !== undefined) out[k] = clone(l); continue; }
      const okColl = v => v === undefined || isColl(v);
      if ((isColl(l) || isColl(r)) && okColl(l) && okColl(r) && okColl(b)) {
        out[k] = mergeColl(k, b || [], l || [], r || [], conflicts, derived, opts.auto);
      } else if (MAPS.includes(k) && [b, l, r].every(v => v === undefined || isMap(v))) {
        out[k] = mergeMap(k, b || {}, l || {}, r || {}, conflicts);
      } else if (same(l, b)) { if (r !== undefined) out[k] = clone(r); }
      else if (same(r, b)) { if (l !== undefined) out[k] = clone(l); }
      else { conflicts.push({ kind: 'field', key: k, base: clone(b), local: clone(l), remote: clone(r) }); if (l !== undefined) out[k] = clone(l); }
    }
    return { merged: out, conflicts };
  }
  function mergeColl(key, b, l, r, conflicts, derived, auto) {
    const B = new Map(b.map(x => [x.id, x])), L = new Map(l.map(x => [x.id, x])), R = new Map(r.map(x => [x.id, x]));
    const order = [...l.map(x => x.id), ...r.filter(x => !L.has(x.id)).map(x => x.id)];
    const out = [];
    for (const id of order) {
      const bi = B.get(id), li = L.get(id), ri = R.get(id);
      let v;
      if (same(li, ri)) v = li;
      else if (same(li, bi)) v = ri;
      else if (same(ri, bi)) v = li;
      else if (li && ri && derived(key, li) && derived(key, ri)) v = ri;
      else if (li && ri && auto && (v = auto(key, li, ri, bi)) !== undefined) { /* junção automática (ex.: importados do Watch) */ }
      else { conflicts.push({ kind: 'item', key, id, base: clone(bi), local: clone(li), remote: clone(ri) }); v = li || ri; }
      if (v !== undefined) out.push(clone(v));
    }
    return out;
  }
  function mergeMap(key, b, l, r, conflicts) {
    const out = {};
    for (const id of new Set([...Object.keys(l), ...Object.keys(r)])) {
      const bi = b[id], li = l[id], ri = r[id];
      let v;
      if (same(li, ri)) v = li;
      else if (same(li, bi)) v = ri;
      else if (same(ri, bi)) v = li;
      else { conflicts.push({ kind: 'map', key, id, base: clone(bi), local: clone(li), remote: clone(ri) }); v = li !== undefined ? li : ri; }
      if (v !== undefined) out[id] = clone(v);
    }
    return out;
  }
  // choices[i] = 'local' | 'remote' para cada conflito.
  function resolve(merged, conflicts, choices) {
    const out = clone(merged);
    conflicts.forEach((c, i) => {
      const v = clone(choices[i] === 'remote' ? c.remote : c.local);
      if (c.kind === 'field') { if (v === undefined) delete out[c.key]; else out[c.key] = v; return; }
      if (c.kind === 'map') { out[c.key] = out[c.key] || {}; if (v === undefined) delete out[c.key][c.id]; else out[c.key][c.id] = v; return; }
      const arr = out[c.key] = out[c.key] || [];
      const at = arr.findIndex(x => x.id === c.id);
      if (v === undefined) { if (at >= 0) arr.splice(at, 1); }
      else if (at >= 0) arr[at] = v; else arr.push(v);
    });
    return out;
  }

  /* ---------- criptografia ---------- */
  const ITER = 600000;
  function b64(u8) { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
  function unb64(s) { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  const rand = n => globalThis.crypto.getRandomValues(new Uint8Array(n));
  const newKdf = iter => ({ name: 'PBKDF2-SHA256', iter: iter || ITER, salt: b64(rand(16)) });
  // Problema com a frase-senha escolhida, ou '' se estiver boa.
  function phraseProblem(phrase, password) {
    phrase = String(phrase || '');
    if (phrase !== phrase.trim()) return 'A frase-senha não pode começar nem terminar com espaço.';
    if ([...phrase].length < 12) return 'Use pelo menos 12 caracteres. Dica: 4 palavras que só você saiba juntar.';
    if (password && phrase === password) return 'A frase-senha precisa ser diferente da senha de login.';
    return '';
  }
  async function deriveKey(phrase, kdf) {
    if (!kdf || kdf.name !== 'PBKDF2-SHA256' || !(kdf.iter >= 1) || !kdf.salt) throw err('format', 'Formato de criptografia desconhecido');
    const base = await subtle().importKey('raw', te.encode(String(phrase).normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
    return subtle().deriveKey({ name: 'PBKDF2', salt: unb64(kdf.salt), iterations: kdf.iter, hash: 'SHA-256' },
      base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  const AAD = 'diario-treinos|v1|';
  const aadFor = uid => te.encode(AAD + uid);
  async function seal(key, kdf, data, uid) {
    const iv = rand(12);
    const ct = await subtle().encrypt({ name: 'AES-GCM', iv, additionalData: aadFor(uid) }, key, te.encode(JSON.stringify(data)));
    return { v: 1, alg: 'AES-256-GCM', kdf: { name: kdf.name, iter: kdf.iter, salt: kdf.salt }, iv: b64(iv), ct: b64(new Uint8Array(ct)) };
  }
  async function open(key, env, uid) {
    if (!env || env.v !== 1 || env.alg !== 'AES-256-GCM') throw err('format', 'Formato de criptografia desconhecido');
    let pt;
    try { pt = await subtle().decrypt({ name: 'AES-GCM', iv: unb64(env.iv), additionalData: aadFor(uid) }, key, unb64(env.ct)); }
    catch (e) { throw err('bad-phrase', 'Frase-senha incorreta'); }
    return JSON.parse(td.decode(pt));
  }

  /* ---------- cliente do Supabase (REST) ---------- */
  const AUTH_MSG = {
    invalid_credentials: 'E-mail ou senha incorretos.',
    invalid_grant: 'E-mail ou senha incorretos.',
    email_not_confirmed: 'Este e-mail ainda não foi confirmado na conta.',
    over_request_rate_limit: 'Muitas tentativas. Espere alguns minutos e tente de novo.',
    session_not_found: 'Sua sessão expirou. Entre de novo.',
    refresh_token_not_found: 'Sua sessão expirou. Entre de novo.',
    refresh_token_already_used: 'Sua sessão expirou. Entre de novo.',
    user_not_found: 'Sua sessão expirou. Entre de novo.'
  };
  const TABLE = 'treinos';
  function createClient(cfg) {
    const base = String(cfg.url).replace(/\/+$/, ''), apikey = cfg.key;
    const doFetch = cfg.fetch || ((...a) => globalThis.fetch(...a));
    const store = cfg.store || (() => { let s = null; return { get: () => s, set: v => { s = v; } }; })();
    const now = cfg.now || (() => Date.now());
    let refreshing = null;

    async function call(path, o) {
      o = o || {};
      const headers = { apikey, 'Content-Type': 'application/json', ...(o.headers || {}) };
      if (o.token) headers.Authorization = 'Bearer ' + o.token;
      let res;
      // cache: 'no-store': respostas do Supabase nunca ficam em cache (nem no navegador, nem no service worker).
      try { res = await doFetch(base + path, { method: o.method || 'GET', headers, cache: 'no-store', body: o.body === undefined ? undefined : JSON.stringify(o.body) }); }
      catch (e) { throw err('offline', 'Sem conexão com a internet'); }
      const text = await res.text();
      let data = null; try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
      if (!res.ok) {
        const ecode = data && (data.error_code || data.code || data.error) || String(res.status);
        const msg = AUTH_MSG[ecode] || (data && (data.msg || data.message || data.error_description)) || ('Erro ' + res.status);
        throw err('http', msg, { status: res.status, ecode: String(ecode) });
      }
      return data;
    }
    function keep(d) {
      if (!d || !d.access_token || !d.user) throw err('http', 'Resposta de login inválida');
      const s = { access_token: d.access_token, refresh_token: d.refresh_token,
        expires_at: d.expires_at || Math.floor(now() / 1000) + (d.expires_in || 3600), user: { id: d.user.id, email: d.user.email } };
      store.set(s); return s;
    }
    async function refresh() {
      const s = store.get(); if (!s) throw err('auth', 'Entre na sua conta');
      if (!refreshing) refreshing = (async () => {
        try { return keep(await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.refresh_token } })); }
        catch (e) { if (e.code === 'http' && e.status >= 400 && e.status < 500) { store.set(null); throw err('auth', 'Sua sessão expirou. Entre de novo.'); } throw e; }
        finally { refreshing = null; }
      })();
      return refreshing;
    }
    async function token() {
      let s = store.get(); if (!s) throw err('auth', 'Entre na sua conta');
      if (s.expires_at - now() / 1000 < 60) s = await refresh();
      return s.access_token;
    }
    async function authed(path, o) {
      try { return await call(path, { ...o, token: await token() }); }
      catch (e) {
        if (e.code === 'http' && e.status === 401) { await refresh(); return call(path, { ...o, token: await token() }); }
        throw e;
      }
    }
    const q = s => encodeURIComponent(s);
    const uidNow = () => { const s = store.get(); if (!s) throw err('auth', 'Entre na sua conta'); return s.user.id; };
    return {
      session: () => store.get(),
      async signIn(email, password) { return keep(await call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } })); },
      async user() { return authed('/auth/v1/user'); },
      useSession(d) { return keep(d); },
      async signOut() {
        const s = store.get(); store.set(null);
        if (s) { try { await call('/auth/v1/logout?scope=local', { method: 'POST', token: s.access_token }); } catch (e) { /* a sessão local já foi apagada */ } }
      },
      // Linha do usuário logado (o RLS do banco só devolve a dele) ou null.
      async getRow() {
        const rows = await authed('/rest/v1/' + TABLE + '?select=rev,enc,device,updated_at&user_id=eq.' + q(uidNow()));
        return rows && rows[0] || null;
      },
      // Cria a linha. Devolve null se outra já existir (outro aparelho chegou antes).
      async insertRow(enc, device) {
        try {
          const rows = await authed('/rest/v1/' + TABLE, { method: 'POST', headers: { Prefer: 'return=representation' }, body: { enc, device } });
          return rows[0];
        } catch (e) { if (e.code === 'http' && (e.status === 409 || e.ecode === '23505')) return null; throw e; }
      },
      // Grava só se a nuvem ainda estiver na versão rev. Devolve null se outro aparelho gravou antes.
      async updateRow(rev, enc, device) {
        try {
          const rows = await authed(`/rest/v1/${TABLE}?user_id=eq.${q(uidNow())}&rev=eq.${rev}`,
            { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: { enc, device, rev: rev + 1 } });
          return rows && rows[0] || null;
        } catch (e) { if (e.code === 'http' && e.ecode === '40001') return null; throw e; }
      },
      _call: call, _authed: authed
    };
  }
  /* ---------- motor de sincronização ----------
   * deps:
   *   api: { getRow(), insertRow(enc, device), updateRow(rev, enc, device) }
   *   seal(state) / open(enc) — criptografia já ligada à chave e ao usuário
   *   getLocal() / setLocal(state) — estado do app neste aparelho
   *   getMeta() / setMeta({rev, base}) — última versão sincronizada (base = JSON canônico)
   *   normalize(state) — forma canônica dos dados (aplicada ao que vem da nuvem e a toda junção)
   *   tooNew(raw) — opcional: true se a nuvem tem formato mais novo (o motor para sem gravar, erro 'too-new')
   *   adopt(raw, base) — opcional: completa o que uma versão antiga descartou, a partir da última versão sincronizada
   *   device — nome do aparelho
   *   ui.beforeFirst({local, remote}) → true para seguir (baixa o backup .json antes)
   *   ui.chooseFirst({local, remote}) → 'merge' | 'cloud' | null
   *   ui.emptyLocal({remote}) → 'cloud' | null
   *   ui.resolve(conflicts, {local, remote}) → choices[] | null
   * Regras: nunca sobe um aparelho vazio por cima de dados da nuvem; nunca apaga um dos lados num conflito sem perguntar.
   */
  function createEngine(deps) {
    const ui = deps.ui;
    const isEmpty = deps.isEmpty || isEmptyPadrao; // o app diz o que conta como "dados" (ex.: refeições)
    async function run() {
      const RETRY = {};
      for (let attempt = 0; attempt < 5; attempt++) {
       try {
        const meta = deps.getMeta();
        let local = deps.getLocal();
        const localC = canon(local);
        const row = await deps.api.getRow();
        const raw = row ? await deps.open(row.enc) : null;
        // Nuvem gravada por uma versão mais nova do app: não grava nada até este aparelho atualizar.
        if (raw && deps.tooNew && deps.tooNew(raw)) throw err('too-new', 'Os dados da nuvem são de uma versão mais nova do app. Atualize o app neste aparelho para sincronizar.');
        // Nuvem gravada por uma versão antiga: recupera da base o que ela descartou sem saber.
        const remote = raw ? deps.normalize(deps.adopt ? deps.adopt(raw, meta ? JSON.parse(meta.base) : null) : raw) : null;
        // Como a nuvem está de fato (sem o que adopt recuperou): se for diferente, a versão completa precisa subir.
        const cloudNow = raw && deps.adopt ? deps.normalize(raw) : remote;
        const untouched = () => canon(deps.getLocal()) === localC; // ninguém mexeu nos dados durante a espera
        const apply = (state, rev, status, extra) => {
          if (!untouched()) throw RETRY;
          if (canon(state) !== localC) deps.setLocal(state);
          deps.setMeta({ rev, base: canon(state) });
          return Object.assign({ status }, extra || {});
        };
        const push = async (state, from, status, extra) => {
          if (!untouched()) throw RETRY;
          const enc = await deps.seal(state);
          const saved = from ? await deps.api.updateRow(from.rev, enc, deps.device) : await deps.api.insertRow(enc, deps.device);
          if (!saved) return null;
          if (!untouched()) {
            // A pessoa mexeu nos dados durante o envio: marca a versão de antes do envio como base,
            // para a próxima rodada juntar o que foi enviado com as mudanças novas, sem perder nada.
            deps.setMeta({ rev: from ? from.rev : -1, base: localC });
            return Object.assign({ status, later: true }, extra || {});
          }
          return apply(state, saved.rev, status, extra);
        };

        /* primeira sincronização deste aparelho */
        if (!meta) {
          if (!await ui.beforeFirst({ local, remote })) return { status: 'cancelled' };
          if (!untouched()) continue;
          if (!remote) {
            const r = await push(local, null, 'uploaded'); if (r) return r; continue;
          }
          if (isEmpty(local)) return apply(remote, row.rev, 'pulled');
          if (same(local, remote)) return apply(remote, row.rev, 'same');
          const choice = await ui.chooseFirst({ local, remote });
          if (!untouched()) continue;
          if (choice === 'cloud') return apply(remote, row.rev, 'pulled');
          if (choice !== 'merge') return { status: 'cancelled' };
          const m = merge3({}, local, remote, { auto: deps.auto });
          let out = deps.normalize(m.merged);
          if (m.conflicts.length) {
            const ch = await ui.resolve(m.conflicts, { local, remote });
            if (!ch) return { status: 'conflict', conflicts: m.conflicts.length };
            if (!untouched()) continue;
            out = deps.normalize(resolve(m.merged, m.conflicts, ch));
          }
          if (same(out, cloudNow)) return apply(out, row.rev, 'merged');
          const r = await push(out, row, 'merged'); if (r) return r; continue;
        }

        /* sincronizações seguintes */
        const dirty = localC !== meta.base;
        if (!row) { // a linha sumiu da nuvem (apagada no painel): sobe de novo, se houver dados
          if (isEmpty(local)) return { status: 'idle' };
          const r = await push(local, null, 'uploaded'); if (r) return r; continue;
        }
        const remoteChanged = row.rev !== meta.rev;
        if (!dirty && !remoteChanged) return { status: 'idle' };
        if (!dirty) {
          if (same(remote, cloudNow)) return apply(remote, row.rev, 'pulled');
          const r = await push(remote, row, 'pulled', { repaired: true }); if (r) return r; continue;
        }
        if (isEmpty(local) && !isEmpty(remote)) {
          const c = await ui.emptyLocal({ remote });
          if (!untouched()) continue;
          if (c === 'cloud') return apply(remote, row.rev, 'pulled');
          return { status: 'blocked' };
        }
        let out = local, conflicts = 0;
        if (remoteChanged) {
          const m = merge3(JSON.parse(meta.base), local, remote, { auto: deps.auto });
          out = deps.normalize(m.merged);
          if (m.conflicts.length) {
            const ch = await ui.resolve(m.conflicts, { local, remote });
            if (!ch) return { status: 'conflict', conflicts: m.conflicts.length };
            if (!untouched()) continue;
            out = deps.normalize(resolve(m.merged, m.conflicts, ch)); conflicts = m.conflicts.length;
          }
        }
        const status = remoteChanged ? 'merged' : 'pushed';
        if (same(out, cloudNow)) return apply(out, row.rev, status, { conflicts });
        const r = await push(out, row, status, { conflicts }); if (r) return r;
       } catch (e) { if (e === RETRY) continue; throw e; }
      }
      throw err('busy', 'Outro aparelho está gravando ao mesmo tempo. Tente de novo.');
    }
    return { run };
  }

  return { canon, same, isEmpty: isEmptyPadrao, counts, merge3, resolve, ITER, newKdf, phraseProblem, deriveKey, seal, open, b64, unb64,
    createClient, createEngine, AUTH_MSG, AAD, TABLE };
});
