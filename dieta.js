/* Diário de treinos: dieta (só proteína, aderência, plantão, suplementos e água). Cálculos sem tela.
 *
 * Dados (todos sincronizam):
 * - refeicoes:   [{ id, data, hora, g, nome, fav }]   uma por lançamento; nome e gramas são copiados do favorito,
 *                                                     então editar o favorito não muda refeições antigas.
 * - favoritos:   [{ id, nome, g }]
 * - dieta:       [{ id: 'd-AAAA-MM-DD', data, ader: 'plano'|'meio'|'fora', plantao: true, sup: { supId: true },
 *                   agua: { aparelho: ml } }]     um registro por dia; a água soma os aparelhos.
 * - suplementos: [{ id, nome }]
 * - dietaCfg:    [{ id: 'meta', g }, { id: 'agua', on }, { id: 'plano', texto }]
 * Dia sem refeição é "sem dados" (null), nunca zero. Nada aqui afirma causa e efeito.
 * Funciona no navegador (window.Dieta) e no Node (testes).
 */
(function (root, factory) {
  const m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m; else root.Dieta = m;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const pd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addD = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return ymd(d); };
  const wkStart = s => { const d = pd(s); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return ymd(d); };
  const isObj = x => x && typeof x === 'object' && !Array.isArray(x);
  const arr = v => Array.isArray(v) ? v.filter(isObj) : [];
  const ADER = { plano: 'No plano', meio: 'Mais ou menos', fora: 'Fora' };
  const POUCO = 3; // menos que isto de dias com registro: "poucos dados"

  const diaId = data => 'd-' + data;
  // Exemplos só aparecem enquanto não há nenhum registro da pessoa na dieta.
  function fonte(S) {
    const R = arr(S && S.refeicoes), D = arr(S && S.dieta);
    const own = [...R, ...D].some(x => !x.ex);
    return { refeicoes: own ? R.filter(x => !x.ex) : R, dieta: own ? D.filter(x => !x.ex) : D };
  }
  const cfg = (S, id) => arr(S && S.dietaCfg).find(x => x.id === id) || null;
  const meta = S => { const c = cfg(S, 'meta'); return c && +c.g > 0 ? +c.g : null; };
  const aguaOn = S => !!(cfg(S, 'agua') || {}).on;
  const plano = S => String((cfg(S, 'plano') || {}).texto || '').trim();

  const refeicoesDe = (F, data) => F.refeicoes.filter(r => r.data === data).sort((a, b) => String(a.hora || '').localeCompare(String(b.hora || '')) || String(a.id).localeCompare(String(b.id)));
  const diaDe = (F, data) => F.dieta.find(d => d.data === data) || null;
  // Proteína do dia em gramas, ou null quando não há nenhuma refeição (sem dados).
  function proteina(F, data) {
    const l = refeicoesDe(F, data); if (!l.length) return null;
    return Math.round(l.reduce((a, r) => a + (+r.g || 0), 0) * 10) / 10;
  }
  const agua = dia => dia && isObj(dia.agua) ? Object.values(dia.agua).reduce((a, v) => a + (+v || 0), 0) : 0;

  // Favoritos mais usados primeiro (contando as refeições lançadas por eles), depois por nome.
  function favoritos(S) {
    const n = {}; for (const r of arr(S && S.refeicoes)) if (r.fav && !r.ex) n[r.fav] = (n[r.fav] || 0) + 1;
    return arr(S && S.favoritos).filter(f => !f.ex).map(f => ({ ...f, usos: n[f.id] || 0 }))
      .sort((a, b) => b.usos - a.usos || String(a.nome).localeCompare(String(b.nome), 'pt'));
  }

  // Média de proteína dos dias COM registro nos últimos n dias (contando hoje).
  function media(F, hoje, n) {
    let s = 0, dias = 0;
    for (let i = 0; i < n; i++) { const p = proteina(F, addD(hoje, -i)); if (p != null) { s += p; dias++; } }
    return { media: dias ? Math.round(s / dias) : null, dias, janela: n, pouco: dias < POUCO };
  }
  // Dias que bateram a meta, entre os dias com registro.
  function naMeta(F, hoje, n, m) {
    let bateu = 0, dias = 0;
    for (let i = 0; i < n; i++) { const p = proteina(F, addD(hoje, -i)); if (p != null) { dias++; if (m && p >= m) bateu++; } }
    return { bateu, dias, janela: n, pouco: dias < POUCO };
  }
  // Aderência em dias de plantão e de folga (dias sem aderência marcada ficam de fora).
  function aderencia(F, hoje, n) {
    const z = () => ({ plano: 0, meio: 0, fora: 0, n: 0 }), out = { plantao: z(), folga: z() };
    for (let i = 0; i < n; i++) {
      const d = diaDe(F, addD(hoje, -i)); if (!d || !ADER[d.ader]) continue;
      const g = d.plantao ? out.plantao : out.folga; g[d.ader]++; g.n++;
    }
    out.plantao.pouco = out.plantao.n < POUCO; out.folga.pouco = out.folga.n < POUCO;
    return out;
  }
  /* Semanas (segunda a domingo), da mais recente para trás: proteína média dos dias com registro, aderência e
   * peso médio (pesos = [{ d, v }], um por dia). Semana atual entra só até hoje. */
  function semanas(F, hoje, k, pesos) {
    const out = [];
    for (let w = 0; w < k; w++) {
      const ini = addD(wkStart(hoje), -7 * w), fim = addD(ini, 6);
      let ps = 0, pd2 = 0; const ad = { plano: 0, meio: 0, fora: 0, n: 0 };
      for (let i = 0; i < 7; i++) {
        const d = addD(ini, i); if (d > hoje) break;
        const p = proteina(F, d); if (p != null) { ps += p; pd2++; }
        const r = diaDe(F, d); if (r && ADER[r.ader]) { ad[r.ader]++; ad.n++; }
      }
      const pw = (pesos || []).filter(x => x.d >= ini && x.d <= fim);
      out.push({ ini, fim, prot: { media: pd2 ? Math.round(ps / pd2) : null, dias: pd2 }, ader: ad,
        peso: { media: pw.length ? Math.round(pw.reduce((a, x) => a + x.v, 0) / pw.length * 10) / 10 : null, n: pw.length } });
    }
    return out;
  }
  // Sugestão de meta pela média de peso: faixa de 1,6 a 2,2 g/kg; o valor proposto usa 1,8 g/kg, em múltiplos de 5.
  function sugerirMeta(pesoMedio) {
    if (!(pesoMedio > 0)) return null;
    return { peso: pesoMedio, min: Math.round(pesoMedio * 1.6), max: Math.round(pesoMedio * 2.2), sug: Math.round(pesoMedio * 1.8 / 5) * 5 };
  }
  // Peso médio dos últimos 7 dias com pesagem (ou a última pesagem).
  function pesoMedio(pesos, hoje) {
    const l = (pesos || []).filter(x => x.d <= hoje && x.d > addD(hoje, -7));
    if (l.length) return Math.round(l.reduce((a, x) => a + x.v, 0) / l.length * 10) / 10;
    const u = (pesos || []).filter(x => x.d <= hoje).slice(-1)[0]; return u ? u.v : null;
  }

  return { ADER, POUCO, diaId, fonte, cfg, meta, aguaOn, plano, refeicoesDe, diaDe, proteina, agua, favoritos, media, naMeta,
    aderencia, semanas, sugerirMeta, pesoMedio, wkStart, addD };
});
