/* Diário de treinos: importação do Apple Watch (texto do app Atalhos e CSV).
 *
 * Texto do Atalhos: um registro por linha, campos separados por ponto e vírgula (;), tabulação ou barra (|):
 *   peso;2026-12-18;82,4          gordura;2026-12-18;22,1      passos;2026-12-18;9120
 *   ativas;2026-12-18;540         repouso;2026-12-18;1700      fcr;2026-12-18;58
 *   treino;2026-12-18 07:30;Treino de força tradicional;55;420;;128;165
 *          (início; tipo; duração em min; kcal; distância em km; FC média; FC máxima)
 * Vírgula ou ponto decimal, campos vazios e unidades (kg, kcal, bpm) são aceitos. Nas calorias a vírgula é sempre
 * decimal; "1.702" (ambíguo) é decidido pelo texto inteiro e avisado na prévia. Amostras do mesmo dia são somadas
 * com as casas decimais e arredondadas só no fim. Linhas desconhecidas
 * são ignoradas e contadas. Linhas repetidas idênticas entram uma vez só.
 *
 * Regras ao gravar (aplicar):
 * - Dia do Watch tem id "w-AAAA-MM-DD"; medidas "m-AAAA-MM-DD"; treino importado "aw-AAAAMMDDHHMM-tipo".
 *   O mesmo texto importado no iPhone e no iPad gera os mesmos ids: nada duplica.
 * - Cada item guarda em "imp" o último valor importado de cada campo. Um campo só é atualizado se estiver vazio
 *   ou ainda tiver o valor importado; o que a pessoa digitou (valor diferente do importado) nunca é trocado.
 *   Assim o dia de hoje, que é parcial, se atualiza a cada importação.
 * - Treino importado no mesmo dia e modalidade de um treino digitado pode ser juntado a ele ("aw" = id do
 *   treino do Watch): exercícios, WOD, esforço e anotações ficam; só kcal, FC e duração vazias são completadas.
 * - Tipos de treino da Apple viram modalidades pela lista "mapaWatch", que sincroniza.
 * Funciona no navegador (window.Importa) e no Node (testes).
 */
(function (root, factory) {
  const m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m; else root.Importa = m;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const pad = n => String(n).padStart(2, '0');
  const sem = x => String(x ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const norm = x => sem(x).replace(/[^a-z0-9%]+/g, ' ').trim();
  const blank = v => v === undefined || v === null || v === '';
  const isObj = x => x && typeof x === 'object' && !Array.isArray(x);
  const clone = x => x === undefined ? undefined : JSON.parse(JSON.stringify(x));
  const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

  /* ---------- números, datas e durações ---------- */
  // Limites plausíveis; também decidem se "9.120" é milhar (passos) ou decimal ("82.400" kg = 82,4).
  const LIM = { peso: [20, 400], gordura: [2, 70], mov: [0, 10000], kcalRep: [0, 6000], kcalTot: [0, 15000], passos: [0, 150000],
    fcr: [25, 150], dur: [1, 600], kcal: [0, 5000], dist: [0, 500], fc: [30, 250], fcMax: [30, 250], fcMin: [25, 250], fcMed: [25, 250],
    fcCam: [25, 250], vfc: [1, 300], recup: [0, 120], vo2: [5, 100], exe: [0, 1440], pe: [0, 24], movMeta: [0, 10000], exeMeta: [0, 1440], peMeta: [0, 24] };
  function num(x, max) {
    let s = String(x ?? '').replace(/\u2212/g, '-').replace(/[\s\u00a0\u202f]/g, '');
    const m = /-?\d[\d.,]*/.exec(s); if (!m) return null;
    s = m[0].replace(/[.,]$/, '');
    const c = s.includes(','), d = s.includes('.');
    if (c && d) s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    else if (c || d) {
      const p = s.split(c ? ',' : '.');
      if (p.length > 2) s = p.join('');                                   // 1.234.567
      else if (/^-?\d{1,3}$/.test(p[0]) && /^\d{3}$/.test(p[1]) && max != null && +(p.join('')) <= max) s = p.join(''); // 9.120 passos
      else s = p.join('.');
    }
    const n = parseFloat(s); return isFinite(n) ? n : null;
  }
  /* Calorias (ativas, repouso, total e kcal de treino): a vírgula é sempre decimal ("8,512" = 8,512) e o que começa com
   * "0," ou "0." também ("0,512"). "1.702,345" = 1702,345. Ponto seguido de 3 dígitos ("1.702") é ambíguo: quem decide
   * é a pista tirada do texto inteiro (ponto = 'mil' ou 'dec'). Devolve { v, amb }. */
  const KCAL = ['mov', 'kcalRep', 'kcalTot', 'kcal'];
  function kcalNum(x, ponto) {
    let s = String(x ?? '').replace(/\u2212/g, '-').replace(/[\s\u00a0\u202f]/g, '');
    const m = /-?\d[\d.,]*/.exec(s); if (!m) return null;
    s = m[0].replace(/[.,]$/, '');
    const c = s.includes(','), d = s.includes('.'), en = ponto === 'en'; let amb = false, alt = null;
    if (c && d) s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    else if (/^-?0[.,]\d/.test(s)) s = s.replace(',', '.');
    else if (c) { const p = s.split(','); s = p.length > 2 || (en && /^\d{3}$/.test(p[1])) ? p.join('') : p.join('.'); }   // em inglês "1,702" = 1702
    else if (d) {
      const p = s.split('.');
      if (p.length > 2) s = p.join('');
      else if (en) s = p.join('.');                                                     // em inglês o ponto é decimal: "543.217"
      else if (/^-?[1-9]\d{0,2}$/.test(p[0]) && /^\d{3}$/.test(p[1])) { amb = true; s = ponto === 'dec' ? p.join('.') : p.join(''); alt = parseFloat(ponto === 'dec' ? p.join('') : p.join('.')); }
      else s = p.join('.');
    }
    const n = parseFloat(s); return isFinite(n) ? (amb ? { v: n, amb, alt } : { v: n, amb }) : null;
  }
  // Datas no formato em inglês do Atalhos ("Dec 11, 2026 at 10:04 AM"): mês antes do dia, ou AM/PM.
  const dataIngles = x => { const t = sem(x).trim(); return /^[a-z]{3,}\.?\s+\d{1,2},?\s+\d{4}/.test(t) || /\d:\d{2}(:\d{2})?\s*[ap]\.?\s?m\b/.test(t); };
  // Como o texto escreve decimais, pelos números que não são passos: vírgula decimal ("82,4") → ponto é milhar;
  // ponto decimal ("540.5", "0.512") → ponto é decimal. Sem pista, ou com as duas, vale o padrão brasileiro (milhar).
  function pistaPonto(vals) {
    let virg = null, pto = null;
    for (const raw of vals) {
      const m = /\d[\d.,]*\d|\d/.exec(String(raw ?? '').replace(/[\s\u00a0\u202f]/g, '')); if (!m) continue;
      const t = m[0], c = t.lastIndexOf(','), d = t.lastIndexOf('.');
      if (c >= 0 && d >= 0) { if (c > d) virg = virg || t; else pto = pto || t; }
      else if (c >= 0) { if (t.split(',').length === 2) virg = virg || t; }
      else if (d >= 0) { const p = t.split('.'); if (p.length === 2 && (!/^\d{3}$/.test(p[1]) || p[0] === '0')) pto = pto || t; }
    }
    if (virg && !pto) return { ponto: 'mil', motivo: 'virgula', ex: virg };
    if (pto && !virg) return { ponto: 'dec', motivo: 'ponto', ex: pto };
    return { ponto: 'mil', motivo: virg ? 'misto' : 'padrao', ex: null };
  }
  const anotaAmb = (R, pista, raw, v) => {
    const A = R.ambiguos = R.ambiguos || { n: 0, ex: [], ponto: pista.ponto, motivo: pista.motivo, pista: pista.ex };
    A.n++; if (A.ex.length < 3) A.ex.push({ texto: String(raw).trim(), v });
  };

  const MESES = { jan: 1, fev: 2, feb: 2, mar: 3, abr: 4, apr: 4, mai: 5, may: 5, jun: 6, jul: 7, ago: 8, aug: 8, set: 9, sep: 9, out: 10, oct: 10, nov: 11, dez: 12, dec: 12 };
  // Aceita 2026-12-18[T07:30], 18/12/2026 07:30, "18 de dez. de 2026 às 07:30", "Dec 18, 2026 at 7:30 AM".
  function dataHora(x) {
    const s = sem(x).trim(); let m, y, mo, d, h = null, mi = null, rest = '';
    if ((m = /(\d{4})-(\d{1,2})-(\d{1,2})(?:[t\s]+(\d{1,2}):(\d{2}))?/.exec(s))) { y = +m[1]; mo = +m[2]; d = +m[3]; if (m[4] != null) { h = +m[4]; mi = +m[5]; } }
    else if ((m = /(\d{1,2})\/(\d{1,2})\/(\d{2,4})/.exec(s))) { let a = +m[1], b = +m[2]; y = +m[3]; if (y < 100) y += 2000; if (b > 12 && a <= 12) [a, b] = [b, a]; d = a; mo = b; }
    else if ((m = /(\d{1,2})(?:\s+de)?\s+([a-z]{3})[a-z]*\.?,?(?:\s+de)?\s+(\d{4})/.exec(s)) && MESES[m[2]]) { d = +m[1]; mo = MESES[m[2]]; y = +m[3]; }
    else if ((m = /([a-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})/.exec(s)) && MESES[m[1]]) { mo = MESES[m[1]]; d = +m[2]; y = +m[3]; }
    else return null;
    if (h == null) {
      rest = s.slice(m.index + m[0].length);
      const t = /(\d{1,2}):(\d{2})(?::\d{2})?\s*(a\.?\s?m\.?|p\.?\s?m\.?)?/.exec(rest);
      if (t) { h = +t[1]; mi = +t[2]; const ap = (t[3] || '').replace(/[.\s]/g, ''); if (ap === 'pm' && h < 12) h += 12; if (ap === 'am' && h === 12) h = 0; }
    }
    const dt = new Date(y, mo - 1, d);
    if (y < 2000 || y > 2100 || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
    if (h != null && (h > 23 || mi > 59)) h = mi = null;
    return { data: `${y}-${pad(mo)}-${pad(d)}`, hora: h == null ? null : `${pad(h)}:${pad(mi)}` };
  }
  // Duração em minutos: 55, "55 min", "1:05" (h:mm), "0:45:12" (h:mm:ss), "1h05", "3300 s".
  function minutos(x, unit) {
    const s = sem(x).trim(); if (!s) return null; let m;
    if ((m = /^(\d+):(\d{1,2}):(\d{1,2})$/.exec(s))) return +m[1] * 60 + +m[2] + +m[3] / 60;
    if ((m = /^(\d+):(\d{1,2})$/.exec(s))) return +m[1] * 60 + +m[2];
    if ((m = /^(\d+)\s*h\s*(\d{1,2})?\s*(min|m)?$/.exec(s))) return +m[1] * 60 + (+m[2] || 0);
    const n = num(s); if (n == null) return null;
    const u = /\d\s*(s|seg|segundos?|sec|seconds?)$/.test(s) ? 's' : /\d\s*(h|hr|hrs|horas?|hours?)$/.test(s) ? 'h' : /\d\s*min/.test(s) ? 'min' : unit;
    return u === 's' ? n / 60 : u === 'h' ? n * 60 : u === 'min' ? n : n > 600 ? n / 60 : n;
  }
  // Durações do sono (CSV): "7:30", "45 min", horas decimais.
  function durSono(x, unit) {
    x = String(x ?? '').trim().toLowerCase(); if (!x) return null;
    let m = /^(\d+)\s*(?:h|:)\s*(\d{1,2})?(?::\d{2})?\s*(?:min)?$/.exec(x); if (m) return +m[1] * 60 + (+m[2] || 0);
    m = /^(\d+)\s*min$/.exec(x); if (m) return +m[1];
    const n = parseFloat(x.replace(/[^\d,.]/g, '').replace(',', '.')); if (isNaN(n)) return null;
    return Math.round(unit === 'min' ? n : unit === 'h' ? n * 60 : n <= 16 ? n * 60 : n);
  }
  const hhmm = x => { const m = /(\d{1,2}):(\d{2})/.exec(String(x || '')); return m && +m[1] < 24 ? `${pad(+m[1])}:${m[2]}` : null; };
  const ok = (k, v) => v != null && (!LIM[k] || (v >= LIM[k][0] && v <= LIM[k][1]));
  const DEC = { peso: 2, gordura: 1, dist: 2 };
  const arred = (k, v) => { const p = 10 ** (DEC[k] || 0); return Math.round(v * p) / p; };

  /* ---------- tipos de treino da Apple ---------- */
  // id estável (o mesmo em português e inglês), nome em português, reconhecimento pelo texto.
  const TIPOS = [
    ['forcaFuncional', 'Treino de força funcional', /funcional|functional/, 'forca'],
    ['forcaTradicional', 'Treino de força tradicional', /tradicional|traditional|strength|forca|muscula|weight ?lift/, 'forca'],
    ['core', 'Treino de core', /\bcore\b|abdom/, ''],
    ['crossTraining', 'Cross training', /cross ?training|treino cruzado|cross ?fit|crosstraining/, 'wod'],
    ['hiit', 'HIIT', /hiit|high ?intensity|alta intensidade|intervalad/, 'wod'],
    ['corrida', 'Corrida', /corrida|running|\brun\b|correr/, ''],
    ['caminhada', 'Caminhada', /caminhada|walk/, ''],
    ['trilha', 'Trilha', /trilha|hiking|\bhike\b/, ''],
    ['ciclismo', 'Ciclismo', /ciclismo|cycling|\bbike\b|bicicleta|pedal/, ''],
    ['natacao', 'Natação', /natacao|swim/, ''],
    ['yoga', 'Yoga', /yoga|ioga/, ''],
    ['pilates', 'Pilates', /pilates/, ''],
    ['remo', 'Remo', /\bremo\b|rowing|rower/, ''],
    ['eliptico', 'Elíptico', /eliptic|elliptical/, ''],
    ['escada', 'Escada', /escada|stair/, ''],
    ['danca', 'Dança', /danca|dance|dancing/, ''],
    ['alongamento', 'Flexibilidade', /flexib|alongamento|stretch|cooldown|desaquecimento|volta a calma/, ''],
    ['cardioMisto', 'Cardio misto', /cardio misto|mixed cardio|mixedcardio/, ''],
    ['boxe', 'Boxe', /boxe|boxing|kickbox/, ''],
    ['lutas', 'Artes marciais', /artes marciais|martial|jiu|judo|karate|muay/, ''],
    ['futebol', 'Futebol', /futebol|soccer/, ''],
    ['tenis', 'Tênis', /\btenis\b|tennis/, ''],
    ['outro', 'Outro', /^(outro|other|hkworkoutactivitytypeother)$/, ''],
  ];
  // Pistas para sugerir uma das modalidades da pessoa.
  const PISTA = { forcaTradicional: /muscula|forca|academia|maromba/, forcaFuncional: /muscula|forca|funcional|academia/, core: /core|abdom|muscula/,
    crossTraining: /cross ?fit|cross|funcional/, hiit: /hiit|cross ?fit|funcional/, corrida: /corrida|correr|running|run/, caminhada: /caminhada|walk/,
    trilha: /trilha|caminhada/, ciclismo: /ciclismo|bike|pedal|spinning/, natacao: /natacao|swim/, yoga: /yoga|ioga/, pilates: /pilates/,
    remo: /remo|rowing/, eliptico: /eliptico|cardio/, escada: /escada|cardio/, danca: /danca/, alongamento: /alongamento|flexib|mobilidade|yoga/,
    cardioMisto: /cardio/, boxe: /boxe|luta/, lutas: /luta|jiu|judo|karate|muay/, futebol: /futebol/, tenis: /tenis/ };
  const slug = s => norm(s).replace(/%/g, '').replace(/\s+/g, '-').slice(0, 40) || 'outro';
  function tipo(txt) {
    const t = String(txt ?? '').trim(), n = norm(t);
    if (!n) return { id: 'outro', nome: 'Outro', reg: '' };
    const f = TIPOS.find(x => x[2].test(n));
    return f ? { id: f[0], nome: f[1], reg: f[3] } : { id: 'x-' + slug(t), nome: t.slice(0, 40), reg: '' };
  }
  function sugerir(tp, mods) {
    mods = (mods || []).filter(m => m && !m.ex);
    const nm = m => norm(m.nome);
    let m = mods.find(x => nm(x) === norm(tp.nome)); if (m) return m.id;
    const p = PISTA[tp.id]; if (p && (m = mods.find(x => p.test(nm(x))))) return m.id;
    if (tp.reg && (m = mods.find(x => x.reg === tp.reg))) return m.id;
    return null;
  }

  /* ---------- leitura do texto do Atalhos ---------- */
  const CHAVES = [
    ['peso', /^(peso|weight|body ?mass|massa corporal)$/],
    ['gordura', /^(gordura|% ?gordura|gordura corporal|percentual de gordura|body ?fat|body fat percentage|body fat %)$/],
    ['mov', /^(ativas|kcal ativas|calorias ativas|energia ativa|active|active energy|active calories|movimento|move)$/],
    ['kcalRep', /^(repouso|kcal repouso|kcal em repouso|calorias em repouso|energia em repouso|resting energy|resting calories|basal)$/],
    ['passos', /^(passos|steps|step count|contagem de passos)$/],
    ['fcr', /^(fcr|fc repouso|fc em repouso|frequencia cardiaca em repouso|resting heart rate|resting hr|rhr)$/],
    ['treino', /^(treino|treinos|workout|workouts)$/],
  ];
  const SOMA_DIA = ['mov', 'kcalRep', 'passos'];
  const vazio = () => ({ fonte: '', dias: {}, pesos: {}, treinos: [], ignoradas: [], somadas: {}, repetidas: 0, linhas: 0, erro: '' });

  /* Watch só nos treinos (opc.soTreinos): as linhas "ativas" (por hora) são kcal de treino. Horas seguidas formam uma
   * sessão; um intervalo de 2 horas ou mais sem dados (do fim de uma hora ao início da próxima) separa duas sessões.
   * Sessões com menos de 30 kcal são ignoradas, com aviso. Linha de "ativas" sem hora vira a sessão do dia inteiro. */
  const SESS_MIN = 30, SESS_GAP = 120;
  const hm = m => `${pad(Math.floor(((m % 1440) + 1440) % 1440 / 60))}:${pad(((m % 60) + 60) % 60)}`;
  const minDe = (data, hora) => { const [y, mo, d] = data.split('-').map(Number), [h, mi] = hora.split(':').map(Number); return Date.UTC(y, mo - 1, d, h, mi) / 60000; };
  const wsId = (data, ini) => 'ws-' + data.replace(/-/g, '') + (ini ? '-' + ini.replace(':', '') : '');
  function montarSessoes(am) {
    const out = [], diaInt = {}; let cur = null;
    const com = am.filter(a => a.hora).map(a => ({ ...a, t: minDe(a.data, a.hora) })).sort((a, b) => a.t - b.t);
    for (const a of com) {
      if (cur && a.t - (cur.ult + 60) < SESS_GAP) { cur.kcal += a.kcal; cur.ult = a.t; cur.horas++; }
      else { cur = { data: a.data, ini: a.hora, t0: a.t, ult: a.t, kcal: a.kcal, horas: 1 }; out.push(cur); }
    }
    for (const a of am.filter(a => !a.hora)) diaInt[a.data] = (diaInt[a.data] || 0) + a.kcal;
    const lista = out.map(x => ({ id: wsId(x.data, x.ini), data: x.data, ini: x.ini, fim: hm(x.ult + 60), horas: x.horas, kcal: Math.round(x.kcal) }))
      .concat(Object.keys(diaInt).sort().map(d => ({ id: wsId(d), data: d, ini: null, fim: null, dia: true, kcal: Math.round(diaInt[d]) })));
    return { sessoes: lista.filter(x => x.kcal >= SESS_MIN), pequenas: lista.filter(x => x.kcal < SESS_MIN) };
  }

  function lerLinhas(txt, opc) {
    opc = opc || {};
    const R = vazio(); R.fonte = 'atalho'; const amostras = [];
    const vistos = new Set(), horaPeso = {};
    const linhas = String(txt || '').replace(/^\uFEFF/, '').replace(/\r/g, '').split('\n').map(raw => {
      const l = raw.trim(); if (!l || /^(#|\/\/)/.test(l)) return null;
      const sep = l.includes('\t') ? '\t' : l.includes(';') ? ';' : l.includes('|') ? '|' : null;
      const f = sep ? l.split(sep).map(x => x.trim()) : [l];
      return { l, f, k: (CHAVES.find(c => c[1].test(norm(f[0]))) || [])[0] };
    });
    // pista de decimais tirada de todas as linhas reconhecidas (menos passos)
    const ingles = linhas.some(x => x && x.k && dataIngles(x.f[1]));
    const pista = ingles ? { ponto: 'en', motivo: 'ingles', ex: null } : pistaPonto(linhas.flatMap(x => !x || !x.k || x.k === 'passos' ? [] : x.k === 'treino' ? x.f.slice(3, 8) : [x.f[2]]));
    if (ingles) R.ingles = true;
    const lerKcal = (raw, campo) => {
      const r = kcalNum(raw, pista.ponto); if (!r) return null;
      let v = r.v; if (r.amb && !ok(campo, v) && r.alt != null && ok(campo, r.alt)) v = r.alt;   // a outra leitura é a única plausível
      if (r.amb && ok(campo, v)) anotaAmb(R, pista, raw, v); return v;
    };
    linhas.forEach((x, i) => {
      if (!x) return;
      const { l, f, k } = x;
      const ign = motivo => R.ignoradas.push({ n: i + 1, texto: l.slice(0, 80), motivo });
      if (!k) return ign('não reconhecida');
      if (vistos.has(l)) { R.repetidas++; return; }
      vistos.add(l);
      const dh = dataHora(f[1]);
      if (!dh) return ign('data não reconhecida');
      if (k === 'treino') {
        const tp = tipo(f[2]), dur = minutos(f[3], 'min');
        if (!ok('dur', dur)) return ign(blank(f[3]) ? 'treino sem duração' : 'duração fora do normal');
        const t = { data: dh.data, hora: dh.hora, tipo: tp, texto: String(f[2] || '').trim() || tp.nome, dur: Math.round(dur) };
        [['kcal', 4], ['dist', 5], ['fc', 6], ['fcMax', 7]].forEach(([c, j]) => {
          let v = c === 'kcal' ? lerKcal(f[j], c) : num(f[j], LIM[c][1]);
          if (c === 'dist' && v != null) { const s = sem(f[j]); if (/\d\s*mi\b|milhas?|miles?/.test(s)) v *= 1.609344; else if (/\d\s*m$/.test(s)) v /= 1000; }
          if (ok(c, v)) t[c] = arred(c, v);
        });
        R.treinos.push(t); R.linhas++; return;
      }
      let v = KCAL.includes(k) ? lerKcal(f[2], k) : num(f[2], LIM[k][1]);
      if (v == null) return ign('sem valor');
      if (k === 'gordura' && v > 0 && v <= 1) v *= 100;      // o Saúde às vezes dá 0,221
      if (!ok(k, v)) return ign('valor fora do normal');
      R.linhas++;
      if (k === 'mov' && opc.soTreinos) { amostras.push({ data: dh.data, hora: dh.hora, kcal: v }); return; }
      if (k === 'peso' || k === 'gordura') {
        v = arred(k, v);
        const P = R.pesos[dh.data] = R.pesos[dh.data] || {}, hk = dh.data + k, hv = dh.hora || '';
        if (horaPeso[hk] == null || hv >= horaPeso[hk]) { P[k] = v; horaPeso[hk] = hv; } // fica a última pesagem do dia
        return;
      }
      const D = R.dias[dh.data] = R.dias[dh.data] || {};
      if (SOMA_DIA.includes(k) && D[k] != null) { D[k] += v; R.somadas[k] = (R.somadas[k] || 0) + 1; }  // soma com as casas decimais
      else D[k] = v;
    });
    for (const D of Object.values(R.dias)) for (const k of Object.keys(D)) D[k] = arred(k, D[k]);       // arredonda só no fim
    if (opc.soTreinos) { const M = montarSessoes(amostras); R.sessoes = M.sessoes; R.pequenas = M.pequenas; R.soTreinos = true; }
    return R;
  }

  /* ---------- leitura de CSV (uma linha por dia, ou treinos do Health Auto Export) ---------- */
  const SONO = ['sono', 'sonoMeta', 'profundo', 'essencial', 'rem', 'acordado'];
  const MAP = [['data', /^(data|date|dia|day)/], ['skip', /(in bed|na cama|em cama|inbed|lean|magra|indice|index|imc|bmi)/],
    ['gordura', /(gordura|body fat)/], ['peso', /^(peso|weight|body mass|massa corporal)/],
    ['deitar', /(deitar|bedtime|hora de dormir|sleep start|inicio do sono)/], ['acordar', /(hora de acordar|wake time|wake up|sleep end|fim do sono)/],
    ['rem', /\brem\b/], ['profundo', /(deep|profundo)/], ['essencial', /(core|essencial)/], ['acordado', /(awake|acordado)/],
    ['sonoMeta', /((sono|sleep).*(meta|goal)|(meta|goal).*(sono|sleep))/], ['sono', /(sono|sleep|asleep|dormi)/],
    ['vfc', /(variabilidade|variability|hrv)/], ['fcCam', /(caminhando|walking heart|walking hr|walking average)/], ['recup', /(recuperacao|recovery)/],
    ['kcalRep', /(energia em repouso|resting energy|basal|calorias em repouso)/], ['kcalTot', /(total energy|energia total|calorias totais|total calories)/],
    ['fcr', /((fc|frequencia cardiaca|heart rate|\bhr\b).*(repouso|resting)|(repouso|resting) (heart|hr|fc)|^(repouso|resting)$)/],
    ['fcMin', /(heart rate|frequencia cardiaca|\bfc\b|\bhr\b).*\b(min|minima|minimo)\b/], ['fcMax', /(heart rate|frequencia cardiaca|\bfc\b|\bhr\b).*\b(max|maxima|maximo)\b/],
    ['fcMed', /(heart rate|frequencia cardiaca|\bfc\b)/], ['vo2', /vo2/], ['mov', /(movimento|move|active energy|energia ativa|calorias ativas|active calories)/],
    ['exe', /(exercicio|exercise)/], ['pe', /(em pe|stand)/], ['passos', /(passos|steps|step count)/], ['dist', /(distancia|distance)/]];
  const MAPW = [['tipo', /^(workout type|workout|tipo|type|tipo de treino|atividade|activity|activity type)$/], ['ini', /^(start|inicio|start date|start time|data de inicio|hora de inicio)/],
    ['fim', /^(end|fim|end date|end time|data de fim|termino)/], ['dur', /^(duration|duracao)/],
    ['kcal', /(active energy|energia ativa|calorias ativas|active calories|active kcal)/], ['kcalTot', /(total energy|energia total|calorias totais|total calories)/],
    ['dist', /^(distance|distancia)/], ['fcMax', /(max heart rate|heart rate max|maximum heart rate|fc maxima|fc max|max hr|frequencia cardiaca maxima)/],
    ['fc', /(avg heart rate|average heart rate|heart rate avg|heart rate average|fc media|frequencia cardiaca media|avg hr)/]];
  const SOMA = ['kcalRep', 'kcalTot', 'mov', 'exe', 'pe', 'passos', 'dist', 'sono', 'profundo', 'essencial', 'rem', 'acordado'];

  function lerCSV(txt) {
    const R = vazio(); R.fonte = 'csv';
    const lines = String(txt || '').replace(/^\uFEFF/, '').replace(/\r/g, '').split('\n').filter(l => l.trim());
    if (lines.length < 2) { R.erro = 'O CSV precisa da linha de cabeçalho e de pelo menos uma linha de dados.'; return R; }
    const dl = lines[0].includes('\t') ? '\t' : lines[0].includes(';') ? ';' : ',';
    const split = l => { const o = []; let c = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === dl && !q) { o.push(c); c = ''; } else c += ch; } o.push(c); return o.map(x => x.trim()); };
    const nh = x => norm(String(x).replace(/\(.*?\)|\[.*?\]/g, ''));
    const hdr = split(lines[0]);
    const unit = h => /\(\s*(s|sec|seconds|segundos)\s*\)/i.test(h) ? 's' : /\bmin/i.test(h) ? 'min' : /(\(|\b)(h|hr|hrs|hours|horas)(\)|\b)/i.test(h) ? 'h' : '';
    const units = hdr.map(unit);
    const colsW = hdr.map(h => (MAPW.find(([, re]) => re.test(nh(h))) || [])[0] || null);
    const dados = lines.slice(1).map(split);
    const pistaDe = (cols, fora) => pistaPonto(dados.flatMap(v => v.filter((_, j) => cols[j] && !fora.includes(cols[j]))));
    if (colsW.includes('tipo') && colsW.includes('ini')) {   // CSV de treinos (Health Auto Export e parecidos)
      R.cab = true;
      const pista = pistaDe(colsW, ['tipo', 'ini', 'fim', 'dur']);
      lines.slice(1).forEach((l, i) => {
        const v = split(l), get = c => { const j = colsW.indexOf(c); return j < 0 ? '' : v[j] ?? ''; };
        const ign = motivo => R.ignoradas.push({ n: i + 2, texto: l.slice(0, 80), motivo });
        const ini = dataHora(get('ini')); if (!ini) return ign('início não reconhecido');
        let dur = colsW.includes('dur') && !blank(get('dur')) ? minutos(get('dur'), units[colsW.indexOf('dur')] || undefined) : null;
        if (dur == null) { const fim = dataHora(get('fim')); if (fim && fim.hora && ini.hora) { const a = new Date(`${ini.data}T${ini.hora}`), b = new Date(`${fim.data}T${fim.hora}`); dur = (b - a) / 60000; } }
        if (!ok('dur', dur)) return ign('treino sem duração');
        const tp = tipo(get('tipo')), t = { data: ini.data, hora: ini.hora, tipo: tp, texto: String(get('tipo')).trim() || tp.nome, dur: Math.round(dur) };
        const kr = kcalNum(get('kcal'), pista.ponto), kc = kr && kr.v; // energia total não é a ativa: sem a ativa, fica vazia
        if (ok('kcal', kc)) { t.kcal = Math.round(kc); if (kr.amb) anotaAmb(R, pista, get('kcal'), kc); }
        const dh = hdr[colsW.indexOf('dist')] || ''; let ds = num(get('dist'), LIM.dist[1]);
        if (ds != null) { if (/\bmi\b|mile/i.test(dh)) ds *= 1.609344; else if (/\(\s*m\s*\)/i.test(dh)) ds /= 1000; if (ok('dist', ds)) t.dist = arred('dist', ds); }
        for (const c of ['fc', 'fcMax']) { const n = num(get(c), LIM[c][1]); if (ok(c, n)) t[c] = Math.round(n); }
        R.treinos.push(t); R.linhas++;
      });
      return R;
    }
    const cols = hdr.map(hd => { const h = nh(hd), m = MAP.find(([, re]) => re.test(h)); if (!m || m[0] === 'skip') return null; return m[0] !== 'data' && /(meta|goal)/.test(h) && ['mov', 'exe', 'pe'].includes(m[0]) ? m[0] + 'Meta' : m[0]; });
    if (!cols.includes('data')) { R.erro = 'Não encontrei a coluna de data na primeira linha do CSV.'; return R; }
    R.cab = true;
    if (!cols.some(c => c && c !== 'data')) { R.erro = 'Não reconheci nenhuma coluna de dados no CSV (Movimento, Passos, Peso…).'; return R; }
    const acc = {}, n = {}, pista = pistaDe(cols, ['data', 'passos', 'deitar', 'acordar']);
    lines.slice(1).forEach((l, i) => {
      const v = split(l), dh = dataHora(v[cols.indexOf('data')] || '');
      if (!dh) { R.ignoradas.push({ n: i + 2, texto: l.slice(0, 80), motivo: 'data não reconhecida' }); return; }
      const d = dh.data, o = acc[d] = acc[d] || {}, P = R.pesos;
      cols.forEach((c, j) => {
        if (!c || c === 'data') return;
        if (c === 'deitar' || c === 'acordar') { const tm = hhmm(v[j]); if (tm) o[c] = tm; return; }
        if (c === 'peso' || c === 'gordura') { let x = num(v[j], LIM[c][1]); if (c === 'gordura' && x > 0 && x <= 1) x *= 100; if (ok(c, x)) (P[d] = P[d] || {})[c] = arred(c, x); return; }
        let x;
        if (KCAL.includes(c)) { const r = kcalNum(v[j], pista.ponto); x = r && r.v; if (r && r.amb) anotaAmb(R, pista, v[j], r.v); }
        else x = SONO.includes(c) ? durSono(v[j], units[j] || (String(v[j]).includes(':') ? '' : 'h')) : num(v[j] ?? '', LIM[c] ? LIM[c][1] : null);
        if (x == null) return;
        if (o[c] != null && c === 'fcMin') o[c] = Math.min(o[c], x);
        else if (o[c] != null && c === 'fcMax') o[c] = Math.max(o[c], x);
        else if (['fcMed', 'fcCam', 'vfc', 'fcr'].includes(c)) { const key = d + c, k = n[key] = (n[key] || 0) + 1; o[c] = o[c] == null ? x : o[c] + (x - o[c]) / k; }
        else o[c] = SOMA.includes(c) && o[c] != null ? o[c] + x : x;
      });
      R.linhas++;
    });
    for (const d of Object.keys(acc)) {
      const o = acc[d];
      if (o.kcalTot != null) { if (o.kcalRep == null && o.mov != null) o.kcalRep = Math.round(o.kcalTot - o.mov); delete o.kcalTot; }
      if (o.dist != null) o.dist = +o.dist.toFixed(2);
      for (const k of ['fcMed', 'fcCam', 'vfc', 'fcr', 'mov', 'kcalRep', 'passos']) if (o[k] != null) o[k] = Math.round(o[k]);
      if (Object.keys(o).length) R.dias[d] = o;
    }
    if (!Object.keys(R.dias).length && !Object.keys(R.pesos).length) R.erro = 'Não encontrei datas válidas no CSV (use AAAA-MM-DD ou DD/MM/AAAA).';
    return R;
  }

  // Lê o texto colado ou o arquivo: formato do Atalhos ou CSV.
  function ler(txt, hoje, opc) {
    let R = lerLinhas(txt, opc);
    if (!R.linhas && !R.ignoradas.some(x => x.motivo !== 'não reconhecida')) {
      const C = lerCSV(txt);
      if (C.linhas || C.cab) R = C;   // cabeçalho de CSV reconhecido: vale o CSV (e a mensagem dele)
    }
    if (hoje) {   // nada no futuro (relógio errado, data trocada)
      const fut = d => d > hoje;
      for (const d of Object.keys(R.dias)) if (fut(d)) { delete R.dias[d]; R.ignoradas.push({ n: 0, texto: d, motivo: 'data no futuro' }); }
      for (const d of Object.keys(R.pesos)) if (fut(d)) { delete R.pesos[d]; R.ignoradas.push({ n: 0, texto: d, motivo: 'data no futuro' }); }
      R.treinos = R.treinos.filter(t => fut(t.data) ? (R.ignoradas.push({ n: 0, texto: t.data, motivo: 'data no futuro' }), false) : true);
      if (R.sessoes) R.sessoes = R.sessoes.filter(t => fut(t.data) ? (R.ignoradas.push({ n: 0, texto: t.data, motivo: 'data no futuro' }), false) : true);
    }
    const total = Object.keys(R.dias).length + Object.keys(R.pesos).length + R.treinos.length + (R.sessoes || []).length;
    if (!total && !R.erro && !(R.pequenas || []).length) R.erro = 'Não reconheci nenhum registro. Cada linha deve ser como “passos;2026-12-18;9120” ou “peso;18/12/2026;82,4”.';
    R.total = total;
    return R;
  }

  /* ---------- gravação ---------- */
  // Põe os valores importados em it sem tocar no que a pessoa digitou.
  function porImportado(it, vals, campos, agora, forcar) {
    const imp = isObj(it.imp) ? { ...it.imp } : {}; let mudou = false; const mant = [];
    for (const f of campos) {
      const v = vals[f]; if (blank(v)) continue;
      const cur = it[f], doImport = f in imp && same(imp[f], cur);
      if (blank(cur) || doImport || forcar) {
        if (!same(cur, v)) { it[f] = v; mudou = true; }
        if (!same(imp[f], v)) { imp[f] = v; mudou = true; }
      } else if (!same(cur, v)) mant.push({ campo: f, seu: cur, novo: v });
    }
    if (mudou) { imp.em = agora; it.imp = imp; }
    return { mudou, mant };
  }
  const CORES = ['#2347d8', '#e8892a', '#2a9d8f', '#c2185b', '#4fb3e8', '#7b4bd1', '#8a6d3b', '#d4a017', '#5a5a5a', '#e0442c'];
  const awId = t => 'aw-' + t.data.replace(/-/g, '') + (t.hora ? t.hora.replace(':', '') : '') + '-' + t.tipo.id;

  /* Grava os dados lidos em S (muda S) e devolve o relatório para a prévia.
   * esc: { mapa: { tipoId: modId | 'novo' | '' }, juntar: { awId: false }, substituir: bool }
   * ctx: { hoje, agora, uid, cores } */
  function aplicar(S, R, esc, ctx) {
    esc = esc || {}; ctx = ctx || {};
    const agora = ctx.agora || new Date().toISOString(), hoje = ctx.hoje || agora.slice(0, 10);
    const uid = ctx.uid || (() => Date.now().toString(36) + Math.random().toString(36).slice(2, 6));
    for (const k of ['mods', 'sess', 'med', 'watch']) if (!Array.isArray(S[k])) S[k] = [];
    if (!Array.isArray(S.mapaWatch)) S.mapaWatch = [];
    const rel = { dias: [], pesos: [], treinos: [], tipos: [], avisos: [], n: { dias: 0, pesos: 0, treinos: 0, novos: 0, atualizados: 0, iguais: 0, mantidos: 0, juntados: 0 } };
    const conta = st => { rel.n[st === 'novo' || st === 'juntado' ? 'novos' : st === 'atualizado' ? 'atualizados' : 'iguais']++; };

    // dias do Apple Watch
    const own = S.watch.filter(x => !x.ex).sort((a, b) => String(b.data).localeCompare(String(a.data)));
    const lm = own[0] || { movMeta: 500, exeMeta: 30, peMeta: 12, sonoMeta: 450 };
    for (const d of Object.keys(R.dias).sort()) {
      const vals = R.dias[d];
      let w = S.watch.find(x => !x.ex && x.data === d), st;
      if (!w) {
        S.watch = S.watch.filter(x => x.data !== d);   // dia de exemplo sai
        w = { id: 'w-' + d, data: d, movMeta: lm.movMeta ?? 500, exeMeta: lm.exeMeta ?? 30, peMeta: lm.peMeta ?? 12, sonoMeta: lm.sonoMeta ?? 450 };
        S.watch.push(w); st = 'novo';
      }
      const r = porImportado(w, vals, Object.keys(vals), agora, !!esc.substituir);
      st = st || (r.mudou ? 'atualizado' : 'igual'); conta(st); rel.n.dias++; rel.n.mantidos += r.mant.length;
      rel.dias.push({ data: d, vals, status: st, parcial: d === hoje, mant: r.mant });
      if ((vals.passos || 0) > 40000 || (vals.mov || 0) > 3000) rel.avisos.push({ tipo: 'dobro', data: d, vals });
    }

    // peso e gordura: o que a pessoa anotou no dia nunca é trocado
    for (const d of Object.keys(R.pesos).sort()) {
      const vals = R.pesos[d];
      let m = S.med.find(x => !x.ex && x.data === d && x.id === 'm-' + d) || S.med.find(x => !x.ex && x.data === d), st;
      if (!m) { m = { id: 'm-' + d, data: d }; S.med.push(m); st = 'novo'; }
      const r = porImportado(m, vals, ['peso', 'gordura'], agora, false);
      st = st || (r.mudou ? 'atualizado' : 'igual'); conta(st); rel.n.pesos++; rel.n.mantidos += r.mant.length;
      rel.pesos.push({ data: d, vals, status: st, mant: r.mant });
      for (const x of r.mant) rel.avisos.push({ tipo: 'medida', data: d, campo: x.campo, seu: x.seu, novo: x.novo });
    }

    // tipos de treino → modalidades (pergunta só na primeira vez; a escolha fica em mapaWatch)
    const modOk = id => id === '' || S.mods.some(m => m.id === id);
    const tipos = new Map();
    for (const t of R.treinos) { const x = tipos.get(t.tipo.id) || { ...t.tipo, texto: t.texto, n: 0 }; x.n++; tipos.set(t.tipo.id, x); }
    const modDe = {};
    for (const tp of tipos.values()) {
      const salvo = S.mapaWatch.find(x => x.id === tp.id), conhecido = !!(salvo && typeof salvo.mod === 'string' && modOk(salvo.mod));
      const sug = sugerir(tp, S.mods);
      let e = esc.mapa && esc.mapa[tp.id] !== undefined ? esc.mapa[tp.id] : conhecido ? salvo.mod : (sug || 'novo');
      if (e !== 'novo' && !modOk(e)) e = sug || 'novo';
      let criada = null;
      if (e === 'novo') {
        const igual = S.mods.find(m => !m.ex && norm(m.nome) === norm(tp.nome));
        if (igual) e = igual.id;
        else { criada = { id: uid(), nome: tp.nome, cor: (ctx.cores || CORES)[S.mods.length % (ctx.cores || CORES).length] }; if (tp.reg) criada.reg = tp.reg; S.mods.push(criada); e = criada.id; }
      }
      if (!conhecido || salvo.mod !== e) {
        const o = { ...(salvo || {}), id: tp.id, nome: tp.nome, mod: e };
        if (salvo) S.mapaWatch[S.mapaWatch.indexOf(salvo)] = o; else S.mapaWatch.push(o);
      }
      modDe[tp.id] = e;
      rel.tipos.push({ id: tp.id, nome: tp.nome, texto: tp.texto, n: tp.n, conhecido, escolha: criada ? 'novo' : e, sugestao: sug, criada: criada && criada.nome });
    }

    // treinos
    const usados = new Set(), ordem = {};
    for (const t of [...R.treinos].sort((a, b) => (a.data + (a.hora || '')).localeCompare(b.data + (b.hora || '')))) {
      let id = awId(t);
      if (!t.hora) { ordem[id] = (ordem[id] || 0) + 1; if (ordem[id] > 1) id += '-' + ordem[id]; }
      const mod = modDe[t.tipo.id], base = { id, data: t.data, hora: t.hora, tipo: t.tipo.nome, texto: t.texto, mod, dur: t.dur, kcal: t.kcal, dist: t.dist, fc: t.fc, fcMax: t.fcMax };
      if (mod === '') { rel.treinos.push({ ...base, status: 'ignorado' }); continue; }
      const vals = { mod, ini: t.hora || undefined, apple: t.texto, dur: t.dur, kcal: t.kcal, dist: t.dist, fc: t.fc, fcMax: t.fcMax };
      const COMPLETA = ['dur', 'kcal', 'fc', 'fcMax', 'apple'], TODOS = ['mod', 'ini', ...COMPLETA, 'dist'];
      const junto = S.sess.find(s => s.aw === id), existe = S.sess.find(s => s.id === id);
      let r, st, cand = null;
      if (junto) { r = porImportado(junto, vals, COMPLETA, agora); st = r.mudou ? 'atualizado' : 'igual'; usados.add(junto.id); base.juntado = junto.id; }
      else if (existe) { r = porImportado(existe, vals, TODOS, agora); st = r.mudou ? 'atualizado' : 'igual'; }
      else {
        const cs = S.sess.filter(s => !s.ex && s.data === t.data && s.mod === mod && !s.aw && !String(s.id).startsWith('aw-') && !usados.has(s.id));
        cand = cs.sort((a, b) => Math.abs((a.dur || 0) - t.dur) - Math.abs((b.dur || 0) - t.dur))[0] || null;
        if (cand && !(esc.juntar && esc.juntar[id] === false)) {
          usados.add(cand.id); cand.aw = id;
          r = porImportado(cand, vals, COMPLETA, agora); st = 'juntado'; base.juntado = cand.id; rel.n.juntados++;
        } else {
          const s = { id, data: t.data, esf: null, ativ: [], obs: '' };
          r = porImportado(s, vals, TODOS, agora); S.sess.push(s); st = 'novo';
        }
      }
      if (cand) base.podeJuntar = { id: cand.id, dur: cand.dur, juntar: st === 'juntado' };
      conta(st); rel.n.treinos++; rel.n.mantidos += r.mant.length;
      rel.treinos.push({ ...base, status: st, mant: r.mant });
    }
    if (R.somadas && Object.keys(R.somadas).length) rel.avisos.push({ tipo: 'somadas', campos: Object.keys(R.somadas) });
    if (R.sessoes && R.sessoes.length) aplicarSessoes(S, R.sessoes, esc.sessoes, { ...ctx, agora, uid }, rel);
    if (R.pequenas && R.pequenas.length) rel.avisos.push({ tipo: 'pequenas', lista: R.pequenas });
    if (R.conv) converterDias(S, R.sessoes || [], rel);
    return rel;
  }

  /* ---------- sessões de treino do Watch (opção "Uso o Watch só nos treinos") ----------
   * Cada sessão fica em S.sessoesWatch com id fixo pelo início ("ws-AAAAMMDD-HHMM"; do dia inteiro: "ws-AAAAMMDD"),
   * e o treino ligado guarda ws = id da sessão. As kcal só entram no treino se estiverem vazias ou se vieram desta
   * mesma sessão (imp.kcalWs): reimportar atualiza sem somar, e o que a pessoa digitou nunca é trocado.
   * esc: { [idSessão]: { tipo: 'treino', id } | { tipo: 'criar', mod } | { tipo: 'guardar' } } */
  const kcalDaSessao = (t, sid) => isObj(t.imp) && t.imp.kcalWs === sid && same(t.imp.kcal, t.kcal);
  function soltar(t, sid) {    // desliga o treino da sessão; as kcal saem só se ainda forem as dessa sessão
    if (kcalDaSessao(t, sid)) { delete t.kcal; const i = { ...t.imp }; delete i.kcal; delete i.kcalWs; t.imp = i; }
    delete t.ws;
  }
  // Treinos do dia na ordem: pela hora de início quando todos têm; senão, na ordem em que foram registrados.
  function treinosDoDia(S, d) {
    const l = S.sess.filter(s => isObj(s) && !s.ex && s.data === d);
    return l.every(s => s.ini) ? [...l].sort((a, b) => String(a.ini).localeCompare(String(b.ini))) : l;
  }
  function planejarSessoes(S, novas, esc) {
    esc = esc || {};
    const plano = {}, usados = new Set(), SW = S.sessoesWatch || [];
    const porData = {}; for (const n of novas) (porData[n.data] = porData[n.data] || []).push(n);
    for (const d of Object.keys(porData)) {
      const lista = porData[d].sort((a, b) => String(a.ini || '').localeCompare(String(b.ini || ''))), tr = treinosDoDia(S, d);
      for (const n of lista) {      // 1. o que a pessoa escolheu na prévia
        const e = esc[n.id]; if (!isObj(e)) continue;
        if (e.tipo === 'treino' && tr.some(t => t.id === e.id)) {
          const outra = lista.find(o => plano[o.id] && plano[o.id].tipo === 'treino' && plano[o.id].id === e.id);
          if (outra) plano[outra.id] = { tipo: 'guardar' };       // um treino recebe uma sessão só
          plano[n.id] = { tipo: 'treino', id: e.id }; usados.add(e.id);
        } else if (e.tipo === 'criar' && S.mods.some(m => m.id === e.mod)) plano[n.id] = { tipo: 'criar', mod: e.mod };
        else if (e.tipo === 'guardar') plano[n.id] = { tipo: 'guardar' };
      }
      for (const n of lista) {      // 2. ligação que já existia (reimportação, outro aparelho)
        if (plano[n.id]) continue;
        const t = tr.find(x => x.ws === n.id);
        if (t && !usados.has(t.id)) { plano[n.id] = { tipo: 'treino', id: t.id, sug: 'antes' }; usados.add(t.id); }
      }
      // 3. sugestão pela ordem: sessão k → k-ésimo treino livre do dia
      const ocupado = t => usados.has(t.id) || (t.ws && !lista.some(n => n.id === t.ws) && SW.some(x => x.id === t.ws));
      for (const n of lista) {
        if (plano[n.id]) continue;
        const t = tr.find(x => !ocupado(x));
        if (t) { plano[n.id] = { tipo: 'treino', id: t.id, sug: 'ordem' }; usados.add(t.id); }
        else plano[n.id] = { tipo: 'guardar', sug: 'semTreino' };
      }
    }
    return plano;
  }
  function aplicarSessoes(S, lista, esc, ctx, rel) {
    const agora = ctx.agora || new Date().toISOString(), uid = ctx.uid;
    if (!Array.isArray(S.sessoesWatch)) S.sessoesWatch = [];
    if (!Array.isArray(S.sess)) S.sess = [];
    rel = rel || { avisos: [], n: {} };
    rel.sessoes = rel.sessoes || []; rel.n.sessoes = rel.n.sessoes || 0;
    const conta = st => { const k = st === 'novo' ? 'novos' : st === 'atualizado' ? 'atualizados' : 'iguais'; rel.n[k] = (rel.n[k] || 0) + 1; };
    const ligados = sid => S.sess.filter(s => isObj(s) && s.ws === sid);
    const novas = [];
    for (const d of [...new Set(lista.map(x => x.data))].sort()) {
      const doDia = lista.filter(x => x.data === d), porHora = doDia.some(x => !x.dia);
      if (porHora) for (const v of S.sessoesWatch.filter(x => x.data === d && x.dia && !x.ex && !doDia.some(n => n.id === x.id))) {
        ligados(v.id).forEach(t => soltar(t, v.id));                 // o total do dia é trocado pelas sessões por hora
        S.sessoesWatch = S.sessoesWatch.filter(x => x !== v);
        rel.avisos.push({ tipo: 'diaTrocado', data: d, kcal: v.kcal });
      }
      for (const n of doDia) {
        if (n.dia && S.sessoesWatch.some(x => x.data === d && !x.dia && !x.ex)) { rel.avisos.push({ tipo: 'diaIgnorado', data: d, kcal: n.kcal }); continue; }
        novas.push(n);
      }
    }
    const plano = planejarSessoes(S, novas, esc);
    for (const n of novas) {
      const p = plano[n.id], vals = { data: n.data, ini: n.ini || undefined, fim: n.fim || undefined, horas: n.horas, kcal: n.kcal, dia: n.dia || undefined };
      let it = S.sessoesWatch.find(x => x.id === n.id), st, mudou = false;
      if (!it) { it = { id: n.id }; S.sessoesWatch.push(it); st = 'novo'; }
      if (porImportado(it, vals, Object.keys(vals), agora, true).mudou) mudou = true;
      for (const t of ligados(n.id)) if (!(p.tipo === 'treino' && t.id === p.id)) { soltar(t, n.id); mudou = true; }
      let alvo = null, mant = [], criado = null;
      if (p.tipo === 'criar') {
        const tid = 'tw' + n.id.slice(2);
        alvo = S.sess.find(s => s.id === tid);
        if (!alvo) { alvo = { id: tid, data: n.data, esf: null, ativ: [], obs: '' }; S.sess.push(alvo); criado = tid; }
        porImportado(alvo, { mod: p.mod, ini: n.ini || undefined }, ['mod', 'ini'], agora, false);
      } else if (p.tipo === 'treino') alvo = S.sess.find(s => s.id === p.id);
      if (alvo) {
        if (alvo.ws !== n.id) { alvo.ws = n.id; mudou = true; }
        if (blank(alvo.kcal) || kcalDaSessao(alvo, n.id)) {
          if (porImportado(alvo, { kcal: n.kcal }, ['kcal'], agora, true).mudou) mudou = true;
          if (alvo.imp.kcalWs !== n.id) { alvo.imp = { ...alvo.imp, kcalWs: n.id }; mudou = true; }
        } else if (!same(alvo.kcal, n.kcal)) mant.push({ campo: 'kcal', seu: alvo.kcal, novo: n.kcal });
      }
      st = st || (mudou ? 'atualizado' : 'igual'); conta(st); rel.n.sessoes++; rel.n.mantidos = (rel.n.mantidos || 0) + mant.length;
      rel.sessoes.push({ id: n.id, data: n.data, ini: n.ini, fim: n.fim, horas: n.horas, kcal: n.kcal, dia: !!n.dia, status: st, acao: p, alvo: alvo && alvo.id, criado, mant,
        opcoes: treinosDoDia(S, n.data).filter(t => t.id !== criado).map(t => ({ id: t.id, mod: t.mod, ini: t.ini || null, dur: t.dur, kcal: t.kcal, ws: t.ws || null })) });
    }
    return rel;
  }
  // Dias com "ativas" importadas como movimento do dia, que podem virar kcal de treino (só com confirmação).
  function diasParaConverter(S) {
    return (S.watch || []).filter(w => isObj(w) && !w.ex && !blank(w.mov) && isObj(w.imp) && same(w.imp.mov, w.mov) && +w.mov >= SESS_MIN)
      .sort((a, b) => String(a.data).localeCompare(String(b.data)))
      .map(w => ({ id: wsId(w.data), data: w.data, ini: null, fim: null, dia: true, kcal: Math.round(+w.mov) }));
  }
  function converterDias(S, lista, rel) {   // tira do dia as kcal que viraram sessão
    for (const n of lista) {
      if (!S.sessoesWatch.some(x => x.id === n.id) && !(rel.avisos || []).some(a => a.tipo === 'diaIgnorado' && a.data === n.data)) continue;
      const w = S.watch.find(x => !x.ex && x.data === n.data && isObj(x.imp) && same(x.imp.mov, x.mov));
      if (!w) continue;
      delete w.mov; const i = { ...w.imp }; delete i.mov; w.imp = i;
    }
  }

  return { ler, lerLinhas, lerCSV, aplicar, num, kcalNum, pistaPonto, dataHora, minutos, tipo, sugerir, TIPOS, awId,
    montarSessoes, aplicarSessoes, planejarSessoes, treinosDoDia, diasParaConverter, wsId, SESS_MIN, SESS_GAP };
});
