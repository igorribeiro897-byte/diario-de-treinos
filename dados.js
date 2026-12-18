/* Diário de treinos: regras dos dados que sincronizam entre aparelhos.
 * - Só sobem sess, med, metas, mods e watch. Itens de exemplo (ex) nunca sobem.
 * - Preferências de tela (ui), data do último backup e marcas locais não sobem.
 * - Dia do Apple Watch tem id fixo pela data ("w-AAAA-MM-DD"): o mesmo dia lançado em dois aparelhos é o mesmo item.
 * - Modalidades de mesmo nome (sem diferença de maiúsculas, acentos e espaços) viram uma só,
 *   e os treinos e metas passam a apontar para ela. Treinos manuais mantêm o próprio id.
 * Funciona no navegador (window.Dados) e no Node (testes).
 */
(function (root, factory) {
  const m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m; else root.Dados = m;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const LISTS = ['mods', 'sess', 'med', 'metas', 'watch'];
  const DATA = ['sess', 'med', 'metas', 'watch']; // modalidades sozinhas não contam como "dados"
  const clone = x => JSON.parse(JSON.stringify(x));
  const isEx = x => !!(x && x.ex);
  const arr = v => Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : [];

  const wid = data => 'w-' + data;
  const normName = n => String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().replace(/\s+/g, ' ').toLowerCase();

  // Dias do Watch: id = data; dois registros da mesma data viram um (o primeiro manda, o outro só completa campos vazios).
  function fixWatch(list) {
    const by = new Map(), out = [];
    for (const w of list) {
      if (!w.data) continue;
      const it = { ...w, id: wid(w.data) };
      const prev = by.get(it.id);
      if (!prev) { by.set(it.id, it); out.push(it); continue; }
      for (const k of Object.keys(it)) if (prev[k] === undefined || prev[k] === null || prev[k] === '') prev[k] = it[k];
    }
    return out.sort((a, b) => a.data < b.data ? -1 : a.data > b.data ? 1 : 0);
  }

  // Modalidades de mesmo nome: fica a de menor id (o mesmo em todos os aparelhos); treinos e metas são reapontados.
  function unifyMods(st) {
    const keep = new Map(), map = {};
    for (const m of [...st.mods].sort((a, b) => String(a.id) < String(b.id) ? -1 : String(a.id) > String(b.id) ? 1 : 0)) {
      const k = normName(m.nome);
      if (!k) continue;
      if (keep.has(k)) map[m.id] = keep.get(k).id; else keep.set(k, m);
    }
    if (!Object.keys(map).length) return st;
    st.mods = st.mods.filter(m => !map[m.id]);
    for (const s of st.sess) if (map[s.mod]) s.mod = map[s.mod];
    for (const g of st.metas) if (g.mod && map[g.mod]) g.mod = map[g.mod];
    return st;
  }

  // Forma canônica do que sincroniza. Recebe só as listas (ou um estado completo do app).
  function normalize(st) {
    st = st || {};
    const out = {};
    for (const k of LISTS) out[k] = clone(arr(st[k]).filter(x => !isEx(x)));
    for (const k of LISTS) out[k] = out[k].filter(x => typeof x.id === 'string' || k === 'watch');
    out.watch = fixWatch(out.watch);
    return unifyMods(out);
  }

  // Exemplo antigo sem marca (exLegacy): não dá para separar o que é exemplo, então nada sobe até a pessoa decidir.
  const legacyBlocked = S => !!(S && S.exLegacy && S.exemplo);

  /* Arruma o estado deste aparelho (com exemplos) nas mesmas regras: id do dia do Watch pela data
   * e modalidades de mesmo nome unidas. Muda S no lugar e devolve S. */
  function tidy(S) {
    const real = new Set(arr(S.watch).filter(x => !isEx(x)).map(x => x.data));
    S.watch = fixWatch(arr(S.watch).filter(x => !isEx(x) || !real.has(x.data)));
    for (const k of ['mods', 'sess', 'metas']) S[k] = arr(S[k]);
    return unifyMods(S);
  }

  // Parte do estado do app que sobe para a nuvem.
  function payload(S) { return normalize(S); }

  const isEmpty = st => !st || !DATA.some(k => arr(st[k]).some(x => !isEx(x)));
  const counts = st => Object.fromEntries(LISTS.map(k => [k, arr(st && st[k]).filter(x => !isEx(x)).length]));

  /* Junta o que veio da nuvem com o que é só deste aparelho (ui, lastBackup, exemplos...).
   * Se chegaram dados de verdade, os exemplos saem. Se não, os exemplos ficam,
   * apontando para as modalidades de mesmo nome que vieram da nuvem. */
  function combine(S, data) {
    const d = normalize(data);
    const out = { ...S, ...clone(d) };
    if (!isEmpty(d)) {
      out.exemplo = false; out.exLegacy = false;
      return out;
    }
    const oldName = {}; for (const m of arr(S.mods)) oldName[m.id] = normName(m.nome);
    const newId = {}; for (const m of d.mods) newId[normName(m.nome)] = m.id;
    const ids = new Set(d.mods.map(m => m.id));
    const remap = id => !id || ids.has(id) ? id : (newId[oldName[id]] || '');
    for (const k of DATA) {
      const ex = arr(S[k]).filter(isEx).map(clone);
      if (k === 'sess' || k === 'metas') ex.forEach(x => { if (x.mod) x.mod = remap(x.mod); });
      out[k] = k === 'watch' ? [...out[k], ...ex.filter(x => !out[k].some(w => w.data === x.data))] : [...out[k], ...ex];
    }
    return out;
  }

  return { LISTS, wid, normName, fixWatch, unifyMods, normalize, tidy, payload, legacyBlocked, isEmpty, counts, combine };
});
