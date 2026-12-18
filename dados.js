/* Diário de treinos: regras dos dados que sincronizam entre aparelhos.
 * - Sobe tudo o que o app guarda, menos o que é só deste aparelho (LOCAL: preferências de tela, data do backup,
 *   marcas de exemplo). Listas e campos que esta versão não conhece são PRESERVADOS, nunca descartados:
 *   assim um aparelho com versão antiga não apaga da nuvem o que uma versão nova criou.
 * - FMT é a versão do formato. Se a nuvem tiver formato mais novo, o app não grava e pede para atualizar (tooNew).
 * - Itens de exemplo (ex) nunca sobem.
 * - Dia do Apple Watch tem id fixo pela data ("w-AAAA-MM-DD"); medidas do mesmo dia também ("m-AAAA-MM-DD").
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
  const LISTS = ['mods', 'sess', 'med', 'metas', 'watch', 'modelos'];  // listas que esta versão conhece
  const CONFIG = ['mods', 'modelos'];                                  // configuração: sozinha não conta como "dados"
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
  const mid = data => 'm-' + data;
  const normName = n => String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().replace(/\s+/g, ' ').toLowerCase();
  const blank = v => v === undefined || v === null || v === '';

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
    for (const k of ['sess', 'metas', 'modelos']) for (const x of arr(st[k])) if (x.mod && map[x.mod]) x.mod = map[x.mod];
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
      out[k] = k === 'watch' || k === 'med' ? [...cur, ...ex.filter(x => !cur.some(w => w.data === x.data))] : [...cur, ...ex];
    }
    return out;
  }

  return { FMT, LISTS, LOCAL, wid, mid, normName, canon, fixWatch, fixMed, unifyMods, unifyModelos, normalize, tooNew, adopt,
    tidy, payload, legacyBlocked, isEmpty, counts, combine };
});
