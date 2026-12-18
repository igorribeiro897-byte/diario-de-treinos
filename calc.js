/* Diário de treinos: cálculos (sem tela). Emagrecimento, composição corporal e cargas da musculação.
 * Funciona no navegador (window.Calc) e no Node (testes).
 * Regra geral: com poucos dados, devolve null e um motivo, em vez de estimar.
 */
(function (root, factory) {
  const m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m; else root.Calc = m;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const DAY = 864e5;
  const t = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
  const iso = ms => new Date(ms).toISOString().slice(0, 10);
  const addD = (s, n) => iso(t(s) + n * DAY);
  const num = v => v === null || v === undefined || v === '' || isNaN(+v) ? null : +v;
  const r2 = v => v == null ? null : Math.round(v * 100) / 100;
  const normName = n => String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().replace(/\s+/g, ' ').toLowerCase();

  // Peso com vírgula ou ponto ("82,4", "82.4", " 82 "). Devolve número ou null.
  function parseNum(x) {
    const s = String(x == null ? '' : x).trim().replace(/\s/g, '');
    if (!s || !/^\d+([.,]\d+)?$/.test(s)) return null;
    return +s.replace(',', '.');
  }

  // Pesagens, uma por dia (a última anotada no dia), em ordem de data. Exemplos só contam se não houver dados próprios.
  function weights(med) {
    const by = new Map();
    for (const m of med || []) { const v = num(m && m.peso); if (v != null && m.data) by.set(m.data, v); }
    return [...by].map(([d, v]) => ({ d, v })).sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0);
  }

  const MIN_MA = 2;     // pesagens mínimas numa janela de 7 dias para calcular a média
  // Média das pesagens nos 7 dias que terminam em `end` (inclusive). null se houver menos de MIN_MA.
  function ma7(ws, end, min) {
    const from = addD(end, -6), p = ws.filter(w => w.d >= from && w.d <= end);
    return p.length >= (min || MIN_MA) ? { v: p.reduce((a, w) => a + w.v, 0) / p.length, n: p.length } : null;
  }
  // Linha da média móvel: um ponto em cada dia com pesagem, a partir de MIN_MA pesagens na janela.
  function maSeries(ws, from, to) {
    return ws.filter(w => w.d >= from && w.d <= to).map(w => { const m = ma7(ws, w.d); return m && { d: w.d, v: m.v }; }).filter(Boolean);
  }
  // Inclinação (kg por dia) da reta que melhor passa pelas pesagens.
  function slope(p) {
    const n = p.length, x = p.map(w => (t(w.d) - t(p[0].d)) / DAY), y = p.map(w => w.v);
    const mx = x.reduce((a, b) => a + b, 0) / n, my = y.reduce((a, b) => a + b, 0) / n;
    let sxy = 0, sxx = 0; for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; }
    return sxx ? sxy / sxx : null;
  }

  /* Resumo do emagrecimento em `today`.
   * cur: média de 7 dias (precisa de 2+ pesagens nos últimos 7 dias)
   * d7 / d30: diferença entre a média de hoje e a de 7 / 30 dias atrás (precisa das duas médias)
   * rate: ritmo em kg/semana pela reta das pesagens dos últimos 28 dias (4+ pesagens cobrindo 14+ dias)
   * pct: ritmo em % do peso por semana
   * goal: distância até a meta de peso (a partir da média, ou da última pesagem) e semanas no ritmo atual
   * why: motivos para o que não foi calculado */
  function summary(med, today, alvo) {
    const ws = weights(med), last = ws.length ? ws[ws.length - 1] : null, why = {};
    const m0 = ma7(ws, today), cur = m0 ? m0.v : null;
    const n7 = ws.filter(w => w.d > addD(today, -7) && w.d <= today).length;
    if (!m0) why.cur = n7 ? 'Só 1 pesagem nos últimos 7 dias: pese-se pelo menos 2 vezes por semana para ver a média.' : 'Nenhuma pesagem nos últimos 7 dias.';
    const diff = days => { const a = ma7(ws, addD(today, -days)); return m0 && a ? m0.v - a.v : null; };
    const d7 = diff(7), d30 = diff(30);
    if (d7 == null) why.d7 = 'Poucas pesagens para comparar com 7 dias atrás.';
    if (d30 == null) why.d30 = 'Poucas pesagens para comparar com 30 dias atrás.';
    const p28 = ws.filter(w => w.d > addD(today, -28) && w.d <= today);
    let rate = null;
    if (p28.length >= 4 && (t(p28[p28.length - 1].d) - t(p28[0].d)) / DAY >= 14) { const s = slope(p28); rate = s == null ? null : s * 7; }
    else why.rate = 'O ritmo precisa de 4 pesagens ou mais, cobrindo pelo menos 2 das últimas 4 semanas.';
    const ref = cur != null ? cur : null;
    const pct = rate != null && ref ? rate / ref * 100 : (rate != null && last ? rate / last.v * 100 : null);
    let goal = null;
    const a = num(alvo);
    if (a != null && (cur != null || last)) {
      const from = cur != null ? cur : last.v, falta = from - a; // >0: falta perder
      const right = rate != null && Math.abs(rate) >= 0.05 && Math.sign(rate) === -Math.sign(falta);
      goal = { alvo: a, falta, base: cur != null ? 'media' : 'ultima', semanas: Math.abs(falta) < 0.05 ? 0 : right ? Math.abs(falta / rate) : null };
    }
    return { last, cur, n7, d7, d30, rate, pct, goal, why, count: ws.length };
  }

  /* Composição corporal: só com peso e % de gordura do MESMO dia (o mesmo registro).
   * massa gorda = peso × gordura%, massa magra = peso − massa gorda. */
  function comp(med) {
    return (med || []).map(m => {
      const p = num(m && m.peso), g = num(m && m.gordura);
      if (p == null || g == null || !m.data || g < 0 || g >= 100) return null;
      const gorda = p * g / 100;
      return { d: m.data, peso: p, gordura: g, gorda: r2(gorda), magra: r2(p - gorda) };
    }).filter(Boolean).sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0);
  }
  // Primeiro e último valor de um campo a partir de `from`, e a variação. null se houver menos de 2 valores.
  function change(points, key, from) {
    const p = points.filter(x => x.d >= from && num(x[key]) != null);
    if (!p.length) return null;
    const a = p[0], b = p[p.length - 1];
    return { first: a, last: b, v: +b[key], delta: p.length > 1 ? +b[key] - +a[key] : null };
  }

  /* ---------- musculação ---------- */
  // Texto antigo como "4×10 · 60 kg" ou "3x12 - 22,5kg": lido só para mostrar a carga anterior (o texto não muda).
  function parseLegacy(d) {
    const s = String(d || '');
    const m = /(\d+)\s*[x×]\s*(\d+)/i.exec(s), k = /(\d+(?:[.,]\d+)?)\s*kg/i.exec(s);
    if (!k) return null;
    return { s: m ? +m[1] : null, r: m ? +m[2] : null, kg: +k[1].replace(',', '.') };
  }
  // Séries de um exercício num treino: das listas novas (exs) e, para histórico, dos textos antigos (ativ).
  function entriesOf(sess, nome) {
    const k = normName(nome), out = [];
    for (const e of sess.exs || []) if (normName(e.n) === k && num(e.kg) != null) out.push({ s: num(e.s), r: num(e.r), kg: +e.kg });
    if (!out.length) for (const a of sess.ativ || []) if (normName(a.n) === k) { const p = parseLegacy(a.d); if (p) out.push(p); }
    return out;
  }
  // `a` veio antes do treino `ref`? No mesmo dia, um treino novo (sem id) vem depois de todos; os salvos seguem a ordem do id.
  const before = (a, ref) => a.data < ref.data || (a.data === ref.data && a.id !== ref.id && (!ref.id || String(a.id) < String(ref.id)));
  // Última vez que o exercício foi feito antes do treino `ref` ({data, id}).
  function previous(sessions, nome, ref) {
    const l = (sessions || []).filter(s => s.id !== ref.id && before(s, ref))
      .sort((a, b) => a.data < b.data ? 1 : a.data > b.data ? -1 : 0);
    for (const s of l) { const e = entriesOf(s, nome); if (e.length) return { data: s.data, id: s.id, ...e.reduce((a, b) => b.kg > a.kg ? b : a) }; }
    return null;
  }
  // Maior carga do exercício antes do treino `ref`.
  function best(sessions, nome, ref) {
    let b = null;
    for (const s of sessions || []) if (s.id !== ref.id && before(s, ref)) for (const e of entriesOf(s, nome)) if (!b || e.kg > b.kg) b = { kg: e.kg, data: s.data };
    return b;
  }
  // Recorde: carga maior que todas as anteriores (só quando já existe carga anterior para comparar).
  function record(sessions, nome, kg, ref) {
    const k = num(kg); if (k == null || k <= 0) return null;
    const b = best(sessions, nome, ref);
    return b && k > b.kg ? { kg: k, antes: b.kg, data: b.data } : null;
  }

  return { parseNum, weights, ma7, maSeries, summary, comp, change, parseLegacy, entriesOf, previous, best, record, addD, MIN_MA };
});
