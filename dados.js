/* Diário de treinos: regras dos dados que sincronizam entre aparelhos.
 * - Sobe tudo o que o app guarda, menos o que é só deste aparelho (LOCAL: preferências de tela, data do backup,
 *   marcas de exemplo). Listas e campos que esta versão não conhece são PRESERVADOS, nunca descartados:
 *   assim um aparelho com versão antiga não apaga da nuvem o que uma versão nova criou.
 * - FMT é a versão do formato. Se a nuvem tiver formato mais novo, o app não grava e pede para atualizar (tooNew).
 * - Itens de exemplo (ex) nunca sobem.
 * - Dia do Apple Watch tem id fixo pela data ("w-AAAA-MM-DD"); medidas do mesmo dia também ("m-AAAA-MM-DD").
 * - Valores importados do Apple Watch ficam marcados em "imp" (importa.js). Dois aparelhos que importaram o mesmo
 *   dia em horas diferentes se juntam sozinhos (juntarImportados); o digitado sempre vence o importado.
 * - Dieta: refeições têm id próprio; o dia da dieta tem id fixo ("d-AAAA-MM-DD") e se junta campo a campo entre
 *   aparelhos (juntarDia); a água fica por aparelho e soma.
 * - Sessões de treino do Watch (sessoesWatch) têm id fixo pelo início ("ws-AAAAMMDD-HHMM"); reimportadas em dois
 *   aparelhos, fica a importação mais recente. Ajustes gerais (ajustes) são itens de id fixo, como "watchTreinos".
 * - Modalidades de mesmo nome viram uma só (treinos e metas são reapontados). Modelos de treino iguais
 *   (mesmo nome, modalidade e exercícios) criados em dois aparelhos viram um só. Treinos manuais mantêm o próprio id.
 * Funciona no navegador (window.Dados) e no Node (testes).
 */
(function (root, factory) {
  const m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m; else root.Dados = m;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const FMT = 2;
  // Formato 1 = versões até 2026.12.18-3: só conheciam estas listas e descartavam o resto ao gravar.
  const V1_LISTS = ['mods', 'sess', 'med', 'metas', 'watch'];
  // Campos criados no formato 2 que uma versão do formato 1 apagava ao editar um item.
  const V2_FIELDS = { sess: ['exs', 'wod', 'modelo'], mods: ['reg'] };
  const LISTS = ['mods', 'sess', 'med', 'metas', 'watch', 'modelos', 'mapaWatch', 'refeicoes', 'favoritos', 'dieta', 'suplementos', 'dietaCfg', 'sessoesWatch', 'ajustes']; // listas que esta versão conhece
  const CONFIG = ['mods', 'modelos', 'mapaWatch', 'favoritos', 'suplementos', 'dietaCfg', 'ajustes'];                                // configuração: sozinha não conta como "dados"
  const LOCAL = ['v', 'fmt', 'ui', 'lastBackup', 'restoredHere', 'exemplo', 'exLegacy']; // nunca sobem
  const clone = x => x === undefined ? undefined : JSON.parse(JSON.stringify(x));
  const isEx = x => !!(x && typeof x === 'object' && x.ex);
  const isObj = x => x && typeof x === 'object' && !Array.isArray(x);
  const arr = v => Array.isArray(v) ? v.filter(isObj) : [];
  function canon(x) {
    if (x === undefined) return 'null';
    if (x === null || typeof x !== 'object') return JSON.stringify(x);
    if (Array.isArray(x)) return '[' + x.map(canon).join(',') + ']';
    return '{' + Object.keys(x).filter(k => x[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + canon(x[k])).join(',') + '}';
  }
  const byStr = (a, b) => String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0;

  const wid = data => 'w-' + data;
  const did = data => 'd-' + data;
  const mid = data => 'm-' + data;
  const normName = n => String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().replace(/\s+/g, ' ').toLowerCase();
  const blank = v => v === undefined || v === null || v === '';
  const same = (a, b) => canon(a) === canon(b);

  // Dias do Watch: id = data; dois registros da mesma data viram um (o primeiro manda, o outro só completa campos vazios).
  function fixWatch(list) {
    const by = new Map(), out = [];
    for (const w of list) {
      if (!w.data) { out.push(w); continue; }
      const it = { ...w, id: wid(w.data) };
      const prev = by.get(it.id);
      if (!prev) { by.set(it.id, it); out.push(it); continue; }
      for (const k of Object.keys(it)) if (blank(prev[k])) prev[k] = it[k];
    }
    return out.sort((a, b) => byStr(a.data, b.data));
  }

  /* Dieta: um registro por dia, id "d-AAAA-MM-DD". Dois da mesma data viram um: o primeiro manda e o outro completa
   * campos vazios; suplementos e água (objetos por chave) se unem chave a chave. */
  function fixDias(list) {
    const by = new Map(), out = [];
    for (const w of list) {
      if (!w.data) { out.push(w); continue; }
      const it = clone({ ...w, id: did(w.data) }), prev = by.get(it.id);
      if (!prev) { by.set(it.id, it); out.push(it); continue; }
      for (const k of Object.keys(it)) {
        if (blank(prev[k])) prev[k] = it[k];
        else if (isObj(prev[k]) && isObj(it[k])) for (const j of Object.keys(it[k])) if (!(j in prev[k])) prev[k][j] = it[k][j];
      }
    }
    return out.sort((a, b) => byStr(a.data, b.data));
  }

  /* Medidas: uma por dia, com id "m-AAAA-MM-DD". Duas anotações do mesmo dia se juntam quando não se
   * contradizem (cada uma tem campos diferentes). Se tiverem valores diferentes no mesmo campo, as duas ficam
   * (nada se perde). Fica com o id do dia a que já o tinha; senão, a de menor id (igual em todos os aparelhos). */
  function fixMed(list) {
    const groups = new Map(), loose = [];
    for (const m of list) { if (!m.data) { loose.push(m); continue; } if (!groups.has(m.data)) groups.set(m.data, []); groups.get(m.data).push({ ...m }); }
    const out = [...loose];
    for (const [data, g] of groups) {
      g.sort((a, b) => (a.id === mid(data) ? -1 : b.id === mid(data) ? 1 : byStr(a.id, b.id)));
      const kept = [];
      for (const it of g) {
        const host = kept.find(k => Object.keys(it).every(f => f === 'id' || blank(it[f]) || blank(k[f]) || canon(k[f]) === canon(it[f])));
        if (host) { for (const f of Object.keys(it)) if (f !== 'id' && blank(host[f])) host[f] = it[f]; }
        else kept.push(it);
      }
      kept[0].id = mid(data);
      out.push(...kept);
    }
    return out.sort((a, b) => byStr(a.data, b.data) || byStr(a.id, b.id));
  }

  // Modalidades de mesmo nome: fica a de menor id; treinos, metas e modelos são reapontados.
  function unifyMods(st) {
    const keep = new Map(), map = {};
    for (const m of [...arr(st.mods)].sort((a, b) => byStr(a.id, b.id))) {
      const k = normName(m.nome);
      if (!k) continue;
      if (keep.has(k)) map[m.id] = keep.get(k).id; else keep.set(k, m);
    }
    if (!Object.keys(map).length) return st;
    st.mods = st.mods.filter(m => !map[m.id]);
    for (const k of ['sess', 'metas', 'modelos', 'mapaWatch']) for (const x of arr(st[k])) if (x.mod && map[x.mod]) x.mod = map[x.mod];
    return st;
  }
  // Modelos de treino idênticos (mesmo nome, modalidade e exercícios) criados em dois aparelhos viram um só.
  // Modelos de mesmo nome mas com conteúdo diferente ficam os dois: nada é descartado.
  function unifyModelos(st) {
    if (!Array.isArray(st.modelos) || st.modelos.length < 2) return st;
    const keep = new Map(), map = {};
    const sig = m => normName(m.nome) + '|' + (m.mod || '') + '|' + canon(m.exs || []);
    for (const m of [...arr(st.modelos)].sort((a, b) => byStr(a.id, b.id))) {
      const k = sig(m);
      if (keep.has(k)) map[m.id] = keep.get(k).id; else keep.set(k, m);
    }
    if (!Object.keys(map).length) return st;
    st.modelos = st.modelos.filter(m => !map[m.id]);
    for (const s of arr(st.sess)) if (s.modelo && map[s.modelo]) s.modelo = map[s.modelo];
    return st;
  }

  /* Importação do Apple Watch (importa.js) — junção automática na sincronização: dois aparelhos importaram o mesmo dia/treino em horas diferentes.
   * Campo a campo: igual fica; mudou só de um lado, vale a mudança; os dois importados, vale a importação
   * mais recente; o digitado vence o importado. Dois valores digitados diferentes: conflito (devolve undefined). */
  function juntarImportados(key, l, r, b) {
    if (!['watch', 'sess', 'med', 'sessoesWatch'].includes(key) || !isObj(l) || !isObj(r) || (!isObj(l.imp) && !isObj(r.imp))) return undefined;
    b = isObj(b) ? b : {};
    const li = isObj(l.imp) ? l.imp : {}, ri = isObj(r.imp) ? r.imp : {};
    const rNovo = String(ri.em || '') >= String(li.em || '');
    const out = {}, imp = {};
    for (const f of new Set([...Object.keys(l), ...Object.keys(r)])) {
      if (f === 'imp') continue;
      const lv = l[f], rv = r[f]; let lado;
      if (same(lv, rv)) lado = rNovo ? 'r' : 'l';
      else if (same(lv, b[f])) lado = 'r';
      else if (same(rv, b[f])) lado = 'l';
      else {
        const lImp = f in li && same(li[f], lv), rImp = f in ri && same(ri[f], rv);
        if (lImp && rImp) lado = rNovo ? 'r' : 'l';
        else if (lImp || blank(lv)) lado = 'r';
        else if (rImp || blank(rv)) lado = 'l';
        else return undefined;
      }
      const v = lado === 'r' ? rv : lv; if (v !== undefined) out[f] = clone(v);
      const iv = lado === 'r' ? ri[f] : li[f]; if (iv !== undefined) imp[f] = clone(iv);
    }
    for (const f of new Set([...Object.keys(li), ...Object.keys(ri)])) if (f !== 'em' && !(f in imp) && !(f in out)) imp[f] = clone(rNovo ? (ri[f] ?? li[f]) : (li[f] ?? ri[f]));
    const em = [li.em, ri.em].filter(Boolean).sort().pop(); if (em) imp.em = em;
    out.imp = imp;
    return out;
  }

  /* Dia da dieta mudado nos dois aparelhos: junta campo a campo (e, dentro de suplementos e água, chave a chave).
   * Só há conflito quando o mesmo campo mudou para valores diferentes (ex.: aderência). Cada aparelho grava a água
   * na própria chave, então a água dos dois sempre soma. */
  function junta3(l, r, b) {
    l = isObj(l) ? l : {}; r = isObj(r) ? r : {}; b = isObj(b) ? b : {};
    const out = {};
    for (const f of new Set([...Object.keys(l), ...Object.keys(r)])) {
      const lv = l[f], rv = r[f], bv = b[f]; let v;
      if (same(lv, rv)) v = lv;
      else if (same(lv, bv)) v = rv;
      else if (same(rv, bv)) v = lv;
      else if ((isObj(lv) || lv === undefined) && (isObj(rv) || rv === undefined) && (isObj(lv) || isObj(rv))) { v = junta3(lv, rv, bv); if (v === undefined) return undefined; }
      else return undefined;
      if (v !== undefined) out[f] = clone(v);
    }
    return out;
  }
  const juntarDia = (l, r, b) => junta3(l, r, b);
  // Junção automática usada pela sincronização: dia da dieta ou valores importados do Apple Watch.
  const autoMerge = (key, l, r, b) => key === 'dieta' ? juntarDia(l, r, b) : juntarImportados(key, l, r, b);

  // Treino do Watch juntado a um treino digitado em outro aparelho: o avulso some e completa o digitado.
  function fixJuntados(sess) {
    if (!Array.isArray(sess)) return sess;
    const alvo = new Map(sess.filter(s => isObj(s) && s.aw && s.id !== s.aw).map(s => [s.aw, s]));
    if (!alvo.size) return sess;
    return sess.filter(s => {
      if (!isObj(s) || !alvo.has(s.id) || s.ex) return true;
      const m = alvo.get(s.id), si = isObj(s.imp) ? s.imp : {}, mi = isObj(m.imp) ? { ...m.imp } : {};
      for (const f of ['dur', 'kcal', 'fc', 'fcMax']) if (blank(m[f]) && !blank(s[f])) { m[f] = s[f]; if (f in si) mi[f] = si[f]; }
      if (Object.keys(mi).length) m.imp = mi;
      return false;
    });
  }

  // Forma canônica do que sincroniza. Recebe um estado completo do app (ou só as listas).
  function normalize(st) {
    st = isObj(st) ? st : {};
    const out = {};
    for (const k of Object.keys(st)) {
      if (LOCAL.includes(k) || st[k] === undefined) continue;
      const v = st[k];
      out[k] = Array.isArray(v) ? clone(v.filter(x => !isEx(x))) : clone(v); // desconhecido: vai como está
    }
    for (const k of LISTS) {
      out[k] = Array.isArray(out[k]) ? out[k] : [];
      if (k !== 'watch' && k !== 'med') out[k] = out[k].filter(x => !isObj(x) || typeof x.id === 'string');
    }
    out.watch = fixWatch(arr(out.watch));
    out.med = fixMed(arr(out.med));
    out.dieta = fixDias(arr(out.dieta));
    out.sess = fixJuntados(out.sess);
    unifyMods(out); unifyModelos(out);
    out.fmt = FMT;
    return out;
  }

  // A nuvem foi gravada por uma versão com formato mais novo que esta: não grave por cima.
  const tooNew = raw => !!(raw && Number(raw.fmt) > FMT);

  /* A nuvem foi gravada por uma versão antiga (formato menor), que descartava o que não conhecia.
   * O que sumiu por isso volta da última versão sincronizada (base), em vez de virar "apagado". */
  function adopt(raw, base) {
    if (!isObj(raw) || !isObj(base) || (Number(raw.fmt) || 1) >= FMT) return raw;
    const out = clone(raw);
    for (const k of Object.keys(base)) if (!LOCAL.includes(k) && !V1_LISTS.includes(k) && !(k in out)) out[k] = clone(base[k]);
    for (const [k, fields] of Object.entries(V2_FIELDS)) {
      const B = new Map(arr(base[k]).map(x => [x.id, x]));
      for (const it of arr(out[k])) {
        const b = B.get(it.id); if (!b) continue;
        for (const f of fields) if (!(f in it) && b[f] !== undefined) it[f] = clone(b[f]);
      }
    }
    return out;
  }

  // Exemplo antigo sem marca (exLegacy): não dá para separar o que é exemplo, então nada sobe até a pessoa decidir.
  const legacyBlocked = S => !!(S && S.exLegacy && S.exemplo);

  /* Arruma o estado deste aparelho (com exemplos) nas mesmas regras. Muda S no lugar e devolve S. */
  function tidy(S) {
    for (const k of LISTS) if (!Array.isArray(S[k])) S[k] = [];
    const realW = new Set(arr(S.watch).filter(x => !isEx(x)).map(x => x.data));
    S.watch = fixWatch(arr(S.watch).filter(x => !isEx(x) || !realW.has(x.data)));
    const realM = new Set(arr(S.med).filter(x => !isEx(x)).map(x => x.data));
    const exM = arr(S.med).filter(x => isEx(x) && !realM.has(x.data));
    S.med = [...fixMed(arr(S.med).filter(x => !isEx(x))), ...exM.map(x => ({ ...x }))].sort((a, b) => byStr(a.data, b.data));
    // exemplos ficam com id próprio para não ocupar o id do dia
    for (const x of S.med) if (isEx(x) && x.id === mid(x.data)) x.id = 'ex-' + x.id;
    const realD = new Set(arr(S.dieta).filter(x => !isEx(x)).map(x => x.data));
    S.dieta = [...fixDias(arr(S.dieta).filter(x => !isEx(x))), ...arr(S.dieta).filter(x => isEx(x) && !realD.has(x.data))]
      .map(x => isEx(x) && x.id === did(x.data) ? { ...x, id: 'ex-' + x.id } : x).sort((a, b) => byStr(a.data, b.data));
    S.sess = fixJuntados(S.sess);
    unifyMods(S); unifyModelos(S);
    return S;
  }

  // Parte do estado do app que sobe para a nuvem.
  function payload(S) { return normalize(S); }

  // Vazio = nenhum registro da pessoa (modalidades e modelos sozinhos, e exemplos, contam como vazio).
  const isEmpty = st => !st || !Object.keys(st).some(k => !LOCAL.includes(k) && !CONFIG.includes(k) && Array.isArray(st[k]) && st[k].some(x => isObj(x) && !isEx(x)));
  const counts = st => Object.fromEntries(LISTS.map(k => [k, arr(st && st[k]).filter(x => !isEx(x)).length]));

  /* Junta o que veio da nuvem com o que é só deste aparelho (ui, lastBackup, exemplos...).
   * Tudo o que veio da nuvem entra, inclusive listas desconhecidas. Se chegaram dados de verdade,
   * os exemplos saem. Se não, os exemplos ficam, apontando para as modalidades de mesmo nome da nuvem. */
  function combine(S, data) {
    const d = normalize(data);
    delete d.fmt;
    const out = {};
    for (const k of LOCAL) if (k !== 'fmt' && S[k] !== undefined) out[k] = S[k];
    Object.assign(out, clone(d));
    if (!isEmpty(d)) { out.exemplo = false; out.exLegacy = false; return out; }
    const oldName = {}; for (const m of arr(S.mods)) oldName[m.id] = normName(m.nome);
    const newId = {}; for (const m of d.mods) newId[normName(m.nome)] = m.id;
    const ids = new Set(d.mods.map(m => m.id));
    const remap = id => !id || ids.has(id) ? id : (newId[oldName[id]] || '');
    for (const k of Object.keys(S)) {
      if (LOCAL.includes(k) || !Array.isArray(S[k])) continue;
      const ex = arr(S[k]).filter(isEx).map(clone);
      if (!ex.length) continue;
      ex.forEach(x => { if (x.mod) x.mod = remap(x.mod); });
      const cur = Array.isArray(out[k]) ? out[k] : [];
      out[k] = k === 'watch' || k === 'med' || k === 'dieta' ? [...cur, ...ex.filter(x => !cur.some(w => w.data === x.data))] : [...cur, ...ex];
    }
    return out;
  }

  return { FMT, LISTS, LOCAL, wid, mid, normName, canon, fixWatch, fixMed, unifyMods, unifyModelos, normalize, tooNew, adopt,
    tidy, payload, legacyBlocked, isEmpty, counts, combine, juntarImportados, fixJuntados, did, fixDias, juntarDia, autoMerge };
});
