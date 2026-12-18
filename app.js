/* Diário de treinos: app (telas, dados locais, backup) e interface da sincronização.
   Lógica de dados em dados.js; sincronização e criptografia em sync.js. */
{
const K='diario-treinos.v1';
const $=id=>document.getElementById(id);
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const pd=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const today=()=>ymd(new Date());
const addD=(s,n)=>{const d=pd(s);d.setDate(d.getDate()+n);return ymd(d)};
const wkStart=s=>{const d=pd(s);d.setDate(d.getDate()-(d.getDay()+6)%7);return ymd(d)};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const DOW=['dom','seg','ter','qua','qui','sex','sáb'],MES=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const fd=s=>{const d=pd(s);return `${d.getDate()} ${MES[d.getMonth()]}`};
const fdw=s=>{const d=pd(s);return `${DOW[d.getDay()]}, ${d.getDate()} ${MES[d.getMonth()]}`};
const fn=(v,dg=1)=>v==null||isNaN(v)?'—':Number(v).toLocaleString('pt-BR',{maximumFractionDigits:dg});
const fdur=m=>!(m>0)?'duração a completar':m<60?`${m} min`:`${Math.floor(m/60)}h${m%60?pad(m%60):''}`;
const hm=m=>`${pad(Math.floor(m/60)%24)}:${pad(Math.round(m)%60)}`;
const fhm=m=>m==null||isNaN(m)?'—':`${Math.floor(Math.round(m)/60)}h${pad(Math.round(m)%60)}`;
const durIn=m=>m==null||m===''?'':`${Math.floor(m/60)}:${pad(Math.round(m)%60)}`;
function parseDur(x,unit){x=String(x??'').trim().toLowerCase();if(!x)return null;
  let m=/^(\d+)\s*(?:h|:)\s*(\d{1,2})?(?::\d{2})?\s*(?:min)?$/.exec(x);if(m)return +m[1]*60+(+m[2]||0);
  m=/^(\d+)\s*min$/.exec(x);if(m)return +m[1];
  const n=parseFloat(x.replace(/[^\d,.]/g,'').replace(',','.'));if(isNaN(n))return null;
  return Math.round(unit==='min'?n:unit==='h'?n*60:n<=16?n*60:n)}
const parseTime=x=>{const m=/(\d{1,2}):(\d{2})/.exec(String(x||''));return m&&+m[1]<24?`${pad(+m[1])}:${m[2]}`:null};
const MEAS=[['peso','Peso','kg'],['gordura','Gordura corporal','%'],['cintura','Cintura','cm'],['peito','Peito','cm'],['quadril','Quadril','cm'],['braco','Braço','cm'],['coxa','Coxa','cm']];
const MSEL=[...MEAS,['gorda','Massa gorda','kg'],['magra','Massa magra','kg']];
const mInfo=k=>MSEL.find(m=>m[0]===k)||MEAS[0];
// Pontos de uma medida (massa gorda/magra só com peso e gordura do mesmo dia).
const medPts=k=>k==='gorda'||k==='magra'?Calc.comp(S.med).map(c=>({d:c.d,v:c[k]})):S.med.filter(m=>m[k]!=null&&m[k]!=='').map(m=>({d:m.data,v:+m[k]})).sort((a,b)=>a.d.localeCompare(b.d));
const COLORS=['#2347d8','#e8892a','#2a9d8f','#c2185b','#4fb3e8','#7b4bd1','#8a6d3b','#d4a017','#5a5a5a','#e0442c'];

function seed(){
  let s=11;const r=()=>(s=(s*16807)%2147483647)/2147483647;
  const mods=[['Musculação','#2347d8'],['Corrida','#e8892a'],['Yoga','#2a9d8f'],['CrossFit','#c2185b']].map(([nome,cor])=>({id:uid()+nome.slice(0,2),nome,cor}));
  const [mu,co,yo,cf]=mods.map(m=>m.id);mods[0].reg='forca';mods[3].reg='wod';
  const mA={id:uid()+'mA',ex:true,nome:'A',mod:mu,exs:[{n:'Supino reto',s:4,r:10,kg:null},{n:'Remada curvada',s:4,r:10,kg:null},{n:'Desenvolvimento',s:3,r:12,kg:null},{n:'Rosca direta',s:3,r:12,kg:12}]};
  const mB={id:uid()+'mB',ex:true,nome:'B',mod:mu,exs:[{n:'Agachamento livre',s:4,r:8,kg:null},{n:'Levantamento terra',s:3,r:6,kg:null},{n:'Afundo',s:3,r:10,kg:null},{n:'Prancha',s:3,r:null,kg:null}]};
  const plan={1:mu,2:co,3:yo,4:mu,5:cf,6:co};
  const sess=[],t=today();
  for(let i=76;i>=0;i--){
    const d=addD(t,-i),w=pd(d).getDay(),m=plan[w];
    if(!m||r()<.22)continue;
    const wk=Math.floor((76-i)/7);let ativ=[],dur=0,esf=6+Math.floor(r()*3);
    let exs=null,wod=null,modelo=null;
    if(m===mu){const l=w===1;dur=55+Math.round(r()*15);modelo=l?mA.id:mB.id;
      exs=l?[{n:'Supino reto',s:4,r:10,kg:40+Math.floor(wk/2)*2},{n:'Remada curvada',s:4,r:10,kg:35+Math.floor(wk/3)*2.5},{n:'Desenvolvimento',s:3,r:12,kg:14+Math.floor(wk/4)*2},{n:'Rosca direta',s:3,r:12,kg:12}]
           :[{n:'Agachamento livre',s:4,r:8,kg:60+Math.floor(wk/2)*2.5},{n:'Levantamento terra',s:3,r:6,kg:80+Math.floor(wk/2)*5},{n:'Afundo',s:3,r:10,kg:null},{n:'Prancha',s:3,r:null,kg:null}];}
    else if(m===co){const km=(5+r()*3+wk*.12).toFixed(1).replace('.',',');const p=5.9-wk*.04;dur=Math.round(parseFloat(km.replace(',','.'))*p);
      ativ=[['Corrida contínua',`${km} km · ${Math.floor(p)}:${pad(Math.round(p%1*60))}/km`]];if(r()<.4)ativ.push(['Educativos de corrida','10 min']);}
    else if(m===yo){dur=50+Math.round(r()*10);esf=4;ativ=[['Vinyasa flow','40 min'],['Respiração e relaxamento','10 min']];}
    else {dur=50;ativ=[['Aquecimento + mobilidade','12 min']];wod={nome:'Fran (21-15-9 thruster e barra)',tipo:'For time',res:`${8+Math.floor(r()*3)}:${pad(Math.floor(r()*60))}`,rx:wk>6?'rx':'scaled'};esf=8+Math.floor(r()*2);}
    const o={id:uid()+i,ex:true,data:d,mod:m,dur,esf,kcal:Math.round(dur*(5.5+esf*.45)),fc:Math.round(112+esf*5+r()*8),...sessHRSample(dur,esf,r()),ativ:ativ.map(([n,d])=>({n,d})),obs:r()<.15?'Dormi pouco, rendimento abaixo.':''};
    if(exs){o.exs=exs;o.modelo=modelo}if(wod)o.wod=wod;
    sess.push(o);
  }
  const med=[];
  // pesagens 4–5 vezes por semana (com a oscilação normal do dia a dia); medidas completas a cada 14 dias
  for(let i=75;i>=0;i--){const d=addD(t,-i),k=(75-i)/14;if(i%14!==5&&r()<.38)continue;
    const o={id:uid()+'p'+i,ex:true,data:d,peso:+(82.4-(75-i)*.045+(r()-.5)*.9).toFixed(1)};
    if(i%14===5)Object.assign(o,{gordura:+(22.3-k*.42).toFixed(1),cintura:+(92-k*.9).toFixed(1),peito:+(101+k*.2).toFixed(1),quadril:+(100-k*.4).toFixed(1),braco:+(34.2+k*.14).toFixed(1),coxa:+(57.5+k*.1).toFixed(1)});
    med.push(o);}
  const metas=[{id:uid()+'a',ex:true,tipo:'sessoes',alvo:4,mod:''},{id:uid()+'b',ex:true,tipo:'minutos',alvo:240,mod:''},{id:uid()+'c',ex:true,tipo:'sessoes',alvo:2,mod:co},{id:uid()+'d',ex:true,tipo:'medida',campo:'peso',alvo:77,ini:82.4,criada:addD(t,-75)}];
  const {refeicoes,dieta}=seedDieta(t);
  return {v:2,mods,sess,med,metas,watch:seedWatch(sess),modelos:[mA,mB],refeicoes,dieta,exemplo:true,ui:{med:'peso',wk:'passos',wr:'90'}};
}
// Exemplos da dieta (marcados com ex): refeições e dias dos últimos 5 semanas, sem hoje; alguns dias ficam sem dados.
function seedDieta(t){
  let s=23;const r=()=>(s=(s*16807)%2147483647)/2147483647,refeicoes=[],dieta=[];
  const REF=[['Café da manhã',22,8],['Almoço',38,10],['Lanche',18,10],['Jantar',32,10]];
  for(let i=35;i>=1;i--){const d=addD(t,-i),pl=pd(d).getDay()===3||pd(d).getDay()===6&&r()<.5;
    if(r()<.18)continue; // sem registro
    REF.forEach(([n,g,v],j)=>{if(n==='Lanche'&&r()<.35)return;refeicoes.push({id:'exr'+i+'-'+j,ex:true,data:d,hora:['07:30','12:30','16:00','20:00'][j],nome:n,g:Math.round(g+(r()-.5)*v)})});
    const a=r(),ader=pl?(a<.35?'plano':a<.7?'meio':'fora'):(a<.65?'plano':a<.9?'meio':'fora');
    const o={id:'ex-d-'+d,ex:true,data:d,ader};if(pl)o.plantao=true;dieta.push(o)}
  return {refeicoes,dieta};
}
function sessHRSample(dur,esf,x){
  const hi=Math.max(0,(esf-5)/5),z5=Math.round(dur*hi*.12),z4=Math.round(dur*(.06+hi*.22)),z3=Math.round(dur*(.18+x*.1)),z2=Math.round(dur*.3),z1=Math.max(0,dur-z2-z3-z4-z5);
  return{fcMax:Math.round(140+esf*6+x*8),z:[z1,z2,z3,z4,z5]};
}
function addKcal(arr){let s=17;for(const w of arr){s=(s*16807)%2147483647;w.kcalRep=Math.round(1690+s/2147483647*90)}}
function addHR(arr,sess){
  let s=13;const r=()=>(s=(s*16807)%2147483647)/2147483647,n=arr.length;
  arr.forEach((w,i)=>{const ex=sess.filter(x=>x.data===w.data),hard=ex.length?Math.max(...ex.map(x=>x.fcMax||150)):0,fcr=w.fcr||62;
    Object.assign(w,{fcMin:Math.round(fcr-5-r()*4),fcMed:Math.round(72+(ex.length?7:0)+r()*6),fcMax:hard||Math.round(112+r()*22),fcCam:Math.round(102-i/n*4+r()*5),
      vfc:Math.round(38+i/n*9+r()*12),recup:i%4?null:Math.round(22+i/n*5+r()*5)})});
}
function seedWatch(sess){
  let s=5;const r=()=>(s=(s*16807)%2147483647)/2147483647,t=today(),out=[];
  for(let i=44;i>=0;i--){const d=addD(t,-i),ex=sess.filter(x=>x.data===d).reduce((a,x)=>a+(+x.dur||0),0);
    const exe=ex?Math.round(ex*.8+r()*10):Math.round(6+r()*20),passos=Math.round(5200+r()*4800+ex*45);
    out.push({id:uid()+'w'+i,ex:true,data:d,mov:Math.round(240+exe*6.5+r()*140),movMeta:500,exe,exeMeta:30,pe:Math.min(16,Math.round(8+r()*6)),peMeta:12,
      passos,dist:+(passos*.00074).toFixed(1),fcr:Math.round(63-(44-i)*.09+r()*2.5),vo2:i%5?null:+(40.6+(44-i)*.045+r()*.3).toFixed(1)});}
  addSleep(out);
  addHR(out,sess);
  addKcal(out);
  return out;
}
function addSleep(arr){
  let s=9;const r=()=>(s=(s*16807)%2147483647)/2147483647;
  for(const w of arr){const tot=Math.round(375+r()*110),deep=Math.round(tot*(.12+r()*.07)),rem=Math.round(tot*(.19+r()*.06)),aw=Math.round(8+r()*25);
    const bed=(23*60-15+Math.round(r()*80))%1440,wake=(bed+tot+aw)%1440;
    Object.assign(w,{sono:tot,sonoMeta:450,profundo:deep,rem,essencial:tot-deep-rem,acordado:aw,deitar:hm(bed),acordar:hm(wake)});}
}

const APP_VERSION='2026.12.19-6';
let S,storeOk=true,lockSave=false,loadNote='';
/* Migração: aceita dados de qualquer versão anterior sem apagar campos.
   Dados antigos (sem "v") ganham v:2; se tinham exemplos, que não eram marcados, ficam com exLegacy. */
function migrate(o){
  for(const k of Dados.LISTS)if(!Array.isArray(o[k]))o[k]=[];
  o.ui={med:'peso',wk:'passos',wr:'90',...(o.ui&&typeof o.ui==='object'?o.ui:{})};
  if(!o.v){if(o.exemplo&&![...o.sess,...o.med,...o.metas,...o.watch].some(x=>x&&x.ex))o.exLegacy=true;o.v=2}
  return o;
}
{
  let raw=null;
  try{raw=localStorage.getItem(K)}catch(e){storeOk=false}
  if(raw){
    try{const o=JSON.parse(raw);if(!o||!Array.isArray(o.sess))throw 0;
      if(!o.v){try{if(!localStorage.getItem(K+'.antes-v2'))localStorage.setItem(K+'.antes-v2',raw)}catch(e){}}
      S=migrate(o);
    }catch(e){
      try{localStorage.setItem(K+'.ilegivel-'+Date.now(),raw);loadNote='Os dados salvos não puderam ser lidos. Guardei uma cópia deles e abri o app com exemplos.'}
      catch(_){lockSave=true;loadNote='Os dados salvos não puderam ser lidos. Para não sobrescrevê-los, nada novo será salvo. Restaure um backup.'}
    }
  }
}
if(!S)S=seed();
let afterSave=null; // a sincronização se liga aqui (envia pouco depois de cada gravação)
const save=()=>{if(lockSave)return;Dados.tidy(S);try{localStorage.setItem(K,JSON.stringify(S));storeOk=true}catch(e){storeOk=false}if(afterSave)afterSave()};
save();
try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist().catch(()=>{})}catch(e){}
const isEx=x=>!!(x&&x.ex);
const legacyEx=()=>!!(S.exLegacy&&S.exemplo);
const exCount=()=>Dados.LISTS.flatMap(k=>Array.isArray(S[k])?S[k]:[]).filter(isEx).length;
const showEx=()=>legacyEx()||exCount()>0;
const ownCount=()=>legacyEx()?S.sess.length+S.med.length+S.watch.length:[...S.sess,...S.med,...S.watch,...(S.refeicoes||[]),...(S.dieta||[]),...(S.sessoesWatch||[])].filter(x=>!isEx(x)).length;
const exTag=x=>isEx(x)?'<span class="exchip">exemplo</span>':'';
const isStandalone=()=>{try{return matchMedia('(display-mode: standalone)').matches||navigator.standalone===true}catch(e){return false}};
const daysSince=iso=>{const t=new Date(iso).getTime();return iso&&!isNaN(t)?Math.max(0,Math.floor((Date.now()-t)/864e5)):null};
const fiso=iso=>{const d=new Date(iso);return isNaN(d)?'':fdw(ymd(d))};
function backupWarn(){if(!ownCount())return '';const d=daysSince(S.lastBackup);
  if(d==null)return 'Você ainda não salvou um backup dos seus registros.';
  return d>14?`Seu último backup foi há ${d} dias.`:''}

const modOf=id=>S.mods.find(m=>m.id===id)||{nome:'Sem modalidade',cor:'#999'};
const sortD=a=>a.slice().sort((x,y)=>y.data.localeCompare(x.data)||String(y.id).localeCompare(String(x.id)));

/* ---------- toast + undo ---------- */
let undoSnap=null,tT;
function toast(msg,snap){$('toastMsg').textContent=msg;undoSnap=snap||null;$('undoBtn').hidden=!snap;$('toast').classList.add('on');clearTimeout(tT);tT=setTimeout(()=>$('toast').classList.remove('on'),6000)}
$('undoBtn').onclick=()=>{if(undoSnap){S=JSON.parse(undoSnap);save();render();toast('Desfeito')}};
const snap=()=>JSON.stringify(S);

/* ---------- stats ---------- */
function weekStats(ws,mod){const we=addD(ws,6);const l=S.sess.filter(s=>s.data>=ws&&s.data<=we&&(!mod||s.mod===mod));return{n:l.length,min:l.reduce((a,s)=>a+(+s.dur||0),0)}}
function goalInfo(g){
  const cw=wkStart(today());
  if(g.tipo==='medida'){
    const [,nome,un]=mInfo(g.campo);
    const pts=sortD(S.med.filter(m=>m[g.campo]!=null&&m[g.campo]!==''));
    const cur=pts.length?+pts[0][g.campo]:null;const ini=g.ini??(pts.length?+pts[pts.length-1][g.campo]:null);
    let p=0;if(cur!=null&&ini!=null){p=ini===g.alvo?1:(ini-cur)/(ini-g.alvo)}
    p=Math.max(0,Math.min(1,p));
    const falta=cur==null?null:Math.abs(g.alvo-cur);
    return{titulo:`${nome}: ${fn(g.alvo)} ${un}`,val:cur==null?'—':`${fn(cur)} ${un}`,p,done:p>=1,
      txt:cur==null?'Sem medidas anotadas ainda.':p>=1?'Meta alcançada!':`Começou em ${fn(ini)} ${un} · faltam ${fn(falta)} ${un}`};
  }
  const mn=g.mod?' de '+modOf(g.mod).nome.toLowerCase():'';
  const st=weekStats(cw,g.mod),v=g.tipo==='sessoes'?st.n:st.min;
  const hist=[];for(let i=8;i>=1;i--){const w=weekStats(addD(cw,-7*i),g.mod);hist.push((g.tipo==='sessoes'?w.n:w.min)>=g.alvo)}
  const p=Math.min(1,v/g.alvo);
  const un=g.tipo==='sessoes'?(g.alvo==1?'treino':'treinos'):'min';
  return{titulo:g.tipo==='sessoes'?`${g.alvo} ${un}${mn} por semana`:`${g.alvo} min${mn} por semana`,val:`${v} / ${g.alvo}`,p,done:p>=1,hist,
    txt:p>=1?'Meta da semana batida!':`Faltam ${g.alvo-v} ${g.tipo==='sessoes'?(g.alvo-v==1?'treino':'treinos'):'min'} até domingo`};
}
function goalHTML(g,edit){
  const i=goalInfo(g);
  return `<div class="goal"><div class="top"><b>${esc(i.titulo)}${exTag(g)}</b><em>${esc(i.val)}</em></div>
  <div class="bar${i.done?' done':''}" role="progressbar" aria-valuenow="${Math.round(i.p*100)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${Math.max(2,i.p*100)}%"></i></div>
  <p>${esc(i.txt)}</p>
  ${i.hist?`<div class="hist">${i.hist.map(h=>`<i class="${h?'y':''}" title="${h?'Batida':'Não batida'}"></i>`).join('')}<span>${i.hist.filter(Boolean).length} de 8 semanas anteriores</span></div>`:''}
  ${edit?`<div class="row" style="margin-top:8px"><button class="sm ghost" data-a="edit-meta" data-id="${esc(g.id)}">Editar</button><button class="sm ghost" data-a="del-meta" data-id="${esc(g.id)}">Excluir</button></div>`:''}</div>`;
}
function sessHTML(s,acts){
  const m=modOf(s.mod),d=pd(s.data);
  return `<div class="s"><div class="d"><b>${d.getDate()}</b>${DOW[d.getDay()]} · ${MES[d.getMonth()]}</div>
  <div><div class="row" style="gap:4px 10px"><span class="chip" style="background:${esc(m.cor)}22"><i class="dot" style="background:${esc(m.cor)}"></i>${esc(m.nome)}</span>${exTag(s)}${s.imp||s.aw?'<span class="awtag" title="Dados do Apple Watch">Watch</span>':''}<span class="meta">${fdur(+s.dur)}${s.dist?` · ${fn(s.dist,2)} km`:''}${s.esf?` · esforço ${esc(s.esf)}/10`:''}${s.kcal?` · ${fn(s.kcal,0)} kcal`:''}${s.fc?` · FC média ${fn(s.fc,0)} bpm`:''}${s.fcMax?` · máx. ${fn(s.fcMax,0)} bpm`:''}</span></div>
  ${s.wod?wodHTML(s.wod):''}
  ${s.exs?.length?`<ul>${s.exs.map(e=>{const rc=Calc.record(S.sess,e.n,e.kg,s);return `<li><b>${esc(e.n)}</b><span>${esc(exTxt(e))}${rc?`<span class="rec" title="Antes: ${fn(rc.antes)} kg">recorde</span>`:''}</span></li>`}).join('')}</ul>`:''}
  ${s.ativ?.length?`<ul>${s.ativ.map(a=>`<li><b>${esc(a.n)}</b>${a.d?`<span>${esc(a.d)}</span>`:''}</li>`).join('')}</ul>`:''}
  ${zoneBar(s.z)}
  ${s.obs?`<p class="obs">${esc(s.obs)}</p>`:''}</div>
  <div class="acts">${acts?`<button class="ic" data-a="edit-sess" data-id="${esc(s.id)}" aria-label="Editar treino">✎</button><button class="ic" data-a="del-sess" data-id="${esc(s.id)}" aria-label="Excluir treino">×</button>`:''}</div></div>`;
}
const exTxt=e=>[e.s&&e.r?`${e.s}×${e.r}`:e.s?`${e.s} séries`:e.r?`${e.r} reps`:'',e.kg!=null&&e.kg!==''?`${fn(e.kg,2)} kg`:''].filter(Boolean).join(' · ');
const RX={rx:'RX',scaled:'Scaled'};
const wodHTML=w=>`<p class="wodl"><b>WOD${w.nome?': '+esc(w.nome):''}</b>${[w.tipo,w.res,RX[w.rx]].filter(Boolean).map(x=>' · '+esc(x)).join('')}</p>`;
const ZC=['#5ac8fa','#30d158','#ffd60a','#ff9f0a','#ff375f'];
function zoneBar(z){if(!Array.isArray(z))return '';const t=z.reduce((a,b)=>a+(+b||0),0);if(!t)return '';
  return `<div class="zb" role="img" aria-label="Zonas de FC: ${z.map((v,i)=>`zona ${i+1} ${+v||0} min`).join(', ')}">${z.map((v,i)=>`<i style="width:${(+v||0)/t*100}%;background:${ZC[i]}"></i>`).join('')}</div><div class="zl">Zonas 1–5: ${z.map(v=>+v||0).join(' · ')} min</div>`}
const empty=(msg,a,b)=>`<div class="empty"><p>${msg}</p>${a?`<button class="pri" data-a="${a}">${b}</button>`:''}</div>`;

/* ---------- render ---------- */
function render(){
  const t=today(),cw=wkStart(t);
  const st=weekStats(cw);
  // note
  const notes=[];
  if(loadNote)notes.push(`<div class="note"><span>${esc(loadNote)}</span></div>`);
  if(showEx())notes.push(`<div class="note"><span>${legacyEx()?'Você está vendo dados de exemplo.':`Há ${exCount()} registros de exemplo, marcados com “exemplo”.`}</span><button class="sm" data-a="clear-ex">Começar do zero</button></div>`);
  if(isStandalone()&&!ownCount()&&!S.restoredHere)notes.push(`<div class="note"><span>Primeira vez no app instalado? Restaure o backup que você salvou no navegador.</span><button class="sm" data-a="go-restore">Restaurar backup</button></div>`);
  const bw=backupWarn();if(bw)notes.push(`<div class="note"><span>${esc(bw)}</span><button class="sm" data-a="backup">Fazer backup</button></div>`);
  $('exNote').innerHTML=notes.join('')+(storeOk?'':`<div class="note"><span>Este navegador não está deixando salvar. Seus registros se perdem ao fechar a página.</span></div>`);
  renderHome();renderDietaCard();
  $('key').innerHTML=S.mods.map(m=>`<span><i style="background:${esc(m.cor)}"></i>${esc(m.nome)}</span>`).join('');
  // med selects
  $('selMed2').innerHTML=MSEL.map(([k,n,u])=>`<option value="${k}"${S.ui.med===k?' selected':''}>${n} (${u})</option>`).join('');
  const mp=medPts(S.ui.med);
  const [,mn,mu]=mInfo(S.ui.med);
  $('medDelta2').textContent=mp.length>1?`${mp[mp.length-1].v-mp[0].v>0?'+':'−'}${fn(Math.abs(mp[mp.length-1].v-mp[0].v))} ${mu} desde ${fd(mp[0].d)}`:'';
  {const t12=S.sess.filter(x=>x.data>=addD(cw,-77));$('tSub').textContent=S.sess.length?`Nas últimas 12 semanas: ${t12.length} treinos, ${fdur(t12.reduce((a,x)=>a+(+x.dur||0),0))} de atividade.`:''}
  // goals
  {const wg=S.metas.filter(g=>g.tipo!=='medida');$('homeGoals').innerHTML=wg.length?wg.map(g=>goalHTML(g)).join('')+'<p><a href="#metas">Gerenciar metas</a></p>':'<p class="sub">Sem metas semanais. <a href="#metas">Criar meta</a></p>'}
  $('goalList').innerHTML=S.metas.length?S.metas.map(g=>goalHTML(g,1)).join(''):empty('Nenhuma meta ainda. Que tal começar com 3 treinos por semana?','new-meta','Nova meta');
  // mod bars
  const from=addD(t,-29),agg=S.mods.map(m=>({m,v:S.sess.filter(s=>s.mod===m.id&&s.data>=from).reduce((a,s)=>a+(+s.dur||0),0),n:S.sess.filter(s=>s.mod===m.id&&s.data>=from).length})).sort((a,b)=>b.v-a.v);
  const mx=Math.max(1,...agg.map(a=>a.v));
  $('modBars').innerHTML=agg.some(a=>a.v)?agg.map(a=>`<div class="m"><span>${esc(a.m.nome)}</span><div class="bar"><i style="width:${a.v/mx*100}%;background:${esc(a.m.cor)}"></i></div><span>${fdur(a.v)} · ${a.n}×</span></div>`).join(''):empty('Sem treinos nos últimos 30 dias.');
  $('lastSess').innerHTML=S.sess.length?sessHTML(sortD(S.sess)[0],1):empty('Nenhum treino registrado.','new-sess','Registrar treino');
  renderList();renderMed();renderMods();renderMapa();renderModelos();renderWatchAjustes();renderWatch();renderDieta();renderDietaAjustes();renderDados();
}
function renderList(){
  const fm=$('fMod').value;
  $('fMod').innerHTML='<option value="">Todas</option>'+S.mods.map(m=>`<option value="${esc(m.id)}">${esc(m.nome)}</option>`).join('');
  $('fMod').value=S.mods.some(m=>m.id===fm)?fm:'';
  const q=$('fBusca').value.trim().toLowerCase();
  const l=sortD(S.sess).filter(s=>(!$('fMod').value||s.mod===$('fMod').value)&&(!q||[s.obs,...(s.ativ||[]).flatMap(a=>[a.n,a.d]),...(s.exs||[]).map(e=>e.n),s.wod&&s.wod.nome,modOf(s.mod).nome].join(' ').toLowerCase().includes(q)));
  if(!l.length){$('lista').innerHTML=S.sess.length?empty('Nenhum treino encontrado com esses filtros.'):empty('Seu histórico aparece aqui.','new-sess','Registrar primeiro treino');return}
  let h='',cur='';
  for(const s of l){const w=wkStart(s.data);if(w!==cur){cur=w;const g=l.filter(x=>wkStart(x.data)===w);h+=`<div class="wk">Semana de ${fd(w)}<span>${g.length} ${g.length==1?'treino':'treinos'} · ${fdur(g.reduce((a,x)=>a+(+x.dur||0),0))}</span></div>`}h+=sessHTML(s,1)}
  $('lista').innerHTML=h;
}
function renderMed(){
  const l=sortD(S.med);
  $('tMed').innerHTML=l.length?`<thead><tr><th>Data</th>${MEAS.map(([,n,u])=>`<th>${n} (${u})</th>`).join('')}<th><span hidden>Ações</span></th></tr></thead><tbody>${l.map(m=>`<tr><td>${fdw(m.data)}${exTag(m)}</td>${MEAS.map(([k])=>`<td>${m[k]==null||m[k]===''?'':fn(m[k])}</td>`).join('')}<td><button class="ic" data-a="edit-med" data-id="${esc(m.id)}" aria-label="Editar medidas">✎</button><button class="ic" data-a="del-med" data-id="${esc(m.id)}" aria-label="Excluir medidas">×</button></td></tr>`).join('')}</tbody>`:'<tbody><tr><td>Nenhuma medida anotada ainda.</td></tr></tbody>';
}
function renderMapa(){
  const l=(S.mapaWatch||[]).filter(x=>x&&x.id);
  $('mapaBox').innerHTML=l.length?`<h3 style="margin:28px 0 6px">Tipos de treino do Apple Watch</h3><p class="sub" style="margin-top:0">Escolhidos na primeira importação. Mudar aqui vale para as próximas importações.</p>
  <div class="modl">${l.map(x=>`<div class="m"><b>${esc(x.nome)}</b><select data-mapa="${esc(x.id)}" aria-label="Modalidade para ${esc(x.nome)}">${opt('','Não importar',x.mod==='')}${S.mods.filter(m=>!isEx(m)||m.id===x.mod).map(m=>opt(m.id,m.nome,m.id===x.mod)).join('')}${x.mod&&!S.mods.some(m=>m.id===x.mod)?opt(x.mod,'(modalidade excluída)',true):''}</select></div>`).join('')}</div>`:'';
}
function renderMods(){
  $('modList').innerHTML=S.mods.length?S.mods.map(m=>{const n=S.sess.filter(s=>s.mod===m.id).length;return `<div class="m"><i class="dot" style="background:${esc(m.cor)}"></i><b>${esc(m.nome)}</b><span>${n} ${n==1?'treino':'treinos'}</span><button class="ic" data-a="edit-mod" data-id="${esc(m.id)}" aria-label="Editar ${esc(m.nome)}">✎</button><button class="ic" data-a="del-mod" data-id="${esc(m.id)}" aria-label="Excluir ${esc(m.nome)}">×</button></div>`}).join(''):empty('Cadastre suas modalidades.','new-mod','Nova modalidade');
}

/* ---------- início: emagrecimento ---------- */
const sgn=(v,dg=1)=>v==null?'—':(v>0?'+':v<0?'−':'')+fn(Math.abs(v),dg);
// Exemplos só entram nos cálculos enquanto não houver pesagens próprias.
const medForCalc=()=>{const own=S.med.filter(m=>!isEx(m));return own.some(m=>has(m.peso))?own:S.med};
const pesoGoal=()=>S.metas.find(g=>g.tipo==='medida'&&g.campo==='peso');
function renderHome(){
  const t=today(),g=pesoGoal(),W=Calc.summary(medForCalc(),t,g&&g.alvo);
  let head;
  if(W.cur!=null)head=`<div class="wbig">${fn(W.cur)}<small>kg</small></div><p class="wcap">Média dos últimos 7 dias (${W.n7} ${W.n7==1?'pesagem':'pesagens'})${W.last?` · última: ${fn(W.last.v)} kg, ${W.last.d===t?'hoje':fd(W.last.d)}`:''}</p>`;
  else if(W.last)head=`<div class="wbig">${fn(W.last.v)}<small>kg</small></div><p class="wcap">Última pesagem, ${W.last.d===t?'hoje':fdw(W.last.d)}. Sem média de 7 dias ainda.</p>`;
  else head=`<h1 style="margin:0">Comece pelo peso de hoje</h1><p class="wcap">Pese-se de manhã, em jejum, algumas vezes por semana. O app mostra a média de 7 dias, que oscila bem menos que a balança.</p>`;
  $('wHead').innerHTML=head;
  const rateTxt=W.rate==null?'—':`${sgn(W.rate,2)}`;
  let goalBig='—',goalSmall='sem meta de peso';
  if(W.goal){const f=W.goal.falta;goalBig=Math.abs(f)<.05?'na meta':`${fn(Math.abs(f))}`;
    goalSmall=Math.abs(f)<.05?`meta: ${fn(W.goal.alvo)} kg`:`kg ${f>0?'a perder':'a ganhar'} até ${fn(W.goal.alvo)} kg`+(W.goal.semanas?` · ~${Math.ceil(W.goal.semanas)} sem. no ritmo atual`:'');}
  $('figs').innerHTML=[
    ['Em 7 dias',W.d7==null?'—':sgn(W.d7),W.d7==null?'poucos dados':'kg na média'],
    ['Em 30 dias',W.d30==null?'—':sgn(W.d30),W.d30==null?'poucos dados':'kg na média'],
    ['Ritmo',rateTxt,W.rate==null?'poucos dados':`kg/semana · ${sgn(W.pct,2)}% do peso`],
    ['Meta',goalBig,goalSmall]
  ].map(([a,b,c])=>`<div><span>${a}</span><strong>${esc(b)}</strong><small>${esc(c)}</small></div>`).join('');
  const why=W.count?[W.why.cur,W.why.rate||(W.d30==null?W.why.d30:null)].filter(Boolean):[];
  $('wWhy').innerHTML=(why.length?`<ul class="why">${why.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:'')+(!g&&W.count?'<p class="wcap" style="margin:-6px 0 14px"><button type="button" class="sm ghost" data-a="meta-peso">Definir meta de peso</button></p>':'');
  document.querySelectorAll('#wRange [data-r]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.r===(S.ui.wr||'90'))));
  $('pesoMeta').hidden=!g;
  // composição corporal
  const days=+(S.ui.wr||90),from=addD(t,-days),C=Calc.comp(medForCalc()),cin=medForCalc().filter(m=>has(m.cintura)).map(m=>({d:m.data,cintura:+m.cintura})).sort((a,b)=>a.d.localeCompare(b.d));
  const rl=days===365?'1 ano':days+' dias';
  const ch=(pts,k)=>Calc.change(pts,k,from)||(pts.length?{v:+pts[pts.length-1][k],delta:null,last:pts[pts.length-1],old:true}:null);
  const cc=ch(cin,'cintura'),cg=ch(C,'gorda'),cm=ch(C,'magra'),cp=ch(C,'gordura');
  const cell=(nome,c,un)=>[nome,c?fn(c.v):'—',c?(c.delta!=null?`${un} · ${sgn(c.delta)} em ${rl}`:`${un} · ${c.old?'em '+fd(c.last.d):'só uma medição no período'}`):'sem medições'];
  $('compSub').textContent=`Variação no período do gráfico (${rl}).`;
  $('compFigs').innerHTML=[cell('Cintura',cc,'cm'),cell('Massa gorda',cg,'kg'),cell('Massa magra',cm,'kg'),cell('Gordura corporal',cp,'%')]
    .map(([a,b,c])=>`<div><span>${a}</span><strong>${esc(b)}</strong><small>${esc(c)}</small></div>`).join('');
  let note='Massa gorda e magra usam o peso e a % de gordura anotados no mesmo dia.';
  if(!C.length)note='Para ver massa gorda e magra, anote peso e % de gordura no mesmo dia (em Anotar medidas).';
  else if(cg&&cm&&cg.delta!=null&&cm.delta!=null)note=cg.delta<0&&cm.delta>=-.2?'Bom sinal: a gordura está caindo e a massa magra se mantém.':cg.delta<0?'A gordura caiu, mas a massa magra também. Vale cuidar da proteína e manter a musculação.':'A massa gorda não caiu neste período.';
  $('compNote').textContent=note;
  // semana atual
  const cw=wkStart(t),st=weekStats(cw),gS=S.metas.find(x=>x.tipo==='sessoes'&&!x.mod),gM=S.metas.find(x=>x.tipo==='minutos'&&!x.mod);
  let streak=0;{let w=weekStats(cw).n?cw:addD(cw,-7);while(weekStats(w).n){streak++;w=addD(w,-7)}}
  $('weekFigs').innerHTML=[['Treinos',st.n,gS?`de ${gS.alvo}`:'nesta semana'],['Minutos',st.min,gM?`de ${gM.alvo}`:'nesta semana'],['Semanas seguidas',streak,streak==1?'semana':'semanas']]
    .map(([a,b,c])=>`<div><span>${a}</span><strong>${esc(b)}</strong><small>${esc(c)}</small></div>`).join('');
}
function drawPeso(svg){
  const W_=svg.clientWidth,H=svg.clientHeight;if(!W_)return;
  const t=today(),days=+(S.ui.wr||90),from=addD(t,-days+1),ws=Calc.weights(medForCalc()),pts=ws.filter(w=>w.d>=from&&w.d<=t);
  const ma=Calc.maSeries(ws,from,t),g=pesoGoal();
  if(pts.length<2){svg.innerHTML=`<text x="${W_/2}" y="${H/2}" text-anchor="middle">${pts.length?'Só uma pesagem neste período.':'Nenhuma pesagem neste período.'}</text><text x="${W_/2}" y="${H/2+22}" text-anchor="middle">Toque em “Peso de hoje” para começar.</text>`;return}
  const vals=[...pts.map(p=>p.v),...ma.map(p=>p.v)];if(g&&Math.abs(g.alvo-vals[0])<15)vals.push(g.alvo);
  let lo=Math.min(...vals),hi=Math.max(...vals);const pd_=Math.max((hi-lo)*.12,.4);lo-=pd_;hi+=pd_;
  const t0=pd(from).getTime(),t1=pd(t).getTime(),L=44,R=14,T=14,B=26;
  const x=d=>L+(W_-L-R)*(pd(d).getTime()-t0)/Math.max(1,t1-t0),y=v=>T+(H-T-B)*(1-(v-lo)/(hi-lo));
  let h='';
  for(let i=0;i<=3;i++){const v=lo+(hi-lo)*i/3;h+=`<line x1="${L}" x2="${W_-R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L-6}" y="${y(v)+4}" text-anchor="end">${fn(v,hi-lo>8?0:1)}</text>`}
  if(g&&g.alvo>=lo&&g.alvo<=hi){const yy=y(g.alvo);h+=`<line x1="${L}" x2="${W_-R}" y1="${yy}" y2="${yy}" stroke="var(--ok)" stroke-dasharray="5 4" stroke-width="1.5"/>`}
  const r=pts.length>120?2.5:3.5;
  h+=pts.map(p=>`<circle cx="${x(p.d)}" cy="${y(p.v)}" r="${r}" fill="var(--acc)" opacity=".3"><title>${fdw(p.d)}: ${fn(p.v)} kg</title></circle>`).join('');
  if(ma.length>1)h+=`<path d="${ma.map((p,i)=>`${i?'L':'M'}${x(p.d)},${y(p.v)}`).join('')}" fill="none" stroke="var(--acc)" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>`;
  if(ma.length){const lp=ma[ma.length-1];h+=`<circle cx="${x(lp.d)}" cy="${y(lp.v)}" r="5" fill="var(--acc)"><title>Média de 7 dias em ${fdw(lp.d)}: ${fn(lp.v)} kg</title></circle>`}
  h+=`<text x="${L}" y="${H-6}">${fd(from)}</text><text x="${W_-R}" y="${H-6}" text-anchor="end">hoje</text>`;
  svg.innerHTML=h;
}

/* ---------- registro rápido, musculação e CrossFit ---------- */
const REG={forca:'Musculação (séries, repetições e carga)',wod:'CrossFit (WOD)','':'Simples (duração e esforço)'};
const regOf=m=>m?(m.reg!=null?m.reg:/muscula|forca|academia/.test(Dados.normName(m.nome))?'forca':/crossfit|wod/.test(Dados.normName(m.nome))?'wod':''):'';
const modsByUse=()=>{const last={};for(const s of S.sess)if(!last[s.mod]||s.data>last[s.mod])last[s.mod]=s.data;return [...S.mods].sort((a,b)=>(last[b.id]||'').localeCompare(last[a.id]||''))};
const WODT=['For time','AMRAP','EMOM','Chipper','Força / técnica','Outro'];
const numIn=v=>v==null||v===''?'':String(v).replace('.',',');
const exRow=(e={},hint=true)=>`<div class="exr"><input class="en" list="dlEx" placeholder="Exercício" aria-label="Exercício" value="${esc(e.n)}" autocomplete="off"><input class="es" inputmode="numeric" placeholder="Séries" aria-label="Séries" value="${esc(e.s??'')}"><input class="er" inputmode="numeric" placeholder="Reps" aria-label="Repetições" value="${esc(e.r??'')}"><input class="ek" inputmode="decimal" placeholder="kg" aria-label="Carga em kg" value="${esc(numIn(e.kg))}"><button type="button" class="ic" data-a="rm-ex" aria-label="Remover exercício">×</button>${hint?'<p class="ep"></p>':''}</div>`;
const exHead='<div class="exh"><span>Exercício</span><span>Séries</span><span>Reps</span><span>Carga (kg)</span><span></span></div>';
const readExs=box=>[...box.querySelectorAll('.exr')].map(r=>{const n=r.querySelector('.en').value.trim(),i=c=>{const v=Calc.parseNum(r.querySelector(c).value);return v==null?null:v};
  return {n,s:i('.es')==null?null:Math.round(i('.es')),r:i('.er')==null?null:Math.round(i('.er')),kg:i('.ek')}}).filter(e=>e.n);
function exHints(){
  const box=$('exRows');if(!box)return;const ref={data:$('sData').value||today(),id:frm.dataset.id||undefined};
  for(const r of box.querySelectorAll('.exr')){const p=r.querySelector('.ep'),n=r.querySelector('.en').value.trim();if(!p)continue;
    const ek=r.querySelector('.ek'),kgRaw=ek.value.trim(),kg=Calc.parseNum(kgRaw);
    if(!n){p.textContent='';continue}
    const prev=Calc.previous(S.sess,n,ref),rc=kg!=null?Calc.record(S.sess,n,kg,ref):null;
    ek.setCustomValidity(kgRaw&&kg==null?'Use números, como 22,5':'');
    p.innerHTML=(prev?`Anterior: ${esc(exTxt(prev))} (${fd(prev.data)})`:'Primeira vez deste exercício.')+(rc?` · <b>Recorde! Antes: ${fn(rc.antes,2)} kg</b>`:'');}
}
function kindHTML(s,mod){
  const reg=regOf(mod);
  if(reg==='forca'){
    const ms=(S.modelos||[]).filter(m=>!m.mod||m.mod===mod.id);const exs=s.exs||[];
    const names=[...new Set([...S.sess.flatMap(x=>(x.exs||[]).map(e=>e.n)),...(S.modelos||[]).flatMap(m=>(m.exs||[]).map(e=>e.n))].filter(Boolean))];
    return `<details class="more" id="sExD"${exs.length?' open':''}><summary>Exercícios${ms.length?' e modelos ('+ms.map(m=>esc(m.nome)).join(', ')+')':''}</summary>
      ${ms.length?`<div class="row" style="margin-bottom:10px"><span class="sub" style="margin:0">Modelo:</span>${ms.map(m=>`<button type="button" class="sm ghost" data-a="use-modelo" data-id="${esc(m.id)}"${frm.dataset.modelo===m.id?' aria-pressed="true"':''}>${esc(m.nome)}</button>`).join('')}</div>`:''}
      ${exHead}<div id="exRows" style="display:grid;gap:6px">${(exs.length?exs:[{}]).map(e=>exRow(e)).join('')}</div>
      <div class="row" style="margin-top:8px"><button type="button" class="sm ghost" data-a="add-ex">+ Exercício</button></div>
      <div class="row" style="margin-top:10px"><input id="mdNome" placeholder="Nome do modelo (A, B, C)" maxlength="30" style="width:auto;flex:1;min-width:160px" autocomplete="off"><button type="button" class="sm ghost" data-a="save-modelo">Salvar como modelo</button></div>
      <datalist id="dlEx">${names.map(n=>`<option value="${esc(n)}">`).join('')}</datalist></details>`;
  }
  if(reg==='wod'){const w=s.wod||{};
    return `<details class="more" id="sWodD"${s.wod?' open':''}><summary>WOD</summary><div class="f2">
      <label>Nome do WOD<input id="wdNome" value="${esc(w.nome)}" placeholder="Ex.: Fran, Cindy" autocomplete="off"></label>
      <label>Tipo<select id="wdTipo">${opt('','—',!w.tipo)}${WODT.map(x=>opt(x,x,w.tipo===x)).join('')}${w.tipo&&!WODT.includes(w.tipo)?opt(w.tipo,w.tipo,true):''}</select></label>
      <label>Resultado<input id="wdRes" value="${esc(w.res)}" placeholder="Tempo (7:45), rounds (5+12), carga…" autocomplete="off"></label></div>
      <fieldset class="pick" style="margin-top:10px"><legend>Versão</legend>${[['rx','RX'],['scaled','Scaled']].map(([v,l])=>`<label class="pk"><input type="radio" name="wdRx" value="${v}"${w.rx===v?' checked':''}><span>${l}</span></label>`).join('')}</fieldset></details>`;
  }
  return '';
}
function renderKind(s){const m=S.mods.find(x=>x.id===(frm.querySelector('[name=sMod]:checked')||{}).value);$('sKind').innerHTML=kindHTML(s,m);exHints()}
function renderModelos(){
  const l=S.modelos||[];
  $('modeloList').innerHTML=l.length?l.map(m=>`<div class="m"><b>${esc(m.nome)}</b><span>${esc(m.mod?modOf(m.mod).nome:'')} · ${(m.exs||[]).length} ${(m.exs||[]).length==1?'exercício':'exercícios'}${exTag(m)}</span><button class="ic" data-a="edit-modelo" data-id="${esc(m.id)}" aria-label="Editar modelo ${esc(m.nome)}">✎</button><button class="ic" data-a="del-modelo" data-id="${esc(m.id)}" aria-label="Excluir modelo ${esc(m.nome)}">×</button></div>`).join(''):'<p class="sub">Nenhum modelo ainda. Monte um treino de musculação e toque em “Salvar como modelo”.</p>';
}

/* ---------- charts ---------- */
const NS='http://www.w3.org/2000/svg';
let selWeek=null;
function weeksData(){const cw=wkStart(today());return Array.from({length:12},(_,i)=>{const ws=addD(cw,-7*(11-i)),we=addD(ws,6);const l=S.sess.filter(s=>s.data>=ws&&s.data<=we);return{ws,l,parts:S.mods.map(m=>({m,v:l.filter(s=>s.mod===m.id).reduce((a,s)=>a+(+s.dur||0),0)})).filter(p=>p.v),tot:l.reduce((a,s)=>a+(+s.dur||0),0)}})}
function niceStep(max){for(const s of[15,30,60,90,120,180,240,300,600,900,1200])if(max/s<=4)return s;return 1800}
function drawWeeks(svg){
  const W=svg.clientWidth,H=svg.clientHeight;if(!W)return;
  const D=weeksData(),g=S.metas.find(x=>x.tipo==='minutos'&&!x.mod);
  const max=Math.max(60,...D.map(d=>d.tot),g?g.alvo:0),st=niceStep(max),top=Math.ceil(max/st)*st;
  const L=40,R=8,T=12,B=26,cw=(W-L-R)/12,bw=Math.min(44,cw*.64),y=v=>T+(H-T-B)*(1-v/top);
  let h='';
  for(let v=0;v<=top;v+=st)h+=`<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L-8}" y="${y(v)+4}" text-anchor="end">${v<60?v:Math.floor(v/60)+'h'+(v%60?pad(v%60):'')}</text>`;
  D.forEach((d,i)=>{
    const x=L+cw*i+(cw-bw)/2;let acc=0;
    const sel=selWeek===d.ws||(!selWeek&&i===11);
    h+=`<g data-w="${d.ws}" style="cursor:pointer"><rect x="${L+cw*i}" y="${T}" width="${cw}" height="${H-T-B}" fill="transparent"/>`;
    for(const p of d.parts){const y1=y(acc+p.v),y0=y(acc);h+=`<rect x="${x}" y="${y1}" width="${bw}" height="${Math.max(0,y0-y1-1)}" rx="3" fill="${esc(p.m.cor)}" opacity="${sel?1:.82}"/>`;acc+=p.v}
    if(sel)h+=`<rect x="${x-3}" y="${y(d.tot)-3}" width="${bw+6}" height="${H-B-y(d.tot)+3}" rx="5" fill="none" stroke="var(--ink)" stroke-width="1.5"/>`;
    if(cw>=46||i%2==1)h+=`<text x="${x+bw/2}" y="${H-6}" text-anchor="middle">${i===11?'esta':fd(d.ws)}</text>`;
    h+='</g>';
  });
  if(g){const yy=y(g.alvo);h+=`<line x1="${L}" x2="${W-R}" y1="${yy}" y2="${yy}" stroke="var(--ink)" stroke-dasharray="5 4" stroke-width="1.5"/><text x="${L+4}" y="${yy-6}" style="fill:var(--ink);font-weight:600">meta ${g.alvo} min</text>`}
  svg.innerHTML=h;
  const d=D.find(x=>x.ws===selWeek)||D[11];
  $('barInfo').textContent=`Semana de ${fd(d.ws)}: ${d.l.length} ${d.l.length==1?'treino':'treinos'}, ${fdur(d.tot)}`+(d.parts.length?' — '+d.parts.map(p=>`${p.m.nome} ${fdur(p.v)}`).join(', '):'');
}
function drawLine(svg){
  const k=S.ui.med,[,,un]=mInfo(k),g=S.metas.find(x=>x.tipo==='medida'&&x.campo===k);
  lineChart(svg,medPts(k).map(p=>({t:pd(p.d).getTime(),v:p.v,d:p.d})),un,g,k==='gorda'||k==='magra'?'Anote peso e % de gordura no mesmo dia para ver esta linha':'Sem anotações para esta medida');
}
function lineChart(svg,pts,un,g,none){
  const W=svg.clientWidth,H=svg.clientHeight;if(!W)return;
  if(!pts.length){svg.innerHTML=`<text x="${W/2}" y="${H/2}" text-anchor="middle">${none}</text>`;return}
  const dots=pts.length<=40;
  let lo=Math.min(...pts.map(p=>p.v),g?g.alvo:Infinity),hi=Math.max(...pts.map(p=>p.v),g?g.alvo:-Infinity);
  const pad_=Math.max((hi-lo)*.15,Math.abs(hi)*.01,.5);lo-=pad_;hi+=pad_;
  const t0=pts[0].t,t1=Math.max(pts[pts.length-1].t,t0+1);
  const L=52,R=54,T=16,B=26,x=t=>pts.length===1?(L+W-R)/2:L+(W-L-R)*(t-t0)/(t1-t0),y=v=>T+(H-T-B)*(1-(v-lo)/(hi-lo));
  let h='';
  for(let i=0;i<=3;i++){const v=lo+(hi-lo)*i/3;h+=`<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L-8}" y="${y(v)+4}" text-anchor="end">${fn(v,hi-lo>20?0:1)}</text>`}
  if(g){const yy=y(g.alvo);h+=`<line x1="${L}" x2="${W-R}" y1="${yy}" y2="${yy}" stroke="var(--ok)" stroke-dasharray="5 4" stroke-width="1.5"/><text x="${W-R+6}" y="${yy+4}" style="fill:var(--ok);font-weight:600">meta</text>`}
  const path=pts.map((p,i)=>`${i?'L':'M'}${x(p.t)},${y(p.v)}`).join('');
  h+=`<path d="${path}" fill="none" stroke="var(--acc)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`;
  if(dots)h+=pts.map(p=>`<circle cx="${x(p.t)}" cy="${y(p.v)}" r="4.5" fill="var(--bg)" stroke="var(--acc)" stroke-width="2.5"><title>${fdw(p.d)}: ${fn(p.v)} ${un}</title></circle>`).join('');
  const lp=pts[pts.length-1];
  h+=`<text x="${x(lp.t)+10}" y="${y(lp.v)+5}" style="fill:var(--ink);font-weight:700;font-size:15px">${fn(lp.v)}</text>`;
  h+=`<text x="${L}" y="${H-6}">${fd(pts[0].d)}</text>`+(pts.length>1?`<text x="${W-R}" y="${H-6}" text-anchor="end">${fd(lp.d)}</text>`:'');
  svg.innerHTML=h;
}
function draw(){const F={peso:drawPeso,weeks:drawWeeks,med:drawLine,med2:drawLine,wbars:drawWBars,wline:drawWLine,sleep:drawSleep,hr:drawHR,kcal:drawKcal};document.querySelectorAll('svg[data-chart]').forEach(s=>{if(!s.closest('section').hidden)F[s.dataset.chart](s)})}
const chartRO=new ResizeObserver(()=>draw());chartRO.observe($('main'));
$('chWeeks').addEventListener('click',e=>{const g=e.target.closest('g[data-w]');if(g){selWeek=g.dataset.w;drawWeeks($('chWeeks'))}});

/* ---------- apple watch ---------- */
const RING=[['mov','Movimento','kcal','#fa114f'],['exe','Exercício','min','#92e82a'],['pe','Em pé','h','#1eeaef']];
const WF=['kcalRep','mov','movMeta','exe','exeMeta','pe','peMeta','passos','dist','fcr','vo2','fcMin','fcMed','fcMax','fcCam','vfc','recup'];
const SF=[['sono','Total dormido'],['sonoMeta','Meta de sono'],['profundo','Profundo'],['essencial','Essencial'],['rem','REM'],['acordado','Acordado']];
const TF=[['deitar','Hora de dormir'],['acordar','Hora de acordar']];
const STAGES=[['profundo','Profundo','#3634a3'],['essencial','Essencial','#0a84ff'],['rem','REM','#5ac8fa'],['acordado','Acordado','#ff8a5c']];
const sleepTot=w=>has(w.sono)?+w.sono:(['profundo','essencial','rem'].some(k=>has(w[k]))?['profundo','essencial','rem'].reduce((a,k)=>a+(+w[k]||0),0):null);
const kTot=w=>has(w.mov)&&has(w.kcalRep)?+w.mov+ +w.kcalRep:null;
const wval=(w,k)=>k==='kcalTot'?kTot(w):k==='sono'?(sleepTot(w)==null?null:sleepTot(w)/60):has(w[k])?+w[k]:null;
const WK=[['passos','Passos','passos',0],['dist','Distância','km',1],['fcr','FC em repouso','bpm',0],['vo2','VO₂ máx.','mL/kg·min',1],['mov','Movimento','kcal',0],['exe','Exercício','min',0],['pe','Em pé','h',0],['sono','Sono','h',1],['fcMed','FC média do dia','bpm',0],['fcMin','FC mínima','bpm',0],['fcMax','FC máxima','bpm',0],['fcCam','FC caminhando','bpm',0],['vfc','Variabilidade da FC','ms',0],['recup','Recuperação cardíaca','bpm',0],['kcalRep','Calorias em repouso','kcal',0],['kcalTot','Calorias totais','kcal',0]];
let wSel=null;
const has=v=>v!=null&&v!==''&&!isNaN(v);
const closed=(w,k)=>has(w[k])&&has(w[k+'Meta'])&&+w[k+'Meta']>0&&+w[k]>=+w[k+'Meta'];
const closed3=w=>RING.every(([k])=>closed(w,k));
function ringsSVG(w,sz){
  const c=sz/2,sw=sz*.12;let h=`<svg viewBox="0 0 ${sz} ${sz}" width="${sz}" height="${sz}" aria-hidden="true">`;
  RING.forEach(([k,,,col],i)=>{const r=c-sw/2-i*(sw+3),L=2*Math.PI*r,p=has(w[k])&&+w[k+'Meta']>0?Math.min(1,+w[k]/w[k+'Meta']):0;
    h+=`<circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${col}" stroke-opacity=".22" stroke-width="${sw}"/>`;
    if(p>0)h+=`<circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${col}" stroke-width="${sw}" stroke-linecap="round" stroke-dasharray="${(L*p).toFixed(1)} ${L.toFixed(1)}" transform="rotate(-90 ${c} ${c})"/>`});
  return h+'</svg>';
}
function ringCardHTML(){
  const W=sortD(S.watch);
  if(!W.length)return `<div class="empty"><p>Nenhum dia do Apple Watch anotado ainda.</p><button class="pri" data-a="new-watch">Anotar dia</button></div>`;
  const i=Math.max(0,W.findIndex(x=>x.data===wSel)),w=W[i];
  return `<div class="rnav"><button class="ic" data-a="wprev" data-d="${esc(w.data)}" aria-label="Dia anterior"${W[i+1]?'':' disabled'}>‹</button><b>${i===0&&w.data===today()?'Hoje':fdw(w.data)}</b><button class="ic" data-a="wnext" data-d="${esc(w.data)}" aria-label="Próximo dia"${i>0?'':' disabled'}>›</button></div>
  <div class="rbody">${ringsSVG(w,170)}<ul>${RING.map(([k,n,u,col])=>`<li><span style="color:${col}">${n}</span><strong>${has(w[k])?fn(w[k],0):'—'}<small>/ ${has(w[k+'Meta'])?fn(w[k+'Meta'],0):'—'} ${u}</small></strong></li>`).join('')}</ul></div>
  <div class="rx">${[['Passos',w.passos,0,''],['Distância',w.dist,1,' km'],['FC em repouso',w.fcr,0,' bpm'],['VO₂ máx.',w.vo2,1,'']].map(([l,v,dg,u])=>`<span>${l}<b>${has(v)?fn(v,dg)+u:'—'}</b></span>`).join('')}<span>Calorias totais<b>${kTot(w)==null?'—':fn(kTot(w),0)+' kcal'}</b></span><span>FC do dia<b>${has(w.fcMin)&&has(w.fcMax)?fn(w.fcMin,0)+'–'+fn(w.fcMax,0)+' bpm':has(w.fcMed)?fn(w.fcMed,0)+' bpm':'—'}</b></span><span>Variabilidade<b>${has(w.vfc)?fn(w.vfc,0)+' ms':'—'}</b></span><span>Sono<b>${sleepTot(w)==null?'—':fhm(sleepTot(w))}</b></span><span>Dormiu – acordou<b>${w.deitar&&w.acordar?esc(w.deitar)+' – '+esc(w.acordar):'—'}</b></span></div>
  <button class="sm" data-a="edit-watch" data-id="${esc(w.id)}">Editar este dia</button>`;
}
function wFigsHTML(){
  const t=today(),W=S.watch,last=(k,n)=>W.filter(w=>w.data>addD(t,-n)&&has(w[k]));
  const p7=last('passos',7),avg=p7.length?p7.reduce((a,w)=>a+ +w.passos,0)/p7.length:null;
  const m30=W.filter(w=>w.data>addD(t,-30)),c3=m30.filter(closed3).length;
  const latest=k=>sortD(W.filter(w=>has(w[k])))[0];
  const fr=latest('fcr'),fr0=sortD(W.filter(w=>has(w.fcr)&&w.data<=addD(t,-28)))[0],vo=latest('vo2');
  return [
    ['Passos por dia',avg==null?'—':fn(avg,0),'média de 7 dias'],
    ['Três anéis fechados',m30.length?c3:'—',m30.length?`de ${m30.length} dias anotados no mês`:''],
    ['FC em repouso',fr?fn(fr.fcr,0):'—',fr?`bpm${fr0?` · ${fr.fcr-fr0.fcr>0?'+':'−'}${fn(Math.abs(fr.fcr-fr0.fcr),0)} em 4 semanas`:''}`:''],
    ['VO₂ máx.',vo?fn(vo.vo2):'—',vo?`mL/kg·min · ${fd(vo.data)}`:''],
    ...(()=>{const n7=W.filter(w=>w.data>addD(t,-7)&&sleepTot(w)!=null);const av=n7.length?n7.reduce((a,w)=>a+sleepTot(w),0)/n7.length:null;
      const ok=n7.filter(w=>has(w.sonoMeta)&&sleepTot(w)>=w.sonoMeta).length;
      return [['Sono por noite',av==null?'—':fhm(av),'média de 7 noites'],['Noites na meta',n7.length?ok:'—',n7.length?`de ${n7.length} na última semana`:'']]})()
  ].map(([a,b,c])=>`<div><span>${a}</span><strong>${esc(b)}</strong><small>${esc(c)}</small></div>`).join('');
}
const WK_SO=['passos','dist'];
const wkAtual=()=>soTreinos()&&!WK_SO.includes(S.ui.wk)?'passos':S.ui.wk;
function renderWatch(){
  const so=soTreinos();
  ['wIntro','wsAneis','wsKcal','wsFC','wsSono'].forEach(id=>{$(id).hidden=so});$('wsTreinos').hidden=!so;$('wIntroSo').hidden=!so;
  $('wAtalhoCurto').hidden=jaImportou();
  if(so)renderWatchTreinos();else{$('ringCard').innerHTML=ringCardHTML();$('wFigs').innerHTML=wFigsHTML()}
  const wk=wkAtual();
  $('selW').innerHTML=WK.filter(([k])=>!so||WK_SO.includes(k)).map(([k,n,u])=>`<option value="${k}"${wk===k?' selected':''}>${n} (${u})</option>`).join('');
  const W=sortD(S.watch),max=120;
  if(so)$('tWatch').innerHTML=W.length?`<thead><tr><th>Data</th><th>Passos</th><th>Distância (km)</th><th><span hidden>Ações</span></th></tr></thead><tbody>${W.slice(0,max).map(w=>`<tr><td>${fdw(w.data)}${exTag(w)}</td><td>${has(w.passos)?fn(w.passos,0):''}</td><td>${has(w.dist)?fn(w.dist,1):''}</td><td><button class="ic" data-a="edit-watch" data-id="${esc(w.id)}" aria-label="Editar dia">✎</button><button class="ic" data-a="del-watch" data-id="${esc(w.id)}" aria-label="Excluir dia">×</button></td></tr>`).join('')}</tbody>`:'<tbody><tr><td>Nenhum dia anotado ainda.</td></tr></tbody>';
  else $('tWatch').innerHTML=W.length?`<thead><tr><th>Data</th><th>Movimento (kcal)</th><th>Exercício (min)</th><th>Em pé (h)</th><th>Calorias totais</th><th>Passos</th><th>Distância (km)</th><th>FC repouso</th><th>FC mín–máx</th><th>VFC (ms)</th><th>VO₂ máx.</th><th>Sono</th><th><span hidden>Ações</span></th></tr></thead><tbody>${W.slice(0,max).map(w=>`<tr><td>${fdw(w.data)}${closed3(w)?' ●':''}${exTag(w)}</td>${[['mov',0],['exe',0],['pe',0],['_kt',0],['passos',0],['dist',1],['fcr',0],['_fc',0],['vfc',0],['vo2',1]].map(([k,dg])=>k==='_kt'?`<td>${kTot(w)==null?'':fn(kTot(w),0)}</td>`:k==='_fc'?`<td>${has(w.fcMin)&&has(w.fcMax)?fn(w.fcMin,0)+'–'+fn(w.fcMax,0):''}</td>`:`<td>${has(w[k])?fn(w[k],dg)+(RING.some(r=>r[0]===k)&&has(w[k+'Meta'])?` / ${fn(w[k+'Meta'],0)}`:''):''}</td>`).join('')}<td>${sleepTot(w)==null?'':fhm(sleepTot(w))}</td><td><button class="ic" data-a="edit-watch" data-id="${esc(w.id)}" aria-label="Editar dia">✎</button><button class="ic" data-a="del-watch" data-id="${esc(w.id)}" aria-label="Excluir dia">×</button></td></tr>`).join('')}</tbody>`:'<tbody><tr><td>Nenhum dia anotado ainda.</td></tr></tbody>';
  $('tWatchMore').textContent=W.length>max?`Mostrando os ${max} dias mais recentes de ${W.length}.`:W.length&&!so?'● = três anéis fechados':'';
  const [k,,un,dg]=WK.find(x=>x[0]===wk)||WK[0],pts=S.watch.filter(w=>wval(w,k)!=null).sort((a,b)=>a.data.localeCompare(b.data));
  const dv=pts.length>1?wval(pts[pts.length-1],k)-wval(pts[0],k):0;
  $('wDelta').textContent=pts.length>1?(k==='sono'?`${dv>0?'+':'−'}${fhm(Math.abs(dv*60))}`:`${dv>0?'+':'−'}${fn(Math.abs(dv),dg)} ${un}`)+` desde ${fd(pts[0].data)}`:'';
  renderSleep();renderHR();renderKcal();
  draw();
}
function drawWBars(svg){
  const W=svg.clientWidth,H=svg.clientHeight;if(!W)return;
  const t=today(),days=Array.from({length:30},(_,i)=>addD(t,i-29)),by=Object.fromEntries(S.watch.map(w=>[w.data,w]));
  const meta=+(sortD(S.watch.filter(w=>has(w.movMeta)))[0]?.movMeta)||0;
  const max=Math.max(100,meta,...days.map(d=>+(by[d]?.mov)||0));
  let st=100;for(const x of[100,200,250,500,1000,2000])if(max/x<=4){st=x;break}
  const top=Math.ceil(max/st)*st,L=40,R=8,T=12,B=42,cw=(W-L-R)/30,bw=Math.max(3,cw*.68),y=v=>T+(H-T-B)*(1-v/top);
  let h='';
  for(let v=0;v<=top;v+=st)h+=`<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L-8}" y="${y(v)+4}" text-anchor="end">${v}</text>`;
  days.forEach((d,i)=>{const w=by[d],x=L+cw*i+(cw-bw)/2;if(!w)return;
    if(has(w.mov))h+=`<rect x="${x}" y="${y(+w.mov)}" width="${bw}" height="${Math.max(0,y(0)-y(+w.mov))}" rx="2" fill="#fa114f" opacity="${closed(w,'mov')?1:.38}"><title>${fdw(d)}: ${fn(w.mov,0)} kcal</title></rect>`;
    h+=`<circle cx="${x+bw/2}" cy="${H-B+12}" r="${Math.min(4,cw/3)}" fill="${closed3(w)?'var(--ok)':'var(--line)'}"/>`;});
  if(meta)h+=`<line x1="${L}" x2="${W-R}" y1="${y(meta)}" y2="${y(meta)}" stroke="var(--ink)" stroke-dasharray="5 4" stroke-width="1.5"/><text x="${L+4}" y="${y(meta)-6}" style="fill:var(--ink);font-weight:600">meta ${fn(meta,0)} kcal</text>`;
  h+=`<text x="${L}" y="${H-4}">${fd(days[0])}</text><text x="${L+cw*14.5}" y="${H-4}" text-anchor="middle">${fd(days[15])}</text><text x="${W-R}" y="${H-4}" text-anchor="end">hoje</text>`;
  svg.innerHTML=h;
}
function renderKcal(){
  const t=today(),W=S.watch,l7=W.filter(w=>w.data>addD(t,-7)),avg=(l,f)=>{const v=l.map(f).filter(x=>x!=null);return v.length?v.reduce((a,b)=>a+b,0)/v.length:null};
  const sum=(l,f)=>{const v=l.map(f).filter(x=>x!=null);return v.length?v.reduce((a,b)=>a+b,0):null};
  const s7=S.sess.filter(x=>x.data>addD(t,-7)&&has(x.kcal)),tk=s7.reduce((a,x)=>a+ +x.kcal,0),act7=sum(l7,w=>has(w.mov)?+w.mov:null);
  const top=W.filter(w=>w.data>addD(t,-30)&&kTot(w)!=null).sort((a,b)=>kTot(b)-kTot(a))[0];
  const k=v=>v==null?'—':fn(v,0);
  $('kFigs').innerHTML=[
    ['Ativas',k(avg(l7,w=>has(w.mov)?+w.mov:null)),'kcal por dia · média 7 dias'],
    ['Em repouso',k(avg(l7,w=>has(w.kcalRep)?+w.kcalRep:null)),'kcal por dia · média 7 dias'],
    ['Total por dia',k(avg(l7,kTot)),'kcal · média 7 dias'],
    ['Total na semana',k(sum(l7,kTot)),'kcal nos últimos 7 dias'],
    ['Em treinos',s7.length?k(tk):'—',s7.length?`kcal em ${s7.length} ${s7.length==1?'treino':'treinos'} · 7 dias${act7?` · ${fn(Math.min(100,tk/act7*100),0)}% das ativas`:''}`:'anote as calorias ao registrar treinos'],
    ['Maior gasto do mês',top?k(kTot(top)):'—',top?`kcal · ${fd(top.data)}`:'']
  ].map(([a,b,c])=>`<div><span>${a}</span><strong>${esc(b)}</strong><small>${esc(c)}</small></div>`).join('');
  const last=sortD(W.filter(w=>has(w.mov)||has(w.kcalRep)))[0];
  $('kInfo').textContent=last?`${fdw(last.data)}: `+[has(last.mov)&&`${fn(last.mov,0)} ativas`,has(last.kcalRep)&&`${fn(last.kcalRep,0)} em repouso`,kTot(last)!=null&&`${fn(kTot(last),0)} no total`].filter(Boolean).join(' · ')+' kcal':'Nenhum dado de calorias ainda.';
}
function drawKcal(svg){
  const W=svg.clientWidth,H=svg.clientHeight;if(!W)return;
  const t=today(),days=Array.from({length:30},(_,i)=>addD(t,i-29)),by=Object.fromEntries(S.watch.map(w=>[w.data,w]));
  const tr=d=>S.sess.filter(x=>x.data===d&&has(x.kcal)).reduce((a,x)=>a+ +x.kcal,0);
  const tots=days.map(d=>{const w=by[d];return w?(+w.kcalRep||0)+(+w.mov||0):0});
  const max=Math.max(...tots);if(!max){svg.innerHTML=`<text x="${W/2}" y="${H/2}" text-anchor="middle">Sem dados de calorias nos últimos 30 dias</text>`;return}
  let st=500;for(const x of[250,500,1000])if(max/x<=5){st=x;break}
  const top=Math.ceil(max/st)*st,L=48,R=8,T=12,B=26,cw=(W-L-R)/30,bw=Math.max(3,cw*.68),y=v=>T+(H-T-B)*(1-v/top);
  let h='';
  for(let v=0;v<=top;v+=st)h+=`<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L-8}" y="${y(v)+4}" text-anchor="end">${fn(v,0)}</text>`;
  days.forEach((d,i)=>{const w=by[d],x=L+cw*i+(cw-bw)/2;if(!w)return;const rp=+w.kcalRep||0,ac=+w.mov||0,tk=tr(d);
    if(rp)h+=`<rect x="${x}" y="${y(rp)}" width="${bw}" height="${Math.max(0,y(0)-y(rp))}" fill="#f4a7b9"><title>${fdw(d)} · em repouso ${fn(rp,0)} kcal</title></rect>`;
    if(ac)h+=`<rect x="${x}" y="${y(rp+ac)}" width="${bw}" height="${Math.max(0,y(rp)-y(rp+ac)-1)}" rx="2" fill="#fa114f"><title>${fdw(d)} · ativas ${fn(ac,0)} kcal${tk?` (${fn(tk,0)} em treinos)`:''}</title></rect>`;
    if(tk&&ac)h+=`<line x1="${x}" x2="${x+bw}" y1="${y(rp+Math.min(tk,ac))}" y2="${y(rp+Math.min(tk,ac))}" stroke="var(--ink)" stroke-width="2.5"/>`;});
  h+=`<text x="${L}" y="${H-6}">${fd(days[0])}</text><text x="${L+cw*15.5}" y="${H-6}" text-anchor="middle">${fd(days[15])}</text><text x="${W-R}" y="${H-6}" text-anchor="end">hoje</text>`;
  svg.innerHTML=h;
}
function renderHR(){
  const t=today(),W=S.watch,win=(k,a,b)=>W.filter(w=>w.data>addD(t,-a)&&w.data<=addD(t,-b)&&has(w[k]));
  const av=l=>(k)=>l.length?l.reduce((a,w)=>a+ +w[k],0)/l.length:null;
  const m7=k=>av(win(k,7,0))(k),p7=k=>av(win(k,35,28))(k);
  const dl=(k,u)=>{const a=m7(k),b=p7(k);return a!=null&&b!=null?` · ${a-b>=0?'+':'−'}${fn(Math.abs(a-b),0)} ${u} em 4 semanas`:''};
  const rec=sortD(W.filter(w=>has(w.recup)))[0];
  const mx=W.filter(w=>w.data>addD(t,-30)&&has(w.fcMax)).sort((a,b)=>b.fcMax-a.fcMax)[0];
  $('hFigs').innerHTML=[
    ['Em repouso',m7('fcr')==null?'—':fn(m7('fcr'),0),`bpm · média 7 dias${dl('fcr','')}`],
    ['Caminhando',m7('fcCam')==null?'—':fn(m7('fcCam'),0),`bpm · média 7 dias${dl('fcCam','')}`],
    ['Variabilidade',m7('vfc')==null?'—':fn(m7('vfc'),0),`ms · média 7 dias${dl('vfc','ms')}`],
    ['Recuperação',rec?fn(rec.recup,0):'—',rec?`bpm em 1 min · ${fd(rec.data)}`:'bpm em 1 min'],
    ['Média do dia',m7('fcMed')==null?'—':fn(m7('fcMed'),0),'bpm · média 7 dias'],
    ['Máxima do mês',mx?fn(mx.fcMax,0):'—',mx?`bpm · ${fd(mx.data)}`:'']
  ].map(([a,b,c])=>`<div><span>${a}</span><strong>${esc(b)}</strong><small>${esc(c)}</small></div>`).join('');
  const ss=S.sess.filter(x=>x.data>addD(t,-30)&&Array.isArray(x.z)),zt=[0,1,2,3,4].map(i=>ss.reduce((a,x)=>a+(+x.z[i]||0),0)),zs=zt.reduce((a,b)=>a+b,0),zm=Math.max(1,...zt);
  $('zSub').textContent=ss.length?`${ss.length} ${ss.length==1?'treino':'treinos'} com zonas nos últimos 30 dias · ${fdur(zs)} no total`:'';
  $('zBars').innerHTML=zs?zt.map((v,i)=>`<div class="m"><span>Zona ${i+1}</span><div class="bar"><i style="width:${v/zm*100}%;background:${ZC[i]}"></i></div><span>${fdur(v)} · ${fn(v/zs*100,0)}%</span></div>`).join(''):'<p class="sub" style="margin:0">Anote os minutos por zona ao registrar um treino para ver a distribuição aqui.</p>';
  const last=sortD(W.filter(w=>has(w.fcMed)||has(w.fcMax)||has(w.fcr)))[0];
  $('hInfo').textContent=last?`${fdw(last.data)}: `+[has(last.fcMin)&&`mínima ${fn(last.fcMin,0)}`,has(last.fcMed)&&`média ${fn(last.fcMed,0)}`,has(last.fcMax)&&`máxima ${fn(last.fcMax,0)}`,has(last.fcr)&&`repouso ${fn(last.fcr,0)}`].filter(Boolean).join(' · ')+' bpm':'Nenhum dado de frequência cardíaca ainda.';
}
function drawHR(svg){
  const W=svg.clientWidth,H=svg.clientHeight;if(!W)return;
  const t=today(),days=Array.from({length:30},(_,i)=>addD(t,i-29)),by=Object.fromEntries(S.watch.map(w=>[w.data,w]));
  const vals=days.flatMap(d=>{const w=by[d];return w?['fcMin','fcMed','fcMax','fcr'].filter(k=>has(w[k])).map(k=>+w[k]):[]});
  if(!vals.length){svg.innerHTML=`<text x="${W/2}" y="${H/2}" text-anchor="middle">Sem dados de frequência cardíaca nos últimos 30 dias</text>`;return}
  const lo=Math.floor((Math.min(...vals)-5)/10)*10,hi=Math.ceil((Math.max(...vals)+5)/10)*10,st=(hi-lo)>100?40:20;
  const L=40,R=8,T=12,B=26,cw=(W-L-R)/30,y=v=>T+(H-T-B)*(1-(v-lo)/(hi-lo)),cx=i=>L+cw*i+cw/2;
  let h='';
  for(let v=Math.ceil(lo/st)*st;v<=hi;v+=st)h+=`<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L-8}" y="${y(v)+4}" text-anchor="end">${v}</text>`;
  const bw=Math.max(4,Math.min(12,cw*.5));
  days.forEach((d,i)=>{const w=by[d];if(!w)return;
    if(has(w.fcMin)&&has(w.fcMax))h+=`<rect x="${cx(i)-bw/2}" y="${y(+w.fcMax)}" width="${bw}" height="${Math.max(2,y(+w.fcMin)-y(+w.fcMax))}" rx="${bw/2}" fill="#ff375f" opacity=".3"><title>${fdw(d)}: ${fn(w.fcMin,0)}–${fn(w.fcMax,0)} bpm</title></rect>`;
    if(has(w.fcMed))h+=`<circle cx="${cx(i)}" cy="${y(+w.fcMed)}" r="${Math.min(4.5,bw/2+1)}" fill="#ff375f"><title>${fdw(d)}: média ${fn(w.fcMed,0)} bpm</title></circle>`;});
  const rp=days.map((d,i)=>[i,by[d]]).filter(([,w])=>w&&has(w.fcr));
  if(rp.length)h+=`<path d="${rp.map(([i,w],j)=>`${j?'L':'M'}${cx(i)},${y(+w.fcr)}`).join('')}" fill="none" stroke="var(--acc)" stroke-width="2.5" stroke-linejoin="round"/>`;
  h+=`<text x="${cx(0)}" y="${H-6}" text-anchor="start">${fd(days[0])}</text><text x="${cx(15)}" y="${H-6}" text-anchor="middle">${fd(days[15])}</text><text x="${W-R}" y="${H-6}" text-anchor="end">hoje</text>`;
  svg.innerHTML=h;
}
function renderSleep(){
  const t=today(),N=S.watch.filter(w=>sleepTot(w)!=null),n7=N.filter(w=>w.data>addD(t,-7)),n30=N.filter(w=>w.data>addD(t,-30));
  const avg=(l,f)=>{const v=l.map(f).filter(x=>x!=null&&!isNaN(x));return v.length?v.reduce((a,b)=>a+b,0)/v.length:null};
  const clock=(l,k)=>{const v=l.map(w=>parseTime(w[k])).filter(Boolean).map(x=>{const[h,m]=x.split(':').map(Number);let v=h*60+m;if(k==='deitar'&&v<12*60)v+=1440;return v});return v.length?hm(Math.round(v.reduce((a,b)=>a+b,0)/v.length)%1440):'—'};
  const st=n30.filter(w=>has(w.profundo)||has(w.rem));
  const pct=k=>{const a=avg(st,w=>has(w[k])?w[k]/sleepTot(w)*100:null);return a==null?'—':fn(a,0)+'%'};
  const meta=sortD(N.filter(w=>has(w.sonoMeta)))[0]?.sonoMeta;
  $('sFigs').innerHTML=[
    ['Sono médio',fhm(avg(n7,sleepTot)),n7.length?`últimas ${n7.length} noites${meta?` · meta ${fhm(meta)}`:''}`:'sem noites na última semana'],
    ['Média do mês',fhm(avg(n30,sleepTot)),n30.length?`${n30.length} noites`:''],
    ['Hora de dormir',clock(n30,'deitar'),'média de 30 dias'],
    ['Hora de acordar',clock(n30,'acordar'),'média de 30 dias'],
    ['Sono profundo',pct('profundo'),'do tempo dormido'],
    ['Sono REM',pct('rem'),'do tempo dormido']
  ].map(([a,b,c])=>`<div><span>${a}</span><strong>${esc(b)}</strong><small>${esc(c)}</small></div>`).join('');
  $('sKey').innerHTML=STAGES.map(([,n,c])=>`<span><i style="background:${c}"></i>${n}</span>`).join('');
  const last=sortD(N)[0];
  $('sInfo').textContent=last?`Última noite (${fd(last.data)}): ${fhm(sleepTot(last))} dormindo`+(STAGES.some(([k])=>has(last[k]))?' — '+STAGES.filter(([k])=>has(last[k])).map(([k,n])=>`${n} ${fhm(last[k])}`).join(', '):''):'Nenhuma noite anotada ainda. Use “Anotar dia” ou importe um CSV.';
}
function drawSleep(svg){
  const W=svg.clientWidth,H=svg.clientHeight;if(!W)return;
  const t=today(),days=Array.from({length:14},(_,i)=>addD(t,i-13)),by=Object.fromEntries(S.watch.map(w=>[w.data,w]));
  const meta=+(sortD(S.watch.filter(w=>has(w.sonoMeta)))[0]?.sonoMeta)||0;
  const tot=w=>{if(!w)return 0;const st=STAGES.reduce((a,[k])=>a+(+w[k]||0),0);return Math.max(st,(sleepTot(w)||0)+(+w.acordado||0))};
  const top=Math.max(8*60,meta,...days.map(d=>tot(by[d])));const tp=Math.ceil(top/120)*120;
  const L=40,R=8,T=12,B=26,cw=(W-L-R)/14,bw=Math.min(36,cw*.66),y=v=>T+(H-T-B)*(1-v/tp);
  let h='';
  for(let v=0;v<=tp;v+=120)h+=`<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L-8}" y="${y(v)+4}" text-anchor="end">${v/60}h</text>`;
  days.forEach((d,i)=>{const w=by[d],x=L+cw*i+(cw-bw)/2;
    if(w&&sleepTot(w)!=null){let acc=0;const hasSt=STAGES.some(([k])=>k!=='acordado'&&has(w[k]));
      const parts=hasSt?STAGES.filter(([k])=>has(w[k])).map(([k,n,c])=>[+w[k],c,n]):[[sleepTot(w),'#5e5ce6','Sono'],...(has(w.acordado)?[[+w.acordado,'#ff8a5c','Acordado']]:[])];
      for(const[v,c,n]of parts){const y1=y(acc+v),y0=y(acc);h+=`<rect x="${x}" y="${y1}" width="${bw}" height="${Math.max(0,y0-y1-1)}" rx="2" fill="${c}"><title>${fdw(d)} · ${n}: ${fhm(v)}</title></rect>`;acc+=v}}
    if(cw>=30||i%2==1)h+=`<text x="${x+bw/2}" y="${H-6}" text-anchor="middle">${i===13?'hoje':pd(d).getDate()}</text>`;});
  if(meta)h+=`<line x1="${L}" x2="${W-R}" y1="${y(meta)}" y2="${y(meta)}" stroke="var(--ink)" stroke-dasharray="5 4" stroke-width="1.5"/><text x="${L+4}" y="${y(meta)-6}" style="fill:var(--ink);font-weight:600">meta ${fhm(meta)}</text>`;
  svg.innerHTML=h;
}
// Já houve importação do Watch (neste aparelho ou em outro, pela sincronização)?
const jaImportou=()=>[...S.watch,...S.med,...S.sess,...(S.sessoesWatch||[])].some(x=>x&&!isEx(x)&&(x.imp||x.aw||String(x.id).startsWith('ws-')));
function renderWatchTreinos(){
  const t=today(),W=S.watch,p7=W.filter(w=>w.data>addD(t,-7)&&has(w.passos)),avg=p7.length?p7.reduce((a,w)=>a+ +w.passos,0)/p7.length:null;
  const s7=S.sess.filter(x=>x.data>addD(t,-7)),k7=s7.filter(x=>has(x.kcal)),f7=s7.filter(x=>has(x.fc)),tk=k7.reduce((a,x)=>a+ +x.kcal,0);
  $('wtFigs').innerHTML=[
    ['Passos por dia',avg==null?'—':fn(avg,0),p7.length?`média de ${plural(p7.length,'dia','dias')} na semana`:'sem passos nos últimos 7 dias'],
    ['Kcal em treinos',k7.length?fn(tk,0):'—',k7.length?`em ${plural(k7.length,'treino','treinos')} · 7 dias`:'nenhum treino com kcal em 7 dias'],
    ['Por treino',k7.length?fn(tk/k7.length,0):'—',k7.length?'kcal em média · 7 dias':''],
    ['FC média nos treinos',f7.length?fn(f7.reduce((a,x)=>a+ +x.fc,0)/f7.length,0):'—',f7.length?`bpm · ${plural(f7.length,'treino','treinos')} em 7 dias`:'anote a FC ao registrar o treino']
  ].map(([a,b,c])=>`<div><span>${a}</span><strong>${esc(b)}</strong><small>${esc(c)}</small></div>`).join('');
  const cv=Importa.diasParaConverter(S);
  $('wtConv').innerHTML=cv.length?`<div class="ipav" role="note"><b>${plural(cv.length,'dia tem','dias têm')} kcal ativas importadas como movimento do dia</b><p style="margin:4px 0 8px">São de antes desta opção. Dá para convertê-las em kcal de treino: você confere e escolhe o treino de cada dia antes de salvar.</p><button class="sm" data-a="w-conv">Converter em kcal de treino</button></div>`:'';
  const soltas=(S.sessoesWatch||[]).filter(x=>x&&!isEx(x)&&!S.sess.some(s=>s.ws===x.id)).sort((a,b)=>(b.data+(b.ini||'')).localeCompare(a.data+(a.ini||'')));
  $('wtSoltas').innerHTML=soltas.length?`<h3>Sessões do Watch sem treino</h3><p class="sub" style="margin:0 0 8px;font-size:14px">Escolha o treino (ou crie um) e toque em Associar. As kcal entram só se as do treino estiverem vazias.</p><div class="wsl">${soltas.map(x=>{const tr=Importa.treinosDoDia(S,x.data);
    return `<div><b>${fdw(x.data)} · ${x.dia?'dia inteiro':esc(x.ini)+'–'+esc(x.fim)}</b><span>${fn(x.kcal,0)} kcal</span><select data-wsl="${esc(x.id)}" aria-label="Treino para a sessão de ${esc(fd(x.data))}">${tr.length?`<optgroup label="Treinos deste dia">${tr.map(o=>opt('t:'+o.id,`${modOf(o.mod).nome}${o.ini?' '+o.ini:''}${o.dur?' · '+fdur(+o.dur):''}`)).join('')}</optgroup>`:''}<optgroup label="Criar treino">${S.mods.filter(m=>!isEx(m)).map(m=>opt('c:'+m.id,`Criar treino de ${m.nome}`)).join('')}</optgroup></select><button class="sm" data-a="ws-assoc" data-id="${esc(x.id)}">Associar</button><button class="ic" data-a="ws-del" data-id="${esc(x.id)}" aria-label="Descartar sessão">×</button></div>`}).join('')}</div>`:'';
  const tr=sortD(S.sess.filter(x=>x.data>addD(t,-14)));
  $('wtLista').innerHTML=tr.length?tr.map(s=>{const m=modOf(s.mod);return `<div><span class="wtd">${fdw(s.data)}${s.ini?' · '+esc(s.ini):''}</span><span class="chip" style="background:${esc(m.cor)}22"><i class="dot" style="background:${esc(m.cor)}"></i>${esc(m.nome)}</span>${exTag(s)}<span class="wtv">${has(s.kcal)?`<b>${fn(s.kcal,0)}</b> kcal${s.ws&&s.imp&&s.imp.kcalWs===s.ws?' <span class="awtag" title="Kcal da sessão do Watch">Watch</span>':''}`:'kcal —'} · ${has(s.fc)?`FC <b>${fn(s.fc,0)}</b>${has(s.fcMax)?`/${fn(s.fcMax,0)}`:''} bpm`:'FC —'} · ${fdur(+s.dur)}</span></div>`}).join(''):'<p class="sub">Nenhum treino nos últimos 14 dias.</p>';
}
function drawWLine(svg){
  const [k,n,un]=WK.find(x=>x[0]===wkAtual())||WK[0];
  lineChart(svg,S.watch.filter(w=>wval(w,k)!=null).map(w=>({t:pd(w.data).getTime(),v:wval(w,k),d:w.data})).sort((a,b)=>a.t-b.t),un,null,`Sem dados de ${n.toLowerCase()} ainda`);
}
/* ---------- dieta (cálculos em dieta.js) ---------- */
// Cada aparelho soma a água na própria chave do dia; o total é a soma dos aparelhos.
const APARELHO=(()=>{try{let v=localStorage.getItem('diario-treinos.aparelho');if(!v){v='a'+uid();localStorage.setItem('diario-treinos.aparelho',v)}return v}catch(e){return 'este'}})();
const DF=()=>Dieta.fonte(S);
const agoraHM=()=>{const d=new Date();return `${pad(d.getHours())}:${pad(d.getMinutes())}`};
const gtxt=g=>fn(g,1)+' g';
const litros=ml=>fn(ml/1000,2)+' L';
function diaReg(data){if(!Array.isArray(S.dieta))S.dieta=[];let d=S.dieta.find(x=>!isEx(x)&&x.data===data);if(!d){d={id:Dados.did(data),data};S.dieta.push(d)}return d}
function setCfg(id,o){if(!Array.isArray(S.dietaCfg))S.dietaCfg=[];const i=S.dietaCfg.findIndex(x=>x.id===id),n={...(i>=0?S.dietaCfg[i]:{}),...o,id};if(i>=0)S.dietaCfg[i]=n;else S.dietaCfg.push(n)}
function lancar(g,nome,fav,data){if(!Array.isArray(S.refeicoes))S.refeicoes=[];const r={id:uid(),data:data||today(),hora:agoraHM(),g,nome:nome||''};if(fav)r.fav=fav;S.refeicoes.push(r);return r}
const supsAtivos=()=>(S.suplementos||[]).filter(x=>x&&!isEx(x));
function renderDietaCard(){
  const t=today(),F=DF(),p=Dieta.proteina(F,t),m=Dieta.meta(S),d=Dieta.diaDe(F,t)||{},favs=Dieta.favoritos(S),sups=supsAtivos(),pl=Dieta.plano(S);
  $('dietaCard').innerHTML=`<div class="dtop"><h2>Dieta de hoje</h2><div class="row" style="gap:6px">${pl?'<button class="sm ghost" data-a="d-plano">Ver meu plano</button>':''}<button class="sm dtog" data-a="d-plantao" aria-pressed="${!!d.plantao}">${d.plantao?'✓ ':''}Plantão</button></div></div>
  <p class="dprot">${p==null?'<b>—</b> nenhuma refeição lançada hoje':`<b>${fn(p,0)}</b>${m?`de ${fn(m,0)} g`:'g'} de proteína`}${m?'':` · <button class="lnk" data-a="d-meta">definir meta</button>`}</p>
  ${m?`<div class="dbar" role="progressbar" aria-label="Proteína de hoje" aria-valuemin="0" aria-valuemax="${m}" aria-valuenow="${p||0}"><i style="width:${Math.min(100,(p||0)/m*100)}%"></i></div>`:''}
  <div class="dfr"><button class="add" data-a="d-prot">+ proteína</button>${favs.length?`<div class="dfav" aria-label="Favoritos: um toque lança uma porção">${favs.map(f=>`<button data-a="d-fav" data-id="${esc(f.id)}">${esc(f.nome)} <span>${gtxt(f.g)}</span></button>`).join('')}</div>`:''}</div>
  <div class="dseg" role="group" aria-label="Aderência de hoje">${Object.entries(Dieta.ADER).map(([k,l])=>`<button data-a="d-ader" data-v="${k}" aria-pressed="${d.ader===k}">${l}</button>`).join('')}</div>
  ${sups.length?`<div class="dfav" role="group" aria-label="Suplementos de hoje">${sups.map(x=>{const on=!!(d.sup&&d.sup[x.id]);return `<button data-a="d-sup" data-id="${esc(x.id)}" aria-pressed="${on}">${on?'✓ ':''}${esc(x.nome)}</button>`}).join('')}</div>`:''}
  ${Dieta.aguaOn(S)?`<div class="row dagua"><span>Água <b>${litros(Dieta.agua(d))}</b></span><button class="sm ghost" data-a="d-agua" data-ml="300">+300 ml</button><button class="sm ghost" data-a="d-agua" data-ml="500">+500 ml</button></div>`:''}
  <p class="dmore"><a href="#dieta">Histórico e médias</a>${favs.length?'':' · <button class="lnk" data-a="d-new-fav">Criar favorito</button>'}</p>`;
}
let dDiasN=30;
function renderDieta(){
  const t=today(),F=DF(),m=Dieta.meta(S),m7=Dieta.media(F,t,7),m30=Dieta.media(F,t,30),nm=Dieta.naMeta(F,t,30,m);
  const ex=[...F.refeicoes,...F.dieta].some(isEx),f=(a,b,c)=>`<div><span>${a}</span><strong>${esc(b)}</strong><small>${esc(c)}</small></div>`;
  const mt=x=>x.media==null?['—','sem dados']:[fn(x.media,0),`g/dia, em ${plural(x.dias,'dia','dias')} com registro`];
  $('dFigs').innerHTML=[f('Proteína média, 7 dias',...mt(m7)),f('Proteína média, 30 dias',...mt(m30)),
    f('Dias na meta, 30 dias',m&&nm.dias?String(nm.bateu):'—',!m?'defina a meta':nm.dias?`de ${plural(nm.dias,'dia','dias')} com registro`:'sem dados'),
    f('Meta de proteína',m?fn(m,0):'—',m?'g/dia':'não definida')].join('');
  const notas=[];
  if(m7.pouco||m30.pouco)notas.unshift(m30.dias<Dieta.POUCO?`Poucos dados: só ${plural(m30.dias,'dia','dias')} com registro nos últimos 30. As médias ainda dizem pouco.`:`Poucos dados nos últimos 7 dias (${plural(m7.dias,'dia','dias')} com registro): a média de 7 dias ainda diz pouco.`);
  if(ex)notas.push('Você está vendo dados de exemplo; eles somem quando você lança a primeira refeição.');
  $('dNote').textContent=notas.join(' ');
  const A=Dieta.aderencia(F,t,30),row=(n,g)=>`<tr><td>${n}</td>${g.n?['plano','meio','fora'].map(k=>`<td>${g[k]}</td>`).join('')+`<td>${g.n}${g.pouco?' <span class="sub">(poucos dados)</span>':''}</td>`:'<td colspan="4">sem dados</td>'}</tr>`;
  $('dAder').innerHTML=`<table class="dt stack"><thead><tr><th>Dia</th><th>No plano</th><th>Mais ou menos</th><th>Fora</th><th>Dias marcados</th></tr></thead><tbody>${row('Plantão',A.plantao)}${row('Folga',A.folga)}</tbody></table>
  <p class="sub" style="font-size:14px">Contam só os dias com aderência marcada. Dia sem “Plantão” conta como folga.</p>`;
  const W=Dieta.semanas(F,t,8,Calc.weights(medForCalc()));
  $('dSem').innerHTML=`<table class="dt stack"><thead><tr><th>Semana</th><th>Proteína média</th><th>No plano</th><th>Peso médio</th></tr></thead><tbody>${W.map(w=>`<tr><td>${fd(w.ini)}${w.ini===wkStart(t)?' (atual)':''}</td><td>${w.prot.media==null?'sem dados':`${fn(w.prot.media,0)} g <span class="sub">(${plural(w.prot.dias,'dia','dias')})</span>`}</td><td>${w.ader.n?`${w.ader.plano} de ${w.ader.n}`:'sem dados'}</td><td>${w.peso.media==null?'sem dados':fn(w.peso.media,1)+' kg'}</td></tr>`).join('')}</tbody></table>`;
  const sn=id=>{const x=(S.suplementos||[]).find(y=>y.id===id);return x?x.nome:null};
  let h='';
  for(let i=0;i<dDiasN;i++){const d=addD(t,-i),p=Dieta.proteina(F,d),ms=Dieta.refeicoesDe(F,d),r=Dieta.diaDe(F,d)||{},sp=Object.keys(r.sup||{}).filter(k=>r.sup[k]).map(sn).filter(Boolean),ag=Dieta.agua(r);
    const info=[p==null?'proteína: sem dados':`${fn(p,0)} g de proteína (${plural(ms.length,'refeição','refeições')})`,r.ader&&Dieta.ADER[r.ader],sp.length&&'suplementos: '+sp.join(', '),ag&&'água '+litros(ag)].filter(Boolean).join(' · ');
    h+=`<div><div class="dd"><b>${d===t?'Hoje':fdw(d)}</b>${r.plantao?'<span class="dchip">plantão</span>':''}${ms.some(isEx)||isEx(r)?'<span class="exchip">exemplo</span>':''}<p class="sub">${esc(info)}</p></div><button class="sm ghost" data-a="d-dia" data-d="${d}">Editar</button></div>`}
  $('dDias').innerHTML=h+`<p><button class="ghost" data-a="d-mais">Mostrar mais 30 dias</button></p>`;
}
function renderDietaAjustes(){
  const m=Dieta.meta(S),favs=Dieta.favoritos(S),sups=supsAtivos();
  $('dAjMeta').innerHTML=`<div class="row" style="justify-content:space-between"><span>Meta de proteína: <b>${m?fn(m,0)+' g/dia':'não definida'}</b></span><button class="sm ghost" data-a="d-meta">${m?'Mudar':'Definir'}</button></div>`;
  $('dFavList').innerHTML=favs.length?favs.map(f=>`<div class="m"><b>${esc(f.nome)}</b><span>${gtxt(f.g)} · ${plural(f.usos,'uso','usos')}</span><button class="ic" data-a="d-edit-fav" data-id="${esc(f.id)}" aria-label="Editar ${esc(f.nome)}">✎</button><button class="ic" data-a="d-del-fav" data-id="${esc(f.id)}" aria-label="Excluir ${esc(f.nome)}">×</button></div>`).join(''):'<p class="sub">Nenhum favorito ainda.</p>';
  $('dSupList').innerHTML=sups.length?sups.map(x=>`<div class="m"><b>${esc(x.nome)}</b><span></span><button class="ic" data-a="d-edit-sup" data-id="${esc(x.id)}" aria-label="Editar ${esc(x.nome)}">✎</button><button class="ic" data-a="d-del-sup" data-id="${esc(x.id)}" aria-label="Excluir ${esc(x.nome)}">×</button></div>`).join(''):'<p class="sub">Nenhum suplemento na lista.</p>';
  $('dAguaOn').checked=Dieta.aguaOn(S);
  if(document.activeElement!==$('dPlanoTxt'))$('dPlanoTxt').value=String((Dieta.cfg(S,'plano')||{}).texto||'');
}
function toggleDia(fn2,msg){const before=snap(),d=diaReg(today());fn2(d);save();render();toast(msg(d),before)}
$('dAguaOn').addEventListener('change',e=>{const before=snap();setCfg('agua',{on:e.target.checked});save();render();toast(e.target.checked?'Água aparece no Início':'Água escondida do Início',before)});

/* ---------- ajustes gerais sincronizados (lista "ajustes", itens de id fixo) ---------- */
const ajuste=id=>(S.ajustes||[]).find(x=>x&&x.id===id&&!isEx(x))||{};
function setAjuste(id,o){S.ajustes=Array.isArray(S.ajustes)?S.ajustes:[];const i=S.ajustes.findIndex(x=>x&&x.id===id),n={...(i>=0?S.ajustes[i]:{}),id,...o};if(i>=0)S.ajustes[i]=n;else S.ajustes.push(n)}
const soTreinos=()=>!!ajuste('watchTreinos').on;
$('wSoTreinos').addEventListener('change',e=>{const before=snap();setAjuste('watchTreinos',{on:e.target.checked});save();render();
  toast(e.target.checked?'Watch só nos treinos: kcal ativas viram kcal de treino':'Watch completo de novo: anéis, sono e o resto voltaram',before)});
function renderWatchAjustes(){
  $('wSoTreinos').checked=soTreinos();
  const cv=Importa.diasParaConverter(S);
  $('wConvAj').innerHTML=soTreinos()&&cv.length?`<p class="sub" style="margin:10px 0 6px">${plural(cv.length,'dia tem','dias têm')} kcal ativas importadas como movimento do dia, de antes desta opção.</p><button class="sm ghost" data-a="w-conv">Converter em kcal de treino</button>`:'';
}

/* ---------- importação do Apple Watch (texto do Atalhos ou CSV; regras em importa.js) ---------- */
let impR=null,impEsc={},impSubN=0;
const lerWatch=t=>Importa.ler(t,today(),{soTreinos:soTreinos()});
const impCtx=()=>({hoje:today(),agora:new Date().toISOString(),uid,cores:COLORS});
function startPrev(R){impR=R;impEsc={};impSubN=0;open('wprev')}
const wsEsc=v=>v.startsWith('t:')?{tipo:'treino',id:v.slice(2)}:v.startsWith('c:')?{tipo:'criar',mod:v.slice(2)}:{tipo:'guardar'};
async function colarWatch(){
  let t='',falhou=false;
  try{t=await navigator.clipboard.readText()}catch(e){falhou=true}
  if(t&&t.trim()){const R=lerWatch(t);if(!R.erro)return startPrev(R);
    open('wimp');$('wTxt').value=t;$('fErr').textContent='O que está copiado não parece o texto do atalho. '+R.erro;return}
  open('wimp');$('fErr').textContent=falhou||!navigator.clipboard?'Não deu para ler a área de transferência aqui. Toque e segure na caixa abaixo e escolha Colar.':'Não há texto copiado. Rode o atalho e toque de novo em Colar do Watch, ou cole abaixo.';
  $('wTxt').focus();
}
const AJUDA=`<h2 style="margin:0" tabindex="-1" autofocus>Atalho do iPhone para o Apple Watch</h2>
<div class="help">
<p>O atalho lê os <b>últimos 7 dias</b> do app Saúde e copia um texto. Depois, aqui, você toca em <b>Colar do Watch</b>, confere a prévia e salva. Comece pela versão mínima (peso, passos e kcal ativas); os treinos ficam para depois.</p>
<p class="hnote">Confirmei em português os nomes <b>Buscar Amostras de Saúde</b>, <b>Repetir com Cada</b> e <b>Repetir Item</b>. Os outros nomes (inclusive <b>Arredondar Número</b>) podem variar um pouco: entre parênteses está o nome em inglês, que também funciona na busca de ações.</p>
<h3>1. Versão mínima</h3>
<ol>
<li>Abra o app <b>Atalhos</b>, toque em <b>+</b> e dê o nome <b>Diário: Watch</b>.</li>
<li>Busque e adicione <b>Buscar Amostras de Saúde</b>. Toque no tipo, em azul, e escolha <b>Passos</b>.</li>
<li>Deixe o filtro <b>Data de Início está nos últimos 7 dias</b> (Start Date is in the last 7 days).</li>
<li>Toque em <b>Mostrar Mais</b> (Show More) e escolha <b>Agrupar por: Dia</b> (Group By: Day). Deixe <b>Preencher Ausentes</b> (Fill Missing) e <b>Limite</b> (Limit) desligados. Se houver o filtro <b>Fonte</b> (Source), escolha o seu Apple Watch.</li>
<li>Adicione <b>Repetir com Cada</b>. Dentro dele, adicione <b>Texto</b> e monte <code>passos;</code> + <b>Repetir Item</b> → <b>Data de Início</b> + <code>;</code> + <b>Repetir Item</b> → <b>Valor</b> (Value). Para escolher a propriedade, toque na variável depois de inserir.</li>
<li>Ainda dentro do Repetir, adicione <b>Adicionar à Variável</b> (Add to Variable) com o Texto, numa variável chamada <b>Linhas</b>.</li>
<li>Abaixo do <b>Fim da Repetição</b>, repita os passos 2 a 6 com <b>Energia Ativa</b> (Active Energy) e o texto <code>ativas;</code>. <b>Arredonde antes do Texto:</b> dentro do Repetir, adicione <b>Arredondar Número</b> (Round Number) com <b>Repetir Item</b> → <b>Valor</b>, para <b>Unidades</b> (Ones Place), e use <b>Número Arredondado</b> (Rounded Number) no Texto, no lugar de Valor. Arredonde só com Agrupar por Dia ligado; sem agrupar, deixe as casas decimais e o app soma e arredonda no fim.</li>
<li>Repita mais uma vez com <b>Peso</b> e o texto <code>peso;</code>, <b>sem agrupar por dia</b>: o app fica com a última pesagem do dia.</li>
<li>No fim, adicione <b>Combinar Texto</b> (Combine Text) com <b>Linhas</b> e separador <b>Nova Linha</b>. Depois, <b>Copiar para a Área de Transferência</b> (Copy to Clipboard).</li>
<li>Rode o atalho e permita o acesso ao Saúde. Se negou sem querer: app Saúde → sua foto → <b>Apps</b> → <b>Atalhos</b>.</li>
<li>Abra este app e toque em <b>Colar do Watch</b>. Se aparecer o balão <b>Colar</b>, toque nele. Confira a prévia e toque em <b>Salvar</b>.</li>
</ol>
<p>Não precisa formatar a data: o app entende 2026-12-18, 18/12/2026 e “18 de dez. de 2026”. Vírgula ou ponto decimal, tanto faz.</p>
<p>Por que arredondar as calorias: nelas a vírgula é sempre decimal, mas “1.702” pode ser 1.702 kcal ou 1,7 kcal. O app decide pelo resto do texto e avisa na prévia; com as calorias arredondadas, a dúvida não aparece.</p>
<p class="hnote">Fontes dizem que, se não houver nenhuma pesagem nos 7 dias, a busca mostra “Nenhuma Amostra Encontrada” e o atalho para antes de copiar. Não confirmei como contornar. Se acontecer, tire o bloco do peso ou faça um atalho só para ele.</p>
<h3>2. Mais dados do dia (opcional)</h3>
<p>Blocos iguais, antes do Combinar Texto: <b>Energia em Repouso</b> → <code>repouso;</code> (agrupar por dia e arredondar, como as kcal ativas); <b>Frequência Cardíaca em Repouso</b> → <code>fcr;</code> e <b>Percentual de Gordura Corporal</b> → <code>gordura;</code> (sem agrupar).</p>
<h3>3. Treinos</h3>
<p>Uma linha por treino: <code>treino;início;tipo;duração em min;kcal;km;FC média;FC máxima</code>.</p>
<p class="hnote">Não consegui confirmar uma ação nativa do Atalhos que liste os treinos na versão atual do iOS (as fontes divergem).</p>
<p>Opções: exportar o CSV de treinos do app <b>Health Auto Export</b> e escolher o arquivo aqui; usar uma ação de treinos de apps como <b>Actions</b> ou <b>Toolbox Pro</b>, com o mesmo formato (não testei); ou registrar à mão. Arredonde também as kcal do treino. Duração em segundos? Escreva “s” depois do número.</p>
<p>Na primeira vez que um tipo aparece, a prévia pergunta qual modalidade ele é (força tradicional e funcional → Musculação; Cross training e HIIT → CrossFit). A escolha fica guardada e sincroniza. Dá para mudar em Ajustes.</p>
<h3>Watch só nos treinos</h3>
<p>Se você usa o Watch só para treinar, ligue <b>Ajustes → Apple Watch → Uso o Watch só nos treinos</b>. No bloco das kcal ativas, use <b>Agrupar por: Hora</b> e, se existir, o filtro <b>Fonte</b> = seu Apple Watch. Não precisa arredondar.</p>
<p>Horas seguidas viram uma sessão de treino; 2 horas ou mais sem dados separam duas sessões; menos de 30 kcal é ignorado. Na prévia, você confere para qual treino do dia vai cada sessão, ou cria um treino, ou guarda para associar depois. Só as kcal vazias do treino são preenchidas, e reimportar não soma de novo.</p>
<h3>Soma dupla do iPhone e do Watch</h3>
<p>Os dois contam passos e kcal ativas ao mesmo tempo. O app Saúde mostra o total sem duplicar, mas, segundo um guia que encontrei (não confirmado pela Apple), <b>Agrupar por Dia</b> soma todas as fontes. Para evitar:</p>
<ul>
<li>Use o filtro <b>Fonte</b> = seu Apple Watch, se existir no seu iPhone.</li>
<li>Compare um dia da prévia com o app Saúde. Se for bem maior, é soma dupla.</li>
<li>Use Agrupar por Dia. Linhas do mesmo dia são somadas, e a prévia avisa.</li>
<li>O app avisa acima de 40.000 passos ou 3.000 kcal ativas.</li>
<li>As kcal dos treinos já estão nas kcal ativas do dia: o app não soma as duas.</li>
</ul>
<h3>O que acontece ao importar</h3>
<p>Reimportar não duplica, nem entre iPhone e iPad. Hoje é parcial: importe de novo e os números de hoje são atualizados. O que você digitou nunca é trocado; se o peso for diferente do anotado, fica o seu e a prévia avisa. O guia completo está no arquivo ATALHO.md do projeto.</p>
</div>`;
const IST={novo:'novo',atualizado:'atualiza',igual:'já estava',juntado:'junta ao seu',ignorado:'não importa'};
const ICAMPO={passos:'passos',mov:'kcal ativas',kcalRep:'kcal em repouso',fcr:'FC em repouso',peso:'peso',gordura:'% de gordura'};
function renderPrev(){
  const T=JSON.parse(JSON.stringify(S)),rel=Importa.aplicar(T,impR,impEsc,impCtx()),n=rel.n,R=impR;
  const tag=st=>`<span class="ipst ${esc(st)}">${IST[st]||esc(st)}</span>`;
  const v=(x,dg=0,u='')=>x==null||x===''?'—':fn(x,dg)+u;
  const mN=id=>id===''?'não importar':((T.mods.find(m=>m.id===id)||{}).nome||'—');
  const SW=rel.sessoes||[];
  const parts=[rel.dias.length&&plural(rel.dias.length,'dia do Watch','dias do Watch'),rel.pesos.length&&plural(rel.pesos.length,'pesagem','pesagens'),rel.treinos.length&&plural(rel.treinos.length,'treino','treinos'),SW.length&&plural(SW.length,'sessão de treino','sessões de treino')].filter(Boolean);
  let h=`<p class="sub" style="margin:0">${R.conv?`Converter em kcal de treino: ${plural(SW.length,'dia','dias')} com kcal ativas importadas como movimento do dia`:`${R.fonte==='csv'?'Arquivo CSV':'Texto do atalho'}: ${parts.join(', ')||'nada para importar'}`}. Nada foi salvo ainda.</p>
  <div class="ipsum"><span><b>${n.novos}</b> ${n.novos==1?'novo':'novos'}</span><span><b>${n.atualizados}</b> ${n.atualizados==1?'atualizado':'atualizados'}</span><span><b>${n.iguais}</b> sem mudança</span></div>`;
  const novos=rel.tipos.filter(t=>!t.conhecido);
  if(novos.length)h+=`<fieldset class="ipq"><legend>Primeira vez: qual modalidade é cada tipo de treino?</legend>${novos.map(t=>{const c=impEsc.mapa&&impEsc.mapa[t.id]!==undefined?impEsc.mapa[t.id]:t.escolha;
    return `<label>${esc(t.texto)}${Dados.normName(t.texto)!==Dados.normName(t.nome)?` <span class="sub">(${esc(t.nome)})</span>`:''}<select data-tipo="${esc(t.id)}">${S.mods.filter(m=>!isEx(m)).map(m=>opt(m.id,m.nome,m.id===c)).join('')}${S.mods.some(m=>Dados.normName(m.nome)===Dados.normName(t.nome))?'':opt('novo',`Criar a modalidade “${t.nome}”`,c==='novo')}${opt('','Não importar este tipo',c==='')}</select></label>`}).join('')}
    <p class="sub" style="margin:0">A escolha fica guardada e vai para o outro aparelho. Dá para mudar em Ajustes.</p></fieldset>`;
  if(rel.dias.length){
    const outros=[...new Set(rel.dias.flatMap(d=>Object.keys(d.vals)).filter(k=>!['passos','mov','kcalRep','fcr'].includes(k)))].length;
    const linha=(vs)=>vs.filter(Boolean).join(' · ')||'—';
    h+=`<h3>Dias do Apple Watch</h3><div class="iptr">${rel.dias.map(d=>`<div><div class="row" style="justify-content:space-between;gap:6px"><b>${fdw(d.data)}${d.parcial?' <span class="sub">(hoje, parcial)</span>':''}</b>${tag(d.status)}</div>
    <div class="sub" style="margin:2px 0 0">${linha([d.vals.passos!=null&&fn(d.vals.passos,0)+' passos',d.vals.mov!=null&&fn(d.vals.mov,0)+' kcal ativas',d.vals.kcalRep!=null&&fn(d.vals.kcalRep,0)+' kcal em repouso',d.vals.fcr!=null&&'FC em repouso '+fn(d.vals.fcr,0)])}</div>
    ${d.mant.length?`<span class="ipw">${d.mant.map(x=>`fica o seu: ${ICAMPO[x.campo]||x.campo} ${fn(x.seu,1)}`).join('; ')}</span>`:''}</div>`).join('')}</div>
    ${outros?`<p class="sub" style="margin:4px 0 0">Mais ${outros} ${outros==1?'campo':'campos'} do CSV (sono, coração, metas…) entram nos mesmos dias.</p>`:''}`;
    if(rel.dias.some(d=>d.parcial))h+=`<p class="sub" style="margin:4px 0 0">Hoje ainda não acabou: importe de novo mais tarde e os números de hoje são atualizados, sem duplicar.</p>`;
  }
  const subN=rel.dias.reduce((a,d)=>a+d.mant.length,0);if(!impEsc.substituir)impSubN=subN;
  if(impSubN)h+=`<label class="chk"><input type="checkbox" id="ipSub"${impEsc.substituir?' checked':''}><span>Trocar também ${plural(impSubN,'valor','valores')} do Watch que já estava${impSubN==1?'':'m'} anotado${impSubN==1?'':'s'} (por você ou por uma importação antiga). Sem marcar, fica o que está anotado.</span></label>`;
  if(rel.pesos.length)h+=`<h3>Peso e gordura</h3><div class="iptr">${rel.pesos.map(p=>`<div><div class="row" style="justify-content:space-between;gap:6px"><b>${fdw(p.data)}</b>${tag(p.status)}</div>
    <div class="sub" style="margin:2px 0 0">${[p.vals.peso!=null&&fn(p.vals.peso,2)+' kg',p.vals.gordura!=null&&fn(p.vals.gordura,1)+'% de gordura'].filter(Boolean).join(' · ')}</div>
    ${p.mant.length?`<span class="ipw">${p.mant.map(x=>`fica o seu: ${fn(x.seu,2)}${x.campo==='peso'?' kg':'%'}`).join('; ')}</span>`:''}</div>`).join('')}</div>`;
  if(rel.treinos.length)h+=`<h3>Treinos</h3><div class="iptr">${rel.treinos.map(t=>`<div><div class="row" style="justify-content:space-between;gap:6px"><b>${fdw(t.data)}${t.hora?' · '+esc(t.hora):''} · ${esc(t.texto)}</b>${tag(t.status)}</div>
    <div class="sub" style="margin:2px 0 0">→ ${esc(mN(t.mod))} · ${fdur(t.dur)}${t.kcal!=null?` · ${fn(t.kcal,0)} kcal`:''}${t.dist!=null?` · ${fn(t.dist,2)} km`:''}${t.fc!=null?` · FC média ${fn(t.fc,0)}`:''}${t.fcMax!=null?` · máx. ${fn(t.fcMax,0)}`:''}</div>
    ${t.podeJuntar?`<label class="chk" style="margin-top:6px"><input type="checkbox" data-junta="${esc(t.id)}"${t.podeJuntar.juntar?' checked':''}><span>Juntar com o treino de ${esc(mN(t.mod))} que você registrou neste dia${t.podeJuntar.dur?` (${fdur(t.podeJuntar.dur)})`:''}. Ficam seus exercícios, WOD, esforço e anotações; entram só kcal, FC e duração que estiverem vazias.</span></label>`:''}
    ${t.mant&&t.mant.length?`<span class="ipw">fica o seu: ${t.mant.map(x=>x.campo==='dur'?'duração':x.campo==='kcal'?'kcal':x.campo==='mod'?'modalidade':x.campo==='apple'?'tipo':'FC').join(', ')}</span>`:''}</div>`).join('')}</div>`;
  if(SW.length){
    const rot=o=>`${mN(o.mod)}${o.ini?' '+o.ini:''}${o.dur?' · '+fdur(+o.dur):''}`;
    h+=`<h3>${R.conv?'Para onde vai cada dia':'Sessões de treino do Watch'}</h3><p class="sub" style="margin:0 0 8px;font-size:14px">${R.conv?'As kcal saem do movimento do dia e entram no treino escolhido (só se as kcal dele estiverem vazias).':'Kcal ativas por hora, juntadas em sessões: um intervalo de 2 horas ou mais sem dados separa duas. Entram só nas kcal vazias do treino.'}</p>
    <div class="iptr">${SW.map(x=>{const a=x.acao,v=a.tipo==='treino'?'t:'+a.id:a.tipo==='criar'?'c:'+a.mod:'g';
      const nota=a.tipo==='criar'?'Cria um treino sem duração: complete depois.':a.sug==='semTreino'?'Nenhum treino registrado neste dia: crie um ou guarde para associar depois.':a.sug==='ordem'&&x.opcoes.length>1?'Sugerido pela ordem dos treinos do dia. Troque se precisar.':a.sug==='antes'?'Já estava ligada a este treino.':'';
      return `<div><div class="row" style="justify-content:space-between;gap:6px"><b>${fdw(x.data)} · ${x.dia?'dia inteiro':esc(x.ini)+'–'+esc(x.fim)}</b>${tag(x.status)}</div>
      <div class="sub" style="margin:2px 0 6px">${fn(x.kcal,0)} kcal${x.horas?` · ${plural(x.horas,'hora','horas')} com dados`:''}</div>
      <label class="ipws">Vai para<select data-ws="${esc(x.id)}">${x.opcoes.length?`<optgroup label="Treinos deste dia">${x.opcoes.map(o=>opt('t:'+o.id,rot(o),v==='t:'+o.id)).join('')}</optgroup>`:''}<optgroup label="Criar treino">${S.mods.filter(m=>!isEx(m)).map(m=>opt('c:'+m.id,`Criar treino de ${m.nome}`,v==='c:'+m.id)).join('')}</optgroup>${opt('g','Guardar para associar depois',v==='g')}</select></label>
      ${nota?`<p class="sub" style="margin:4px 0 0;font-size:14px">${esc(nota)}</p>`:''}
      ${x.mant.length?`<span class="ipw">fica o seu: ${fn(x.mant[0].seu,0)} kcal</span>`:''}</div>`}).join('')}</div>`;
  }
  const av=[];
  for(const a of rel.avisos){
    if(a.tipo==='medida')av.push(`${fd(a.data)}: você anotou ${a.campo==='peso'?fn(a.seu,2)+' kg':fn(a.seu,1)+'% de gordura'}; o Apple Watch/Saúde tem ${a.campo==='peso'?fn(a.novo,2)+' kg':fn(a.novo,1)+'%'}. Fica o seu.`);
    else if(a.tipo==='dobro')av.push(`${fd(a.data)}: ${a.vals.passos>40000?fn(a.vals.passos,0)+' passos':''}${a.vals.passos>40000&&a.vals.mov>3000?' e ':''}${a.vals.mov>3000?fn(a.vals.mov,0)+' kcal ativas':''} parece alto. Pode ser a soma do iPhone com o Watch; compare com o app Saúde (veja a ajuda).`);
    else if(a.tipo==='pequenas')av.push(`${a.lista.length==1?'Uma sessão com menos de 30 kcal foi ignorada':`${a.lista.length} sessões com menos de 30 kcal foram ignoradas`}: ${a.lista.slice(0,4).map(x=>`${fd(x.data)}${x.ini?' '+x.ini:''} (${fn(x.kcal,0)} kcal)`).join(', ')}${a.lista.length>4?'…':''}.`);
    else if(a.tipo==='diaTrocado')av.push(`${fd(a.data)}: o total do dia (${fn(a.kcal,0)} kcal, convertido antes) foi trocado pelas sessões por hora, sem somar.`);
    else if(a.tipo==='diaIgnorado')av.push(R.conv?`${fd(a.data)}: o dia já tem sessões por hora; as ${fn(a.kcal,0)} kcal do movimento do dia saem sem contar de novo.`:`${fd(a.data)}: as ${fn(a.kcal,0)} kcal sem hora não entram, porque o dia já tem sessões por hora.`);
    else if(a.tipo==='somadas')av.push(`Havia mais de uma linha do mesmo dia para ${a.campos.map(c=>ICAMPO[c]).join(' e ')}, e elas foram somadas. Se o atalho não agrupa por dia, ou junta iPhone e Watch, o total pode dobrar.`);
  }
  if(R.ambiguos){const A=R.ambiguos,dec=A.ponto==='dec',lidos=A.ex.map(x=>`“${x.texto}” → ${fn(x.v,3)} kcal`).join('; ');
    const porque=A.motivo==='virgula'?`porque outras linhas usam vírgula decimal (ex.: ${A.pista})`:A.motivo==='ponto'?`porque outras linhas usam ponto decimal (ex.: ${A.pista})`:A.motivo==='misto'?'porque o texto mistura vírgula e ponto decimais; usei o padrão brasileiro':'porque não há outra pista no texto; usei o padrão brasileiro';
    av.push(`${A.n==1?'Um valor de calorias é ambíguo':`${A.n} valores de calorias são ambíguos`} (ponto seguido de 3 dígitos). Li o ponto como ${dec?'decimal':'separador de milhar'}, ${porque}: ${lidos}${A.n>A.ex.length?'…':''}. Se estiver errado, cancele e arredonde as calorias no atalho (veja a ajuda).`)}
  if(R.repetidas)av.push(`${plural(R.repetidas,'linha repetida entrou','linhas repetidas entraram')} uma vez só.`);
  if(av.length)h+=`<div class="ipav" role="note"><b>Avisos</b><ul>${av.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>`;
  if(R.ignoradas.length)h+=`<details class="more"><summary>${plural(R.ignoradas.length,'linha ignorada','linhas ignoradas')}</summary><ul class="ipign">${R.ignoradas.slice(0,30).map(x=>`<li>${x.n?`Linha ${x.n}: `:''}<code>${esc(x.texto)}</code> — ${esc(x.motivo)}</li>`).join('')}</ul></details>`;
  const keep=frm.scrollTop;$('ipBody').innerHTML=h;frm.scrollTop=keep;
  const nada=!(n.novos+n.atualizados)&&!novos.length;$('ipGo').textContent=nada?'Ok':'Salvar';
}
document.addEventListener('change',e=>{const t=e.target;if(!t.dataset||!t.dataset.mapa)return;
  const i=(S.mapaWatch||[]).findIndex(m=>m.id===t.dataset.mapa);if(i<0)return;const before=snap();
  S.mapaWatch[i]={...S.mapaWatch[i],mod:t.value};save();renderMapa();toast(t.value?`${S.mapaWatch[i].nome}: ${modOf(t.value).nome}`:`${S.mapaWatch[i].nome}: não importar`,before)});

/* ---------- forms ---------- */
const dlg=$('dlg'),frm=$('frm');
const opt=(v,l,sel)=>`<option value="${esc(v)}"${sel?' selected':''}>${esc(l)}</option>`;
const foot=`<p class="err" id="fErr"></p><footer><button type="button" class="ghost" data-a="close">Cancelar</button><button class="pri" type="submit">Salvar</button></footer>`;
const ativRow=(a={})=>`<div class="ativ"><input class="an" list="dlAtiv" placeholder="Exercício" aria-label="Exercício" value="${esc(a.n)}"><input class="ad" placeholder="Séries, carga, distância…" aria-label="Detalhe" value="${esc(a.d)}"><button type="button" class="ic" data-a="rm-ativ" aria-label="Remover atividade">×</button></div>`;
const ddRow=(r={})=>`<div class="dml"${r.id?` data-id="${esc(r.id)}"`:''}><input class="mn" maxlength="40" value="${esc(r.nome||'')}" placeholder="Refeição" aria-label="Nome da refeição"><input class="mg" type="text" inputmode="decimal" value="${esc(numIn(r.g))}" placeholder="g" aria-label="Proteína (g)"><button type="button" class="ic" data-a="dd-rm" aria-label="Remover refeição">×</button></div>`;
function open(kind,id){
  frm.dataset.kind=kind;frm.dataset.id=id||'';let h='',ft='';
  if(kind==='sess'){
    if(!S.mods.length){toast('Cadastre uma modalidade primeiro');location.hash='ajustes';return}
    const ord=modsByUse(),s=S.sess.find(x=>x.id===id)||{data:today(),mod:ord[0].id,dur:'',ativ:[],obs:'',esf:''};
    frm.dataset.modelo=s.modelo||'';
    const lastDur=!id&&sortD(S.sess).find(x=>x.mod===s.mod);if(!id&&lastDur)s.dur=lastDur.dur;
    const names=[...new Set(S.sess.flatMap(x=>(x.ativ||[]).map(a=>a.n)).filter(Boolean))];
    const det=!!(id&&(s.kcal||s.fc||s.fcMax||s.z||s.obs||(s.ativ&&s.ativ.length)||s.data!==today()));
    h=`<h2 style="margin:0" tabindex="-1" autofocus>${id?'Editar treino':'Registrar treino'}</h2>
    <fieldset class="pick" id="sModBox"><legend>Modalidade</legend>${ord.map(m=>`<label class="pk"><input type="radio" name="sMod" value="${esc(m.id)}"${m.id===s.mod?' checked':''}><span style="--c:${esc(m.cor)}"><i></i>${esc(m.nome)}</span></label>`).join('')}</fieldset>
    <label style="max-width:220px">Duração (min)<input type="number" id="sDur" min="1" max="600" inputmode="numeric" value="${esc(s.dur)}" placeholder="Ex.: 45"></label>
    <fieldset class="pick"><legend>Esforço (1 = leve, 10 = máximo)</legend>${Array.from({length:10},(_,i)=>`<label class="pk n"><input type="radio" name="sEsf" value="${i+1}"${+s.esf===i+1?' checked':''}><span>${i+1}</span></label>`).join('')}</fieldset>
    <div id="sKind"></div>
    <details class="more"${det?' open':''}><summary>Mais detalhes</summary><div style="display:grid;gap:14px">
    <div class="f2"><label>Data<input type="date" id="sData" value="${esc(s.data)}" max="${today()}" required></label>
    <label>Calorias ativas (kcal)<input type="number" id="sKcal" min="0" inputmode="numeric" value="${esc(s.kcal??'')}" placeholder="do Apple Watch"></label>
    <label>FC média (bpm)<input type="number" id="sFc" min="0" max="250" inputmode="numeric" value="${esc(s.fc??'')}" placeholder="do Apple Watch"></label>
    <label>FC máxima (bpm)<input type="number" id="sFcMax" min="0" max="250" inputmode="numeric" value="${esc(s.fcMax??'')}" placeholder="do Apple Watch"></label></div>
    <details${s.z?' open':''}><summary>Minutos em cada zona de FC</summary><div class="f2" style="margin-top:8px">${[0,1,2,3,4].map(i=>`<label>Zona ${i+1}<input type="number" id="sZ${i}" min="0" inputmode="numeric" value="${esc(s.z?.[i]??'')}"></label>`).join('')}</div></details>
    <div><div class="row" style="justify-content:space-between;margin-bottom:6px"><b>Atividades (texto livre)</b>${id?'':'<button type="button" class="sm ghost" data-a="repeat">Repetir último desta modalidade</button>'}</div>
    <div id="ativs" style="display:grid;gap:8px">${(s.ativ?.length?s.ativ:[{}]).map(ativRow).join('')}</div>
    <button type="button" class="sm ghost" data-a="add-ativ" style="margin-top:8px">+ Atividade</button>
    <datalist id="dlAtiv">${names.map(n=>`<option value="${esc(n)}">`).join('')}</datalist></div>
    <label>Anotações<textarea id="sObs" rows="2">${esc(s.obs)}</textarea></label></div></details>`;
    frm.innerHTML=h+foot;renderKind(s);
    frm.querySelectorAll('[name=sMod]').forEach(r=>r.onchange=()=>{const cur={...s,exs:$('exRows')?readExs($('exRows')):s.exs};if(!id){const l=sortD(S.sess).find(x=>x.mod===r.value);if(l&&!$('sDur').value)$('sDur').value=l.dur}frm.dataset.modelo='';renderKind(cur)});
    frm.oninput=e=>{if(e.target.closest('#exRows')||e.target.id==='sData')exHints()};
    dlg.showModal();return;
  }else if(kind==='peso'){
    const ws=Calc.weights(medForCalc()),last=ws.length?ws[ws.length-1]:null,hoje=S.med.find(m=>!isEx(m)&&m.data===today());
    h=`<h2 style="margin:0" tabindex="-1" autofocus>Peso de hoje</h2>
    <label>Peso (kg)<input id="pPeso" type="text" inputmode="decimal" autocomplete="off" enterkeyhint="done" value="${esc(numIn(hoje&&has(hoje.peso)?hoje.peso:last?last.v:''))}" style="font-size:28px;font-weight:700;max-width:220px"></label>
    <p class="sub" style="margin:0">${hoje?'Já há uma anotação de hoje: só o peso dela muda; as outras medidas ficam.':last?`Sugestão: sua última pesagem (${last.d===today()?'hoje':fd(last.d)}). Ajuste se mudou e toque em Salvar.`:'Use vírgula ou ponto, como 82,4.'}</p>`;
  }else if(kind==='modelo'){
    const m=(S.modelos||[]).find(x=>x.id===id)||{nome:'',mod:(S.mods.find(x=>regOf(x)==='forca')||S.mods[0]||{}).id,exs:[]};
    h=`<h2 style="margin:0">${id?'Editar modelo':'Novo modelo de treino'}</h2>
    <div class="f2"><label>Nome<input id="mdNomeF" value="${esc(m.nome)}" placeholder="A, B, C, Peito e tríceps…" maxlength="30" autocomplete="off"></label>
    <label>Modalidade<select id="mdMod">${S.mods.map(x=>opt(x.id,x.nome,x.id===m.mod)).join('')}</select></label></div>
    <div>${exHead}<div id="exRowsM" style="display:grid;gap:6px">${((m.exs&&m.exs.length)?m.exs:[{}]).map(e=>exRow(e,false)).join('')}</div>
    <button type="button" class="sm ghost" data-a="add-exm" style="margin-top:8px">+ Exercício</button></div>
    <p class="sub" style="margin:0">A carga do modelo é só uma sugestão: ao registrar, o app mostra a carga da última vez.</p>`;
  }else if(kind==='med'){
    const m=S.med.find(x=>x.id===id)||{data:today()};
    if(!id){const hj=S.med.find(x=>!isEx(x)&&x.data===today());if(hj){h+='';frm.dataset.id=id=hj.id;Object.assign(m,hj)}}
    const last=sortD(S.med)[0]||{};
    h=`<h2 style="margin:0">${id?'Editar medidas':'Anotar medidas'}</h2>
    <label>Data<input type="date" id="mData" value="${esc(m.data)}" max="${today()}"></label>
    <div class="f2">${MEAS.map(([k,n,u])=>`<label>${n} (${u})<input type="number" step="0.1" min="0" inputmode="decimal" id="m_${k}" value="${m[k]??''}" placeholder="${last[k]!=null&&!id?'última: '+fn(last[k]):''}"></label>`).join('')}</div>
    <p class="sub" style="margin:0">Preencha só o que mediu hoje.</p>`;
  }else if(kind==='meta'){
    const g=S.metas.find(x=>x.id===id)||{tipo:'sessoes',alvo:3,mod:'',campo:'peso'};
    h=`<h2 style="margin:0">${id?'Editar meta':'Nova meta'}</h2>
    <label>Tipo<select id="gTipo">${opt('sessoes','Treinos por semana',g.tipo==='sessoes')}${opt('minutos','Minutos por semana',g.tipo==='minutos')}${opt('medida','Medida corporal',g.tipo==='medida')}</select></label>
    <div class="f2"><label id="gModL">Modalidade<select id="gMod">${opt('','Qualquer modalidade',!g.mod)}${S.mods.map(m=>opt(m.id,m.nome,m.id===g.mod)).join('')}</select></label>
    <label id="gCampoL">Medida<select id="gCampo">${MEAS.map(([k,n,u])=>opt(k,`${n} (${u})`,k===g.campo)).join('')}</select></label>
    <label>Alvo<input type="number" id="gAlvo" step="any" min="0" inputmode="decimal" value="${esc(g.alvo)}"></label></div>`;
  }else if(kind==='watch'){
    const last=sortD(S.watch)[0]||{movMeta:500,exeMeta:30,peMeta:12};
    const w=S.watch.find(x=>x.id===id)||{data:today(),movMeta:last.movMeta,exeMeta:last.exeMeta,peMeta:last.peMeta,sonoMeta:last.sonoMeta};
    const f=(k,l,o='')=>`<label>${l}<input type="number" id="w_${k}" min="0" step="any" inputmode="decimal" value="${esc(w[k]??'')}" ${o}></label>`;
    h=`<h2 style="margin:0">${id?'Editar dia':'Anotar dia do Apple Watch'}</h2>
    <label>Data<input type="date" id="wData" value="${esc(w.data)}" max="${today()}"></label>
    <div class="f2">${f('mov','Movimento (kcal)')}${f('movMeta','Meta de movimento')}${f('exe','Exercício (min)')}${f('exeMeta','Meta de exercício')}${f('pe','Em pé (horas)')}${f('peMeta','Meta em pé')}</div>
    <div class="f2">${f('passos','Passos')}${f('dist','Distância (km)')}${f('vo2','VO₂ máx. (mL/kg·min)')}</div>
    <p class="f2h">Calorias</p>
    <div class="f2">${f('kcalRep','Em repouso (kcal)')}</div>
    <p class="sub" style="margin:0">As calorias ativas são as de Movimento, acima. O total do dia é a soma das duas.</p>
    <p class="f2h">Frequência cardíaca</p>
    <div class="f2">${f('fcr','Em repouso (bpm)')}${f('fcMed','Média do dia (bpm)')}${f('fcMin','Mínima (bpm)')}${f('fcMax','Máxima (bpm)')}${f('fcCam','Média caminhando (bpm)')}${f('vfc','Variabilidade (ms)')}${f('recup','Recuperação (bpm em 1 min)')}</div>
    <p class="f2h">Sono da noite anterior</p>
    <p class="sub" style="margin:0">Durações como 7:30 (horas:minutos) ou 45 min. Estão no app Saúde, em Sono.</p>
    <div class="f2">${SF.map(([k,l])=>`<label>${l}<input id="w_${k}" inputmode="text" autocomplete="off" placeholder="${k==='sono'?'7:15':k==='sonoMeta'?'7:30':'h:mm'}" value="${esc(durIn(w[k]))}"></label>`).join('')}
    ${TF.map(([k,l])=>`<label>${l}<input type="time" id="w_${k}" value="${esc(w[k]||'')}"></label>`).join('')}</div>
    <p class="sub" style="margin:0">Se o dia já tiver sido anotado, os números são atualizados.</p>`;
  }else if(kind==='wimp'){
    h=`<h2 style="margin:0">Importar do Apple Watch</h2>
    <p class="sub" style="margin:0">Cole o texto que o atalho copiou, ou escolha um arquivo CSV. Antes de salvar, você vê uma prévia.</p>
    <label>Texto copiado pelo atalho<textarea id="wTxt" rows="6" autocomplete="off" spellcheck="false" placeholder="passos;2026-12-18;9120&#10;ativas;2026-12-18;540&#10;peso;2026-12-18;82,4"></textarea></label>
    <label>…ou arquivo CSV<input type="file" id="wFile" accept=".csv,.txt,text/csv,text/plain"></label>
    <p class="sub" style="margin:0"><button type="button" class="sm ghost" data-a="watch-ajuda">Como criar o atalho no iPhone</button></p>
    <details class="more"><summary>Formatos aceitos</summary><div class="hint" style="display:grid;gap:8px">
    <p style="margin:0"><b>Texto do Atalhos</b>: uma linha por registro, campos separados por ponto e vírgula. Vírgula ou ponto decimal; campos vazios podem ficar em branco.</p>
    <pre class="fmt">peso;2026-12-18;82,4
gordura;2026-12-18;22,1
ativas;2026-12-18;540
repouso;2026-12-18;1700
passos;2026-12-18;9120
fcr;2026-12-18;58
treino;2026-12-18 07:30;Treino de força tradicional;55;420;;128;165</pre>
    <p style="margin:0">No treino: início; tipo; duração (min); kcal ativas; distância (km); FC média; FC máxima. A data pode vir como 2026-12-18, 18/12/2026 ou “18 de dez. de 2026”.</p>
    <p style="margin:0"><b>CSV de dias</b> (uma linha por dia, como o do Health Auto Export ou uma planilha sua): reconheço em português ou inglês <code>Data, Movimento, Exercício, Em pé, Passos, Distância, FC em repouso, VO2 máx, Peso, Gordura corporal</code> (ou <code>Date, Active Energy, Exercise Time, Stand Hours, Step Count, Distance, Resting Heart Rate, VO2 Max, Weight, Body Fat Percentage</code>), o sono (<code>Sono, REM, Essencial, Profundo, Acordado, Hora de dormir, Hora de acordar</code> ou <code>Sleep Analysis</code>), as calorias (<code>Calorias em repouso</code> ou <code>Resting Energy</code>; com <code>Calorias totais</code>, o repouso é calculado) e o coração (<code>FC mínima, média, máxima, caminhando, Variabilidade, Recuperação</code>). Linhas do mesmo dia são somadas.</p>
    <p style="margin:0"><b>CSV de treinos</b> do Health Auto Export: <code>Workout Type, Start, End, Duration, Active Energy, Distance, Avg Heart Rate, Max Heart Rate</code>.</p></div></details>`;
    ft=`<p class="err" id="fErr" role="alert"></p><footer><button type="button" class="ghost" data-a="close">Cancelar</button><button class="pri" type="submit">Ver prévia</button></footer>`;
  }else if(kind==='wprev'){
    h=`<h2 style="margin:0" tabindex="-1" autofocus>Prévia da importação</h2><div id="ipBody"></div>`;
    ft=`<p class="err" id="fErr" role="alert"></p><footer><button type="button" class="ghost" data-a="close">Cancelar</button><button class="pri" type="submit" id="ipGo">Salvar</button></footer>`;
  }else if(kind==='wajuda'){
    h=AJUDA;
    ft=`<footer><button type="button" class="ghost" data-a="imp-watch">Colar ou escolher arquivo</button><button type="button" class="pri" data-a="close">Fechar</button></footer>`;
  }else if(kind==='dprot'){
    const data=id||today();
    h=`<h2 style="margin:0">+ proteína${data!==today()?` <span class="sub">em ${fdw(data)}</span>`:''}</h2>
    <label>Proteína (g)<input id="dpG" type="text" inputmode="decimal" autocomplete="off" enterkeyhint="done" autofocus style="font-size:28px;font-weight:700;max-width:200px"></label>
    <label>Nome (opcional)<input id="dpNome" maxlength="40" autocomplete="off" placeholder="Ex.: Ovos, Frango"></label>
    <label class="chk"><input type="checkbox" id="dpFav"><span>Salvar como favorito (precisa de nome)</span></label>`;
  }else if(kind==='dfav'){
    const f=(S.favoritos||[]).find(x=>x.id===id)||{nome:'',g:''};
    h=`<h2 style="margin:0">${id?'Editar favorito':'Novo favorito'}</h2>
    <label>Nome<input id="dfNome" maxlength="40" autocomplete="off" value="${esc(f.nome)}" placeholder="Ex.: Whey, Marmita" autofocus></label>
    <label>Proteína por porção (g)<input id="dfG" type="text" inputmode="decimal" autocomplete="off" value="${esc(numIn(f.g))}" style="max-width:200px"></label>
    <p class="sub" style="margin:0">${id?'Mudar aqui vale para os próximos lançamentos; as refeições já lançadas ficam como estão.':'Use os gramas de proteína do rótulo ou do seu plano.'}</p>`;
  }else if(kind==='dsup'){
    const x=(S.suplementos||[]).find(y=>y.id===id)||{nome:''};
    h=`<h2 style="margin:0">${id?'Editar suplemento':'Novo suplemento'}</h2>
    <label>Nome<input id="dsNome" maxlength="40" autocomplete="off" value="${esc(x.nome)}" placeholder="Ex.: Creatina, Vitamina D" autofocus></label>
    <p class="sub" style="margin:0">Marcar o suplemento no dia não soma proteína.</p>`;
  }else if(kind==='dmeta'){
    const m=Dieta.meta(S),sg=Dieta.sugerirMeta(Dieta.pesoMedio(Calc.weights(medForCalc()),today()));
    h=`<h2 style="margin:0">Meta de proteína</h2>
    <label>Gramas por dia<input id="dmG" type="text" inputmode="decimal" autocomplete="off" value="${esc(numIn(m))}" style="font-size:28px;font-weight:700;max-width:200px"></label>
    ${sg?`<p class="sub" style="margin:0">Pela sua média de peso (${fn(sg.peso,1)} kg), a faixa de 1,6 a 2,2 g por kg dá <b>${sg.min} a ${sg.max} g/dia</b>. <button type="button" class="lnk" data-a="d-meta-sug" data-g="${sg.sug}">Usar ${sg.sug} g (1,8 g/kg)</button></p>
    <p class="sub" style="margin:0">É só uma sugestão: nada muda até você tocar em Salvar. Confira com sua nutricionista.</p>`:'<p class="sub" style="margin:0">Anote seu peso para ver uma sugestão (1,6 a 2,2 g por kg).</p>'}`;
  }else if(kind==='dplano'){
    h=`<h2 style="margin:0">Meu plano alimentar</h2><div style="white-space:pre-wrap;font-size:15px;line-height:1.5">${esc(Dieta.plano(S))}</div>`;
    ft=`<footer><button type="button" class="ghost" data-a="go-dieta-ajustes">Editar em Ajustes</button><button type="button" class="pri" data-a="close">Fechar</button></footer>`;
  }else if(kind==='ddia'){
    const data=id,ms=(S.refeicoes||[]).filter(r=>!isEx(r)&&r.data===data).sort((a,b)=>String(a.hora||'').localeCompare(String(b.hora||''))),r=(S.dieta||[]).find(x=>!isEx(x)&&x.data===data)||{},sups=supsAtivos();
    const ag=Dieta.agua(r);
    h=`<h2 style="margin:0">${data===today()?'Hoje':fdw(data)}</h2>
    <div><b>Refeições (proteína em g)</b><div id="ddMeals" style="display:grid;gap:6px;margin-top:6px">${ms.map(ddRow).join('')}</div>
    <button type="button" class="sm ghost" data-a="dd-add" style="margin-top:8px">+ Refeição</button></div>
    <fieldset class="pick"><legend>Aderência</legend>${[['','Não marcada'],...Object.entries(Dieta.ADER)].map(([k,l])=>`<label class="pk"><input type="radio" name="ddAder" value="${k}"${(r.ader||'')===k?' checked':''}><span>${l}</span></label>`).join('')}</fieldset>
    <label class="chk"><input type="checkbox" id="ddPlantao"${r.plantao?' checked':''}><span>Plantão</span></label>
    ${sups.length?`<fieldset class="pick"><legend>Suplementos</legend>${sups.map(x=>`<label class="chk"><input type="checkbox" data-sup="${esc(x.id)}"${r.sup&&r.sup[x.id]?' checked':''}><span>${esc(x.nome)}</span></label>`).join('')}</fieldset>`:''}
    ${Dieta.aguaOn(S)||ag?`<label style="max-width:220px">Água no dia (ml)<input id="ddAgua" type="number" min="0" step="50" inputmode="numeric" value="${ag||''}"></label>`:''}`;
  }else if(kind==='danger'){
    const L=id==='legacy',c=`${S.sess.length} treinos, ${S.med.length} anotações de medidas, ${S.metas.length} metas e ${S.watch.length} dias do Apple Watch`;
    h=`<h2 style="margin:0">${L?'Começar do zero':'Apagar todos os dados'}</h2>
    <p style="margin:0">${L?'Estes dados foram salvos antes de os exemplos serem marcados, então não dá para separar o que é exemplo do que você registrou. Se você já anotou treinos, medidas ou dias do Apple Watch, eles também seriam apagados.':'Isto apaga todos os registros deste aparelho, inclusive modalidades e metas.'}</p>
    <p class="hint">Agora há ${c}.${L?' As modalidades ficam.':''}</p>
    <div class="row"><button type="button" class="ghost" data-a="backup">Salvar backup antes</button><span class="sub" id="dBk" style="margin:0"></span></div>
    <label class="chk"><input type="checkbox" id="dOk"><span>Entendo que ${L?'meus próprios registros, se houver, também serão apagados':'tudo neste aparelho será apagado'}.</span></label>`;
    ft=`<p class="err" id="fErr"></p><footer><button type="button" class="ghost" data-a="close">Cancelar</button>${L?'<button type="button" class="ghost" data-a="keep-all">Manter tudo</button>':''}<button class="pri" type="submit" id="dGo" disabled>Apagar</button></footer>`;
  }else if(kind==='restore'){
    const o=pendingRestore,cnt=x=>`${x.sess.length} treinos, ${x.med.length} medidas, ${x.metas.length} metas e ${x.watch.length} dias do Apple Watch`;
    h=`<h2 style="margin:0">Restaurar backup</h2>
    ${id||o.lastBackup?`<p style="margin:0">${id?`Arquivo <b>${esc(id)}</b>`:'Backup'}${o.lastBackup?`, salvo em ${esc(fiso(o.lastBackup))}`:''}.</p>`:''}
    <p class="hint">No backup: ${cnt(o)}.<br>Neste aparelho agora: ${cnt(S)}.</p>
    <p style="margin:0">Os dados deste aparelho serão trocados pelos do backup. Dá para desfazer logo em seguida.</p>`;
    ft=`<p class="err" id="fErr"></p><footer><button type="button" class="ghost" data-a="close">Cancelar</button><button class="pri" type="submit">Restaurar backup</button></footer>`;
  }else if(kind==='mod'){
    const m=S.mods.find(x=>x.id===id)||{nome:'',cor:COLORS[S.mods.length%COLORS.length]};
    h=`<h2 style="margin:0">${id?'Editar modalidade':'Nova modalidade'}</h2>
    <label>Nome<input id="oNome" value="${esc(m.nome)}" placeholder="Ex.: Natação, Pilates, Bike" maxlength="40"></label>
    <label>Tipo de registro<select id="oReg">${Object.entries(REG).map(([k,l])=>opt(k,l,regOf(m.id?m:{nome:''})===k&&!!m.id||(!m.id&&k===''))).join('')}</select></label>
    <label>Cor<input type="color" id="oCor" value="${esc(m.cor)}" style="padding:4px;width:80px"></label>
    <div class="sw">${COLORS.map(c=>`<button type="button" data-a="cor" data-c="${c}" style="background:${c}" aria-label="Cor ${c}"></button>`).join('')}</div>`;
  }
  frm.innerHTML=h+(ft||foot);
  if(kind==='danger')$('dOk').onchange=()=>{$('dGo').disabled=!$('dOk').checked};
  if(kind==='wprev'){renderPrev();frm.onchange=e=>{const t=e.target;
    if(t.dataset.tipo)impEsc.mapa={...(impEsc.mapa||{}),[t.dataset.tipo]:t.value};
    else if(t.dataset.junta)impEsc.juntar={...(impEsc.juntar||{}),[t.dataset.junta]:t.checked};
    else if(t.dataset.ws)impEsc.sessoes={...(impEsc.sessoes||{}),[t.dataset.ws]:wsEsc(t.value)};
    else if(t.id==='ipSub')impEsc.substituir=t.checked;else return;
    renderPrev()}}else if(frm.onchange)frm.onchange=null;
  if(kind==='meta'){const f=()=>{const t=$('gTipo').value;$('gModL').hidden=t==='medida';$('gCampoL').hidden=t!=='medida'};$('gTipo').onchange=f;f()}
  dlg.showModal();
}
frm.addEventListener('submit',e=>{
  e.preventDefault();const k=frm.dataset.kind,id=frm.dataset.id,err=m=>{$('fErr').textContent=m};
  const before=snap();
  if(k==='danger'){
    if(!$('dOk').checked)return err('Marque a confirmação para continuar.');
    if(id==='legacy'){S.sess=[];S.med=[];S.metas=[];S.watch=[];S.exemplo=false;S.exLegacy=false}
    else S={v:2,mods:[],sess:[],med:[],metas:[],watch:[],exemplo:false,ui:S.ui,lastBackup:S.lastBackup};
    save();dlg.close();render();toast(id==='legacy'?'Registros apagados. As modalidades ficaram.':'Todos os dados apagados',before);return;
  }
  if(k==='restore'){
    if(!pendingRestore)return;S=pendingRestore;pendingRestore=null;S.restoredHere=true;lockSave=false;loadNote='';
    save();dlg.close();$('impTxt').value='';$('impMsg').textContent='';render();toast('Backup restaurado',before);return;
  }
  if(k==='sess'){
    const mod=(frm.querySelector('[name=sMod]:checked')||{}).value,dur=Math.round(+$('sDur').value),data=$('sData').value||today();
    if(!mod)return err('Escolha a modalidade.');if(!(dur>0))return err('Informe a duração em minutos.');
    if(data>today())return err('A data não pode ser no futuro.');
    const old=S.sess.find(x=>x.id===id)||{},esf=(frm.querySelector('[name=sEsf]:checked')||{}).value;
    const o={...old,id:id||uid(),data,mod,dur,esf:esf?+esf:null,kcal:$('sKcal').value?Math.round(+$('sKcal').value):null,fc:$('sFc').value?Math.round(+$('sFc').value):null,fcMax:$('sFcMax').value?Math.round(+$('sFcMax').value):null,z:(()=>{const z=[0,1,2,3,4].map(i=>$('sZ'+i).value);return z.some(v=>v!=='')?z.map(v=>Math.round(+v||0)):null})(),obs:$('sObs').value.trim(),
      ativ:[...frm.querySelectorAll('.ativ')].map(r=>({n:r.querySelector('.an').value.trim(),d:r.querySelector('.ad').value.trim()})).filter(a=>a.n||a.d)};
    delete o.ex;
    let recs=[];
    if($('exRows')){const bad=[...$('exRows').querySelectorAll('.ek,.es,.er')].find(i=>i.value.trim()&&Calc.parseNum(i.value)==null);if(bad)return err('Use só números em séries, repetições e carga (ex.: 22,5).');
      const exs=readExs($('exRows'));if(exs.length){o.exs=exs;if(frm.dataset.modelo&&(S.modelos||[]).some(m=>m.id===frm.dataset.modelo))o.modelo=frm.dataset.modelo;else delete o.modelo;
        recs=exs.map(e=>({e,r:Calc.record(S.sess,e.n,e.kg,o)})).filter(x=>x.r)}else{delete o.exs;delete o.modelo}}
    if($('wdNome')){const w={nome:$('wdNome').value.trim(),tipo:$('wdTipo').value,res:$('wdRes').value.trim(),rx:(frm.querySelector('[name=wdRx]:checked')||{}).value||''};
      if(w.nome||w.tipo||w.res||w.rx){o.wod={...(old.wod||{}),...w}}else delete o.wod}
    if(id)S.sess[S.sess.findIndex(x=>x.id===id)]=o;else S.sess.push(o);
    save();dlg.close();render();toast(recs.length?`Salvo. Recorde: ${recs.map(x=>`${x.e.n} ${fn(x.e.kg,2)} kg`).join(', ')}!`:id?'Alterações salvas':'Treino salvo',before);return;
  }else if(k==='peso'){
    const v=Calc.parseNum($('pPeso').value);if(v==null)return err('Digite o peso, como 82,4.');if(v<20||v>400)return err('Confira o peso: use quilos, entre 20 e 400.');
    const t=today(),hj=S.med.find(m=>!isEx(m)&&m.data===t),pv=Math.round(v*100)/100;
    if(hj)hj.peso=pv;else S.med.push({id:Dados.mid(t),data:t,peso:pv});
    save();dlg.close();render();toast(hj?`Peso de hoje atualizado: ${fn(pv,2)} kg`:`Peso salvo: ${fn(pv,2)} kg`,before);return;
  }else if(k==='modelo'){
    const nome=$('mdNomeF').value.trim();if(!nome)return err('Dê um nome ao modelo.');
    const exs=readExs($('exRowsM'));if(!exs.length)return err('Inclua pelo menos um exercício.');
    S.modelos=S.modelos||[];const old=S.modelos.find(x=>x.id===id)||{};
    const o={...old,id:id||uid(),nome,mod:$('mdMod').value,exs};delete o.ex;
    if(id)S.modelos[S.modelos.findIndex(x=>x.id===id)]=o;else S.modelos.push(o);
  }else if(k==='med'){
    const data=$('mData').value;if(!data)return err('Informe a data.');
    const old=S.med.find(x=>x.id===id),o={...(old||{}),id:id||Dados.mid(data),data};let any=0;delete o.ex;
    for(const[m]of MEAS){const v=$('m_'+m).value;delete o[m];if(v!==''){o[m]=+(+v).toFixed(1);any=1}}
    if(!any)return err('Preencha pelo menos uma medida.');
    const same=S.med.find(x=>!isEx(x)&&x.data===data&&x.id!==id);
    if(same&&!id){for(const[m]of MEAS)if(o[m]!=null)same[m]=o[m]}  // já há anotação no dia: atualiza, sem apagar as outras medidas
    else if(id)S.med[S.med.findIndex(x=>x.id===id)]=o;else S.med.push(o);
  }else if(k==='meta'){
    const tipo=$('gTipo').value,alvo=+$('gAlvo').value;if(!(alvo>0))return err('Informe um alvo maior que zero.');
    const old=S.metas.find(x=>x.id===id)||{},o={...old,id:id||uid(),tipo,alvo};delete o.ex;delete o.mod;delete o.campo;delete o.ini;delete o.criada;
    if(tipo==='medida'){o.campo=$('gCampo').value;const old=S.metas.find(x=>x.id===id);
      if(old&&old.tipo==='medida'&&old.campo===o.campo){o.ini=old.ini;o.criada=old.criada}else{const l=sortD(S.med.filter(m=>m[o.campo]!=null&&m[o.campo]!==''));o.ini=l.length?+l[0][o.campo]:null;o.criada=today()}}
    else{o.mod=$('gMod').value;o.alvo=Math.round(alvo)}
    if(id)S.metas[S.metas.findIndex(x=>x.id===id)]=o;else S.metas.push(o);
  }else if(k==='watch'){
    const data=$('wData').value;if(!data)return err('Informe a data.');
    const f={};let any=0;
    for(const k of WF){const v=$('w_'+k).value;f[k]=v===''?null:+v;if(v!==''&&!/Meta$/.test(k))any=1}
    for(const[k,l]of SF){const v=$('w_'+k).value.trim();f[k]=parseDur(v);if(v&&f[k]==null)return err(`Não entendi “${l}”. Use 7:30 ou 45 min.`);if(f[k]!=null&&k!=='sonoMeta')any=1}
    for(const[k]of TF){f[k]=$('w_'+k).value||null;if(f[k])any=1}
    if(!any)return err('Preencha pelo menos um número do dia.');
    const dup=S.watch.find(x=>x.data===data&&x.id!==id);
    let o={...(S.watch.find(x=>x.id===id)||{}),id:id||uid(),data,...f};delete o.ex;
    if(dup&&isEx(dup)){o={id:dup.id,data,...f};if(id)S.watch=S.watch.filter(x=>x.id!==id)}
    else if(dup){o={...dup};if([...SF,...TF].some(([k])=>k!=='sonoMeta'&&f[k]!=null))for(const[k]of[...SF,...TF])if(k!=='sonoMeta')o[k]=null;for(const k in f)if(f[k]!=null)o[k]=f[k];if(id)S.watch=S.watch.filter(x=>x.id!==id)}
    const ix=S.watch.findIndex(x=>x.id===o.id);if(ix>=0)S.watch[ix]=o;else S.watch.push(o);
    wSel=data;
  }else if(k==='wimp'){
    const file=$('wFile').files[0];
    (file?file.text():Promise.resolve($('wTxt').value)).then(txt=>{
      if(!String(txt||'').trim())return err('Cole o texto do atalho ou escolha um arquivo.');
      const R=lerWatch(txt);if(R.erro)return err(R.erro);
      startPrev(R);
    },()=>err('Não consegui ler o arquivo.'));
    return;
  }else if(k==='wprev'){
    if(!impR)return;
    const impConv=!!impR.conv,rel=Importa.aplicar(S,impR,impEsc,impCtx()),n=rel.n;impR=null;
    const ds=rel.dias.map(d=>d.data).sort();if(ds.length)wSel=ds.pop();
    save();dlg.close();render();
    if(impConv){toast(`Convertido: ${plural(rel.n.sessoes||0,'dia','dias')} em kcal de treino`,before);return}
    toast(n.novos+n.atualizados?`Importado: ${[n.dias&&plural(n.dias,'dia','dias'),n.pesos&&plural(n.pesos,'pesagem','pesagens'),n.treinos&&plural(n.treinos,'treino','treinos'),n.sessoes&&plural(n.sessoes,'sessão de treino','sessões de treino')].filter(Boolean).join(', ')}${n.juntados?` (${n.juntados} ${n.juntados==1?'juntado':'juntados'} ao seu)`:''}`:'Nada mudou: tudo já estava importado',before);return;
  }else if(k==='dprot'){
    const g=Calc.parseNum($('dpG').value),nome=$('dpNome').value.trim(),data=id||today();
    if(g==null||!(g>0))return err('Digite os gramas de proteína, como 30.');if(g>300)return err('Confira: use gramas de proteína (até 300).');
    let fav=null;
    if($('dpFav').checked){if(!nome)return err('Dê um nome para salvar como favorito.');S.favoritos=S.favoritos||[];
      fav=S.favoritos.find(f=>!isEx(f)&&Dados.normName(f.nome)===Dados.normName(nome));
      if(fav)fav.g=+g.toFixed(1);else{fav={id:uid(),nome,g:+g.toFixed(1)};S.favoritos.push(fav)}}
    lancar(+g.toFixed(1),nome,fav&&fav.id,data);
    save();dlg.close();render();const p=Dieta.proteina(DF(),data);
    toast(`${nome||'Proteína'}: +${gtxt(g)}${data===today()?` · hoje ${gtxt(p)}`:''}${fav?' · favorito salvo':''}`,before);return;
  }else if(k==='dfav'){
    const nome=$('dfNome').value.trim(),g=Calc.parseNum($('dfG').value);
    if(!nome)return err('Dê um nome ao favorito.');if(g==null||!(g>0)||g>300)return err('Informe os gramas de proteína da porção (ex.: 24).');
    S.favoritos=S.favoritos||[];if(S.favoritos.some(f=>!isEx(f)&&f.id!==id&&Dados.normName(f.nome)===Dados.normName(nome)))return err('Já existe um favorito com esse nome.');
    const old=S.favoritos.find(x=>x.id===id),o={...(old||{}),id:id||uid(),nome,g:+g.toFixed(1)};delete o.ex;
    if(old)S.favoritos[S.favoritos.indexOf(old)]=o;else S.favoritos.push(o);
  }else if(k==='dsup'){
    const nome=$('dsNome').value.trim();if(!nome)return err('Dê um nome ao suplemento.');
    S.suplementos=S.suplementos||[];const old=S.suplementos.find(x=>x.id===id),o={...(old||{}),id:id||uid(),nome};delete o.ex;
    if(old)S.suplementos[S.suplementos.indexOf(old)]=o;else S.suplementos.push(o);
  }else if(k==='dmeta'){
    const g=Calc.parseNum($('dmG').value);if(g==null||!(g>=20&&g<=500))return err('Informe a meta em gramas por dia (ex.: 140).');
    setCfg('meta',{g:Math.round(g)});save();dlg.close();render();toast(`Meta de proteína: ${Math.round(g)} g/dia`,before);return;
  }else if(k==='ddia'){
    const data=id,rows=[...frm.querySelectorAll('#ddMeals .dml')],keep=new Set();S.refeicoes=S.refeicoes||[];const novas=[];
    for(const r of rows){const nome=r.querySelector('.mn').value.trim(),gv=r.querySelector('.mg').value.trim(),g=Calc.parseNum(gv);
      if(!gv&&!nome){if(r.dataset.id)continue;else continue}
      if(g==null||!(g>0)||g>300)return err('Confira os gramas de proteína de cada refeição (ex.: 30).');
      if(r.dataset.id){keep.add(r.dataset.id);const o=S.refeicoes.find(x=>x.id===r.dataset.id);if(o){o.nome=nome;o.g=+g.toFixed(1)}}else novas.push({id:uid(),data,hora:'',g:+g.toFixed(1),nome})}
    S.refeicoes=S.refeicoes.filter(x=>isEx(x)||x.data!==data||keep.has(x.id)).concat(novas);
    const ader=(frm.querySelector('[name=ddAder]:checked')||{}).value||'',pl=$('ddPlantao').checked,sp={};
    frm.querySelectorAll('[data-sup]').forEach(c=>{if(c.checked)sp[c.dataset.sup]=true});
    const ex=(S.dieta||[]).find(x=>!isEx(x)&&x.data===data),agIn=$('ddAgua');
    if(ex||ader||pl||Object.keys(sp).length||(agIn&&+agIn.value>0)){
      const d=diaReg(data);if(ader)d.ader=ader;else delete d.ader;if(pl)d.plantao=true;else delete d.plantao;
      const sup={...(d.sup||{})};for(const x of supsAtivos())delete sup[x.id];Object.assign(sup,sp);if(Object.keys(sup).length)d.sup=sup;else delete d.sup;
      if(agIn){const want=Math.max(0,Math.round(+agIn.value||0)),ag={...(d.agua||{})};delete ag[APARELHO];const outros=Object.values(ag).reduce((a,v)=>a+(+v||0),0);
        if(want-outros>0)ag[APARELHO]=want-outros;if(Object.keys(ag).length)d.agua=ag;else delete d.agua}}
    save();dlg.close();render();toast(`${data===today()?'Hoje':fdw(data)}: alterações salvas`,before);return;
  }else if(k==='mod'){
    const nome=$('oNome').value.trim();if(!nome)return err('Dê um nome à modalidade.');
    if(S.mods.some(m=>Dados.normName(m.nome)===Dados.normName(nome)&&m.id!==id))return err('Já existe uma modalidade com esse nome.');
    const old=S.mods.find(x=>x.id===id)||{},o={...old,id:id||uid(),nome,cor:$('oCor').value,reg:$('oReg').value};
    if(id)S.mods[S.mods.findIndex(x=>x.id===id)]=o;else S.mods.push(o);
  }
  save();dlg.close();render();toast(id?'Alterações salvas':'Salvo',before);
});

/* ---------- actions ---------- */
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-a]');if(!b)return;
  const a=b.dataset.a,id=b.dataset.id;
  const del=(arr,msg)=>{const before=snap();S[arr]=S[arr].filter(x=>x.id!==id);save();render();toast(msg,before)};
  switch(a){
    case 'peso':open('peso');break;
    case 'meta-peso':open('meta');$('gTipo').value='medida';$('gTipo').onchange();$('gCampo').value='peso';$('gAlvo').value='';break;
    case 'new-modelo':open('modelo');break;case 'edit-modelo':open('modelo',id);break;
    case 'del-modelo':{const before=snap();S.modelos=(S.modelos||[]).filter(x=>x.id!==id);save();render();toast('Modelo excluído. Os treinos já salvos não mudam.',before);break}
    case 'add-ex':$('exRows').insertAdjacentHTML('beforeend',exRow());break;
    case 'add-exm':$('exRowsM').insertAdjacentHTML('beforeend',exRow({},false));break;
    case 'rm-ex':{const r=b.closest('.exr'),box=r.parentElement;if(box.children.length>1)r.remove();else r.querySelectorAll('input').forEach(i=>i.value='');exHints();break}
    case 'use-modelo':{const m=(S.modelos||[]).find(x=>x.id===id);if(!m)break;const ref={data:$('sData').value||today(),id:frm.dataset.id||undefined};
      $('exRows').innerHTML=(m.exs||[]).map(e=>{const p=Calc.previous(S.sess,e.n,ref);return exRow({...e,kg:p?p.kg:e.kg})}).join('')||exRow();
      frm.dataset.modelo=m.id;frm.querySelectorAll('[data-a=use-modelo]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.id===m.id)));$('mdNome').value=m.nome;exHints();break}
    case 'save-modelo':{const nome=$('mdNome').value.trim(),exs=readExs($('exRows')),mod=(frm.querySelector('[name=sMod]:checked')||{}).value;
      if(!nome){$('fErr').textContent='Dê um nome ao modelo (ex.: A).';$('mdNome').focus();break}if(!exs.length){$('fErr').textContent='Inclua pelo menos um exercício.';break}
      S.modelos=S.modelos||[];const ex=S.modelos.find(x=>!isEx(x)&&x.mod===mod&&Dados.normName(x.nome)===Dados.normName(nome));
      if(ex){ex.exs=exs;frm.dataset.modelo=ex.id}else{const o={id:uid(),nome,mod,exs};S.modelos.push(o);frm.dataset.modelo=o.id}
      save();renderModelos();renderKind({exs});$('fErr').textContent=ex?`Modelo ${nome} atualizado.`:`Modelo ${nome} salvo.`;break}
    case 'new-sess':open('sess');break;case 'edit-sess':open('sess',id);break;case 'del-sess':del('sess','Treino excluído');break;
    case 'new-med':open('med');break;case 'edit-med':open('med',id);break;case 'del-med':del('med','Medidas excluídas');break;
    case 'new-meta':open('meta');break;case 'edit-meta':open('meta',id);break;case 'del-meta':del('metas','Meta excluída');break;
    case 'new-mod':open('mod');break;case 'edit-mod':open('mod',id);break;
    case 'del-mod':{const n=S.sess.filter(s=>s.mod===id).length;if(n){toast(`Esta modalidade tem ${n} ${n==1?'treino':'treinos'}. Exclua ou mude esses treinos antes.`);break}const before=snap();S.mods=S.mods.filter(x=>x.id!==id);S.metas=S.metas.filter(g=>g.mod!==id);save();render();toast('Modalidade excluída',before);break}
    case 'close':dlg.close();break;
    case 'new-watch':open('watch');break;case 'edit-watch':open('watch',id);break;case 'del-watch':del('watch','Dia excluído');break;
    case 'imp-watch':open('wimp');break;
    case 'w-conv':{const l=Importa.diasParaConverter(S);if(!l.length){toast('Nada para converter');break}
      startPrev({fonte:'conv',conv:true,dias:{},pesos:{},treinos:[],ignoradas:[],somadas:{},repetidas:0,linhas:l.length,sessoes:l,total:l.length,erro:''});break}
    case 'ws-assoc':{const it=(S.sessoesWatch||[]).find(x=>x.id===b.dataset.id),sel=document.querySelector(`select[data-wsl="${CSS.escape(b.dataset.id)}"]`);if(!it||!sel)break;
      const before=snap(),e=wsEsc(sel.value),rel=Importa.aplicarSessoes(S,[it],{[it.id]:e},impCtx()),r=(rel.sessoes||[])[0];save();render();
      toast(!r?'O dia já tem sessões por hora; esta não foi associada':e.tipo==='criar'?`Treino de ${modOf(e.mod).nome} criado com ${fn(it.kcal,0)} kcal`:r.mant.length?`Associada; fica o seu: ${fn(r.mant[0].seu,0)} kcal`:`Associada: ${fn(it.kcal,0)} kcal no treino`,before);break}
    case 'ws-del':{const before=snap();S.sessoesWatch=(S.sessoesWatch||[]).filter(x=>x.id!==b.dataset.id);save();render();toast('Sessão descartada',before);break}
    case 'paste-watch':colarWatch();break;
    case 'd-fav':{const f=(S.favoritos||[]).find(x=>x.id===id);if(!f)break;const before=snap();lancar(f.g,f.nome,f.id);save();render();
      toast(`${f.nome}: +${gtxt(f.g)} · hoje ${gtxt(Dieta.proteina(DF(),today()))}`,before);break}
    case 'd-prot':open('dprot',b.dataset.d||'');break;
    case 'd-ader':{const v=b.dataset.v;toggleDia(d=>{if(d.ader===v)delete d.ader;else d.ader=v},d=>d.ader?`Aderência de hoje: ${Dieta.ADER[d.ader]}`:'Aderência de hoje desmarcada');break}
    case 'd-plantao':toggleDia(d=>{if(d.plantao)delete d.plantao;else d.plantao=true},d=>d.plantao?'Hoje marcado como plantão':'Hoje não é mais plantão');break;
    case 'd-sup':{const x=supsAtivos().find(y=>y.id===id);if(!x)break;toggleDia(d=>{const sp={...(d.sup||{})};if(sp[id])delete sp[id];else sp[id]=true;if(Object.keys(sp).length)d.sup=sp;else delete d.sup},d=>d.sup&&d.sup[id]?`${x.nome}: tomado hoje`:`${x.nome}: desmarcado`);break}
    case 'd-agua':{const ml=+b.dataset.ml;toggleDia(d=>{const ag={...(d.agua||{})};ag[APARELHO]=(+ag[APARELHO]||0)+ml;d.agua=ag},d=>`Água: +${ml} ml · hoje ${litros(Dieta.agua(d))}`);break}
    case 'd-meta':open('dmeta');break;
    case 'd-meta-sug':$('dmG').value=b.dataset.g;$('dmG').focus();break;
    case 'd-plano':open('dplano');break;
    case 'd-new-fav':open('dfav');break;case 'd-edit-fav':open('dfav',id);break;
    case 'd-del-fav':{const f=(S.favoritos||[]).find(x=>x.id===id);if(!f)break;const before=snap();S.favoritos=S.favoritos.filter(x=>x.id!==id);save();render();toast(`Favorito ${f.nome} excluído. As refeições já lançadas ficam.`,before);break}
    case 'd-new-sup':open('dsup');break;case 'd-edit-sup':open('dsup',id);break;
    case 'd-del-sup':{const x=(S.suplementos||[]).find(y=>y.id===id);if(!x)break;const before=snap();S.suplementos=S.suplementos.filter(y=>y.id!==id);save();render();toast(`Suplemento ${x.nome} saiu da lista`,before);break}
    case 'd-save-plano':{const before=snap();setCfg('plano',{texto:$('dPlanoTxt').value.replace(/\s+$/,'')});save();render();$('dPlanoMsg').textContent=Dieta.plano(S)?'Plano salvo. Ele aparece em “Ver meu plano”, no Início.':'Plano apagado.';toast('Plano alimentar salvo',before);break}
    case 'd-dia':open('ddia',b.dataset.d);break;
    case 'dd-add':$('ddMeals').insertAdjacentHTML('beforeend',ddRow());$('ddMeals').lastElementChild.querySelector('.mg').focus();break;
    case 'dd-rm':b.closest('.dml').remove();break;
    case 'd-mais':dDiasN+=30;renderDieta();break;
    case 'go-dieta-ajustes':if(dlg.open)dlg.close();location.hash='ajustes';setTimeout(()=>$('secDieta').scrollIntoView({block:'start'}),60);break;
    case 'watch-ajuda':open('wajuda');break;
    case 'wprev':case 'wnext':{const W=sortD(S.watch),i=W.findIndex(x=>x.data===b.dataset.d),j=i+(a==='wprev'?1:-1);if(W[j]){wSel=W[j].data;renderWatch()}break}
    case 'add-ativ':$('ativs').insertAdjacentHTML('beforeend',ativRow());$('ativs').lastElementChild.querySelector('input').focus();break;
    case 'rm-ativ':{const r=b.closest('.ativ');if($('ativs').children.length>1)r.remove();else r.querySelectorAll('input').forEach(i=>i.value='');break}
    case 'repeat':{const l=sortD(S.sess).find(s=>s.mod===(frm.querySelector('[name=sMod]:checked')||{}).value);if(!l){$('fErr').textContent='Ainda não há treino desta modalidade para repetir.';break}$('ativs').innerHTML=l.ativ.map(ativRow).join('')||ativRow();$('sDur').value=l.dur;$('fErr').textContent=`Copiado do treino de ${fdw(l.data)}.`;break}
    case 'cor':$('oCor').value=b.dataset.c;break;
    case 'clear-ex':{if(legacyEx()){open('danger','legacy');break}
      const before=snap(),n=exCount();for(const k of Dados.LISTS)S[k]=(S[k]||[]).filter(x=>!isEx(x));S.exemplo=false;S.exLegacy=false;save();render();
      toast(`${n} registros de exemplo removidos. Seus registros e as modalidades ficaram.`,before);break}
    case 'keep-all':S.exemplo=false;S.exLegacy=false;save();dlg.close();render();toast('Tudo mantido. O aviso de exemplo foi escondido.');break;
    case 'backup':doBackup('share');break;
    case 'backup-dl':doBackup('dl');break;
    case 'go-restore':location.hash='ajustes';setTimeout(()=>{$('secDados').scrollIntoView({block:'start'});$('impFile').focus()},60);break;
    case 'apply-upd':applyUpdate();break;
    case 'check-upd':checkUpdate();break;
    case 'copy-json':{const {txt,exp}=backupText();navigator.clipboard.writeText(txt).then(()=>{$('copyMsg').textContent='Backup copiado. Cole num lugar seguro (e-mail, notas).';markBackup(exp)},()=>{$('impTxt').value=txt;$('impTxt').select();$('copyMsg').textContent='Não consegui copiar sozinho. O texto está selecionado na caixa abaixo.'});break}
    case 'import-json':prepRestore($('impTxt').value,'');break;
    case 'wipe':open('danger','wipe');break;
  }
});
$('selMed2').addEventListener('change',e=>{S.ui.med=e.target.value;save();render()});
$('wRange').addEventListener('click',e=>{const b=e.target.closest('[data-r]');if(b){S.ui.wr=b.dataset.r;save();renderHome();drawPeso($('chPeso'))}});
$('selW').addEventListener('change',e=>{S.ui.wk=e.target.value;save();renderWatch()});
$('fMod').addEventListener('change',renderList);$('fBusca').addEventListener('input',renderList);
addEventListener('claude:export',e=>e.detail.setRows('#lista',sortD(S.sess).map(s=>({Data:s.data,Modalidade:modOf(s.mod).nome,'Duração (min)':String(s.dur),Esforço:s.esf?String(s.esf):'',Atividades:(s.ativ||[]).map(a=>a.n+(a.d?' — '+a.d:'')).join('; '),Anotações:s.obs||''}))));

/* ---------- backup ---------- */
function backupText(){const exp=new Date().toISOString();return {exp,txt:JSON.stringify({formato:'diario-de-treinos',versao:2,chave:K,exportado:exp,dados:{...S,lastBackup:exp,restoredHere:undefined}})}}
function markBackup(exp,msg){S.lastBackup=exp;save();render();if(msg){$('bkMsg').textContent=msg;if($('dBk'))$('dBk').textContent=msg;toast(msg)}}
async function doBackup(mode){
  const {txt,exp}=backupText(),name=`diario-de-treinos-backup-${today()}.json`;
  let file=null;try{file=new File([txt],name,{type:'application/json'})}catch(e){}
  if(mode!=='dl'&&file&&navigator.canShare){
    try{if(navigator.canShare({files:[file]})){await navigator.share({files:[file],title:'Backup do Diário de treinos'});markBackup(exp,'Backup compartilhado. Guarde o arquivo num lugar seguro.');return true}}
    catch(e){if(e&&e.name==='AbortError')return false}
  }
  try{const u=URL.createObjectURL(file||new Blob([txt],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),15000);markBackup(exp,`Backup salvo como ${name}.`);return true}
  catch(e){toast('Não consegui salvar o arquivo aqui. Use “Copiar como texto” em Ajustes.');return false}
}
let pendingRestore=null;
function parseBackup(t){let p;try{p=JSON.parse(String(t||'').trim())}catch(e){return null}
  const o=p&&p.dados&&typeof p.dados==='object'?p.dados:p;
  if(!o||!Array.isArray(o.sess)||!Array.isArray(o.mods))return null;
  const m=migrate(JSON.parse(JSON.stringify(o)));delete m.restoredHere;if(p.exportado)m.lastBackup=p.exportado;return m}
function prepRestore(t,name){const o=parseBackup(t);if(!o){$('impMsg').textContent='Esse arquivo não parece um backup deste app.';return}$('impMsg').textContent='';pendingRestore=o;open('restore',name)}
$('impFile').addEventListener('change',e=>{const f=e.target.files&&e.target.files[0];if(!f)return;f.text().then(t=>prepRestore(t,f.name),()=>{$('impMsg').textContent='Não consegui ler o arquivo.'});e.target.value=''});
function renderDados(){
  const d=daysSince(S.lastBackup);
  $('bkStatus').textContent=S.lastBackup?`Último backup: ${fiso(S.lastBackup)} (${d===0?'hoje':d===1?'há 1 dia':`há ${d} dias`}).`:'Nenhum backup salvo neste aparelho ainda.';
  const bw=backupWarn();$('bkNote').innerHTML=bw?`<div class="note"><span>${esc(bw)}</span><button class="sm pri" data-a="backup">Fazer backup</button></div>`:'';
  $('instState').textContent=isStandalone()?'Você está usando o app instalado. Se ele abriu vazio, restaure seu backup em Seus dados.':'Você está usando o app pelo navegador.';
  $('appVer').textContent=APP_VERSION;
  if(afterSave)renderSync(); // só depois que a sincronização foi montada
}

/* ---------- app offline e atualização ---------- */
let swReg=null,swWaiting=null,wantReload=false;
function showUpdate(w){swWaiting=w;$('upd').hidden=false}
function applyUpdate(){if(!swWaiting){location.reload();return}wantReload=true;swWaiting.postMessage('skipWaiting');setTimeout(()=>{if(wantReload)location.reload()},3000)}
function checkUpdate(){if(!swReg){$('updMsg').textContent='A atualização automática funciona só no app publicado (endereço https).';return}
  $('updMsg').textContent='Procurando…';swReg.update().then(()=>{setTimeout(()=>{$('updMsg').textContent=swReg.waiting||swReg.installing?'Versão nova encontrada.':'Você já está na versão mais recente.';if(swReg.waiting)showUpdate(swReg.waiting)},1200)},()=>{$('updMsg').textContent='Sem conexão. Tente de novo mais tarde.'})}
try{
  if('serviceWorker' in navigator&&window.isSecureContext&&/^https?:$/.test(location.protocol)&&window.top===window){
    navigator.serviceWorker.register('./sw.js').then(reg=>{
      swReg=reg;
      if(reg.waiting&&navigator.serviceWorker.controller)showUpdate(reg.waiting);
      reg.addEventListener('updatefound',()=>{const w=reg.installing;w&&w.addEventListener('statechange',()=>{if(w.state==='installed'&&navigator.serviceWorker.controller)showUpdate(w)})});
      document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')reg.update().catch(()=>{})});
    }).catch(()=>{});
    navigator.serviceWorker.addEventListener('controllerchange',()=>{if(wantReload){wantReload=false;location.reload()}});
  }
}catch(e){}

/* ---------- routing ---------- */
const VIEWS=['inicio','treinos','evolucao','watch','ajustes','dieta'],ALIAS={medidas:'evolucao',metas:'ajustes'};
function route(){const h=location.hash.slice(1),v=VIEWS.includes(h)?h:ALIAS[h]||'inicio';
  VIEWS.forEach(x=>$('v-'+x).hidden=x!==v);
  document.querySelectorAll('#tabs a,#top .gear,.tabbar a').forEach(a=>a.toggleAttribute('aria-current',a.getAttribute('href')==='#'+v));
  draw();if(h==='metas')setTimeout(()=>$('secMetas').scrollIntoView({block:'start'}),0)}
addEventListener('hashchange',()=>{route();scrollTo(0,0)});

/* ---------- sincronização entre aparelhos (Supabase) ----------
   Mesmo projeto e mesma conta do app Minhas finanças, tabela própria "treinos".
   A URL do projeto e a chave "publishable" são públicas por natureza: sozinhas não dão acesso a nada.
   Quem protege os dados é o login + as regras de acesso (RLS) do banco + a criptografia feita aqui no aparelho.
   Nomes próprios deste app (a origem github.io é dividida com outros apps): */
const SUPA={url:'https://nzqnetnhsjkhbljqylqx.supabase.co',key:'sb_publishable_WsQTAQhaEutzPY27Ob2wug_1OJ8yRUl'};
const SESS_KEY='diario-treinos.sessao',META_KEY='diario-treinos.sync',COPY_KEY='diario-treinos.copia.antesSync',IDB='diario-treinos';
const lsGet=k=>{try{return localStorage.getItem(k)}catch(e){return null}};
const lsSet=(k,v)=>{try{localStorage.setItem(k,v);return true}catch(e){return false}};
const lsDel=k=>{try{localStorage.removeItem(k)}catch(e){}};
const sessStore={get:()=>{try{return JSON.parse(lsGet(SESS_KEY)||'null')}catch(e){return null}},set:v=>{if(v)lsSet(SESS_KEY,JSON.stringify(v));else lsDel(SESS_KEY)}};
const client=Sync.createClient({url:SUPA.url,key:SUPA.key,store:sessStore});
const readMeta=()=>{try{return JSON.parse(lsGet(META_KEY)||'null')}catch(e){return null}};

// Chave de criptografia guardada no IndexedDB deste app como CryptoKey NÃO exportável.
// A frase-senha em si nunca é guardada.
const keyStore=(()=>{
  let p;
  const db=()=>p||(p=new Promise((res,rej)=>{const r=indexedDB.open(IDB,1);r.onupgradeneeded=()=>r.result.createObjectStore('chaves');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}));
  const run=async(mode,fn)=>{const d=await db();return new Promise((res,rej)=>{const t=d.transaction('chaves',mode),q=fn(t.objectStore('chaves'));t.oncomplete=()=>res(q&&q.result);t.onerror=()=>rej(t.error)})};
  return {get:k=>run('readonly',s=>s.get(k)),set:(k,v)=>run('readwrite',s=>s.put(v,k)),del:k=>run('readwrite',s=>s.delete(k))};
})();

let ck=null,lastPassword=null,syncSt={s:'off',msg:''},syncAt=0,paused=false,remoteDevice='';
const sess=()=>client.session();
const devName=()=>{const u=navigator.userAgent;
  if(/iPad/.test(u)||(/Macintosh/.test(u)&&navigator.maxTouchPoints>1))return 'iPad';
  if(/iPhone/.test(u))return 'iPhone';
  if(/Android/.test(u))return /Mobile/.test(u)?'Celular Android':'Tablet Android';
  if(/Windows/.test(u))return 'Computador Windows';
  if(/Mac/.test(u))return 'Mac';
  return 'Navegador'};
const hhmm=t=>{const d=new Date(t);return pad(d.getHours())+':'+pad(d.getMinutes())};
const plural=(n,a,b)=>n+' '+(n===1?a:b);
function countsTxt(st){const c=Dados.counts(st),p=[plural(c.sess,'treino','treinos'),plural(c.med,'medida','medidas')];
  if(c.metas)p.push(plural(c.metas,'meta','metas'));if(c.watch)p.push(plural(c.watch,'dia do Watch','dias do Watch'));
  if(c.refeicoes)p.push(plural(c.refeicoes,'refeição','refeições'));if(c.dieta)p.push(plural(c.dieta,'dia da dieta','dias da dieta'));
  p.push(plural(c.mods,'modalidade','modalidades'));return p.join(', ')}
const syncBlocked=()=>lockSave?'Os dados deste aparelho não puderam ser lidos. Restaure um backup antes de sincronizar.'
  :Dados.legacyBlocked(S)?'Antes de sincronizar, decida o que fazer com os dados de exemplo antigos (no aviso de exemplo, toque em “Começar do zero” ou “Manter tudo”). Exemplos nunca sobem para a nuvem.':'';

function setSt(s,msg){syncSt={s,msg:msg||''};renderSync()}
function renderSync(){
  if(!$('syncState'))return;
  const se=sess(),m=readMeta();
  const pending=!!(se&&m&&m.uid===se.user.id&&!lockSave&&Sync.canon(Dados.payload(S))!==m.base);
  let txt,btns=[];
  if(!se){
    txt=syncSt.msg||'Desligada. Seus dados ficam só neste aparelho.';
    btns=[['Entrar','pri',()=>openAuth()]];
  }else{
    const who=`Conta: ${se.user.email}. `;
    if(!ck){
      txt=who+(syncSt.msg||'Digite sua frase-senha para sincronizar este aparelho.');
      btns=[['Digitar frase-senha','pri',unlock],['Sair','ghost',logout]];
    }else{
      const T={running:'Sincronizando…',
        ok:syncAt?`Sincronizado às ${hhmm(syncAt)}.`+(pending?' Há mudanças esperando para enviar.':''):'Pronto para sincronizar.',
        offline:'Sem internet. As mudanças deste aparelho serão enviadas quando a conexão voltar.'+(syncAt?` Última sincronização às ${hhmm(syncAt)}.`:''),
        error:'Não foi possível sincronizar: '+syncSt.msg,
        paused:syncSt.msg,conflict:syncSt.msg,blocked:syncSt.msg,legacy:syncSt.msg,newer:syncSt.msg,off:syncSt.msg||'Pronto para sincronizar.'};
      txt=who+(T[syncSt.s]||'');
      btns=syncSt.s==='newer'?[['Atualizar o app','pri',()=>{if(swWaiting)applyUpdate();else location.reload()}],['Sair','ghost',logout]]:[[syncSt.s==='conflict'?'Escolher o que fica':syncSt.s==='blocked'?'Ver opções':syncSt.s==='paused'?'Continuar':'Sincronizar agora','pri',()=>syncNow(true)],['Sair','ghost',logout]];
    }
  }
  $('syncState').textContent=txt;
  const box=$('syncBtns');box.innerHTML='';
  btns.forEach(([label,cls,fn])=>{const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=label;b.onclick=fn;box.appendChild(b)});
}

/* diálogos */
document.addEventListener('click',e=>{const x=e.target.closest('[data-x]');if(x)x.closest('dialog').close()});
function choice(title,html,buttons){
  return new Promise(res=>{
    const d=$('choiceDlg'),box=$('chBtns');
    $('chTitle').textContent=title;$('chBody').innerHTML=html;box.innerHTML='';
    let val=null;
    buttons.forEach(b=>{if(b.hidden)return;
      const el=document.createElement('button');el.type='button';el.className=b.cls||'pri';el.textContent=b.label;
      // b.run roda dentro do toque (o navegador só permite baixar/compartilhar arquivo assim)
      el.onclick=()=>{val=b.v;if(b.run)val=b.run();d.close()};
      box.appendChild(el)});
    d.onclose=()=>res(val);
    d.showModal();
  });
}
function openPhrase(mode,text,check){
  return new Promise(res=>{
    const d=$('phraseDlg'),create=mode==='create',go=$('phGo'),label=create?'Criar e continuar':'Desbloquear';
    $('phTitle').textContent=create?'Criar frase-senha':'Digite sua frase-senha';
    $('phText').textContent=text;
    $('phBW').hidden=!create;$('phOkW').hidden=!create;
    $('phA').value='';$('phB').value='';$('phOk').checked=false;$('phShow').checked=false;
    $('phA').type=$('phB').type='password';
    $('phErr').textContent='';go.disabled=false;go.textContent=label;
    let ok=false;
    const fail=m=>{$('phErr').textContent=m};
    $('phraseForm').onsubmit=async e=>{
      e.preventDefault();
      const a=$('phA').value;
      if(create){
        const p=Sync.phraseProblem(a,lastPassword);if(p)return fail(p);
        if(a!==$('phB').value)return fail('As duas frases não são iguais.');
        if(!$('phOk').checked)return fail('Marque a caixa confirmando que entendeu que não há como recuperar a frase-senha.');
      }else if(!a)return fail('Digite a frase-senha.');
      go.disabled=true;go.textContent='Verificando…';fail('');
      let m;
      try{m=await check(a)}catch(x){m=netMsg(x)}
      go.disabled=false;go.textContent=label;
      if(m)return fail(m);
      ok=true;d.close();
    };
    d.onclose=()=>{$('phA').value='';$('phB').value='';res(ok)};
    d.showModal();$('phA').focus();
  });
}
$('phShow').addEventListener('change',e=>{$('phA').type=$('phB').type=e.target.checked?'text':'password'});

/* login: só entrar (os cadastros do projeto estão desligados; não há tela de cadastro aqui) */
const netMsg=x=>x&&x.code==='offline'?'Sem internet. Conecte-se e tente de novo.':(x&&x.message)||'Erro desconhecido';
function openAuth(){$('authErr').textContent='';$('aPass').value='';$('authDlg').showModal()}
$('authForm').addEventListener('submit',async e=>{
  e.preventDefault();
  const email=$('aEmail').value.trim(),pw=$('aPass').value,go=$('aGo');
  if(!email||!pw){$('authErr').textContent='Preencha e-mail e senha.';return}
  $('authErr').textContent='';go.disabled=true;
  try{await client.signIn(email,pw);lastPassword=pw;$('aPass').value='';$('authDlg').close();setSt('off');afterLogin()}
  catch(x){$('authErr').textContent=netMsg(x)}
  finally{go.disabled=false}
});
$('authDlg').addEventListener('close',()=>{$('aPass').value=''});

async function afterLogin(){
  const se=sess();if(!se)return;
  let saved=null;try{saved=await keyStore.get(se.user.id)}catch(e){}
  if(saved&&saved.key){ck={uid:se.user.id,key:saved.key,kdf:saved.kdf};renderSync();syncNow(true)}
  else unlock();
}
async function unlock(){
  const se=sess();if(!se)return;
  const uid=se.user.id;
  let row;
  try{row=await client.getRow()}
  catch(x){if(x.code==='auth')setSt('off',x.message);else{setSt('off',netMsg(x));toast(netMsg(x))}return}
  let done;
  if(row){
    done=await openPhrase('unlock','Digite a mesma frase-senha que você criou no primeiro aparelho em que sincronizou o Diário de treinos. Ela abre os dados criptografados da nuvem.',async phrase=>{
      const key=await Sync.deriveKey(phrase,row.enc.kdf);
      try{await Sync.open(key,row.enc,uid)}catch(x){return x.code==='bad-phrase'?'Frase-senha incorreta.':x.message}
      ck={uid,key,kdf:row.enc.kdf};return '';
    });
  }else{
    done=await openPhrase('create','Crie a frase-senha que vai criptografar seus treinos antes de irem para a nuvem. Você vai digitá-la uma vez em cada aparelho novo. Ela precisa ser diferente da senha de login.',async phrase=>{
      const kdf=Sync.newKdf();ck={uid,key:await Sync.deriveKey(phrase,kdf),kdf};return '';
    });
  }
  if(!done||!ck){renderSync();return}
  lastPassword=null;
  try{await keyStore.set(uid,{key:ck.key,kdf:ck.kdf})}catch(e){/* sem IndexedDB: pede a frase de novo na próxima vez */}
  paused=false;syncNow(true);
}
async function logout(){
  const se=sess(),m=readMeta();
  const pending=!!(se&&ck&&m&&m.uid===se.user.id&&Sync.canon(Dados.payload(S))!==m.base);
  const v=await choice('Sair da conta?',
    '<p>Neste aparelho, a sincronização para até você entrar de novo. O app Minhas finanças não é afetado: cada app tem o próprio login.</p>'+
    (pending?'<p><b>Há mudanças deste aparelho que ainda não foram para a nuvem.</b> Sincronize antes, ou saia mantendo os dados aqui.</p>'
            :'<p>Se apagar os dados deste aparelho, eles continuam na nuvem e voltam quando você entrar de novo com a frase-senha.</p>'),
    [{v:null,label:'Cancelar',cls:'ghost'},
     {v:'wipe',label:'Sair e apagar deste aparelho',cls:'ghost',hidden:pending||!m},
     {v:'keep',label:'Sair e manter os dados'}]);
  if(!v)return;
  const uid=se&&se.user.id;
  await client.signOut();
  ck=null;paused=false;syncAt=0;lsDel(META_KEY);
  if(uid){try{await keyStore.del(uid)}catch(e){}}
  if(v==='wipe'){lsDel(COPY_KEY);quiet=true;S={v:2,mods:[],sess:[],med:[],metas:[],watch:[],exemplo:false,ui:S.ui,lastBackup:S.lastBackup};save();quiet=false}
  setSt('off');render();
  toast(v==='wipe'?'Você saiu. Os dados deste aparelho foram apagados.':'Você saiu da conta. Os dados continuam neste aparelho.');
}

/* conflitos */
const KIND={sess:'Treino',med:'Medidas',metas:'Meta',mods:'Modalidade',watch:'Dia do Apple Watch',modelos:'Modelo de treino',mapaWatch:'Tipo do Apple Watch',refeicoes:'Refeição',dieta:'Dia da dieta',favoritos:'Favorito',suplementos:'Suplemento',dietaCfg:'Ajuste da dieta',sessoesWatch:'Sessão de treino do Watch',ajustes:'Ajuste'};
const FIELD={ws:'sessão do Watch',ini:'início',fim:'fim',horas:'horas com dados',g:'proteína (g)',ader:'aderência',plantao:'plantão',sup:'suplementos',agua:'água',hora:'hora',texto:'texto',on:'ligado',data:'data',mod:'modalidade',dur:'duração',esf:'esforço',kcal:'calorias',fc:'FC média',fcMax:'FC máxima',z:'zonas',ativ:'atividades',obs:'observações',
  nome:'nome',cor:'cor',tipo:'tipo',alvo:'alvo',campo:'medida',ini:'valor inicial',criada:'criada em',
  peso:'peso',gordura:'gordura',cintura:'cintura',peito:'peito',quadril:'quadril',braco:'braço',coxa:'coxa',
  kcalRep:'calorias em repouso',mov:'movimento',movMeta:'meta de movimento',exe:'exercício',exeMeta:'meta de exercício',pe:'em pé',peMeta:'meta em pé',passos:'passos',dist:'distância',
  fcr:'FC em repouso',vo2:'VO₂ máx',fcMin:'FC mínima',fcMed:'FC média',fcCam:'FC caminhando',vfc:'VFC',recup:'recuperação',
  sono:'sono',sonoMeta:'meta de sono',profundo:'sono profundo',essencial:'sono essencial',rem:'REM',acordado:'acordado',deitar:'hora de deitar',acordar:'hora de acordar'};
function descItem(key,v){
  if(v===undefined||v===null)return 'Apagado';
  switch(key){
    case 'sess':return `${modOf(v.mod).nome} · ${v.data?fdw(v.data):''} · ${v.dur?fdur(v.dur):'—'}${v.ativ&&v.ativ.length?` · ${plural(v.ativ.length,'atividade','atividades')}`:''}`;
    case 'med':return `${v.data?fdw(v.data):''}`+MEAS.filter(([k])=>v[k]!=null&&v[k]!=='').map(([k,l,u])=>` · ${l.toLowerCase()} ${fn(v[k])} ${u}`).join('');
    case 'metas':return v.tipo==='medida'?`Meta de medida · ${FIELD[v.campo]||v.campo} ${fn(v.alvo)}`:`${v.tipo==='minutos'?'Minutos':'Treinos'} por semana · ${fn(v.alvo,0)}${v.mod?' · '+modOf(v.mod).nome:''}`;
    case 'mods':return v.nome||'';
    case 'watch':return `${v.data?fdw(v.data):''}`+(v.passos!=null?` · ${fn(v.passos,0)} passos`:'')+(v.sono!=null?` · sono ${fhm(v.sono)}`:'')+(v.mov!=null?` · ${fn(v.mov,0)} kcal de movimento`:'');
    default:return JSON.stringify(v).slice(0,80);
  }
}
function diffFields(a,b){
  if(!a||!b||typeof a!=='object'||typeof b!=='object')return '';
  const ks=[...new Set([...Object.keys(a),...Object.keys(b)])].filter(k=>Sync.canon(a[k])!==Sync.canon(b[k]));
  return ks.length?' (diferença em: '+ks.map(k=>FIELD[k]||k).join(', ')+')':'';
}
function resolveDlg(conflicts){
  return new Promise(res=>{
    const d=$('conflictDlg'),other=remoteDevice?`Outro aparelho (${remoteDevice})`:'Outro aparelho';
    $('cfText').textContent=conflicts.length===1?'Um item foi mudado de jeitos diferentes neste aparelho e em outro. Escolha qual versão fica. O resto das mudanças já foi juntado sem perder nada.'
      :`${conflicts.length} itens foram mudados de jeitos diferentes neste aparelho e em outro. Escolha qual versão fica em cada um. O resto das mudanças já foi juntado sem perder nada.`;
    $('cfList').innerHTML=conflicts.map((c,i)=>{
      let l=descItem(c.key,c.local),r=descItem(c.key,c.remote);
      if(l===r){l+=diffFields(c.local,c.remote);r+=diffFields(c.remote,c.local)}
      return `<li><div class="k">${esc(KIND[c.key]||c.key)}</div>
        <label><input type="radio" name="cf${i}" value="local"><span>Este aparelho<small>${esc(l)}</small></span></label>
        <label><input type="radio" name="cf${i}" value="remote"><span>${esc(other)}<small>${esc(r)}</small></span></label></li>`;
    }).join('');
    let out=null;
    $('conflictForm').onsubmit=e=>{
      e.preventDefault();
      const ch=conflicts.map((c,i)=>(d.querySelector(`input[name="cf${i}"]:checked`)||{}).value);
      if(ch.some(x=>!x)){toast('Escolha uma versão em cada item');return}
      out=ch;d.close();
    };
    d.onclose=()=>res(out);
    d.showModal();
  });
}

/* motor */
const syncUi={
  beforeFirst:({local,remote})=>choice('Primeira sincronização deste aparelho',
    `<p>Antes de sincronizar, o app vai salvar um <b>backup .json</b> com os dados deste aparelho (${esc(countsTxt(local))}). Guarde o arquivo em um lugar seguro.</p>`+
    (remote?`<p>A nuvem já tem dados de outro aparelho (${esc(countsTxt(remote))}).</p>`:'<p>A nuvem ainda está vazia: os dados deste aparelho vão subir criptografados.</p>')+
    (exCount()?'<p>Itens de exemplo ficam só neste aparelho.</p>':''),
    [{v:false,label:'Agora não',cls:'ghost'},
     {v:true,label:'Salvar backup e continuar',run:()=>{lsSet(COPY_KEY,JSON.stringify(S));return doBackup('share')}}]).then(v=>!!v),
  chooseFirst:({local,remote})=>choice('Este aparelho e a nuvem têm dados diferentes',
    `<ul><li><b>Este aparelho:</b> ${esc(countsTxt(local))}</li><li><b>Nuvem:</b> ${esc(countsTxt(remote))}</li></ul>`+
    '<p><b>Juntar</b> mantém tudo dos dois lados (itens iguais não se repetem; modalidades de mesmo nome viram uma só). <b>Usar os da nuvem</b> troca os dados deste aparelho pelos da nuvem; os daqui ficam no backup que você acabou de salvar.</p>',
    [{v:null,label:'Cancelar',cls:'ghost'},{v:'cloud',label:'Usar os da nuvem',cls:'ghost'},{v:'merge',label:'Juntar os dois'}]),
  emptyLocal:({remote})=>choice('Este aparelho está sem dados',
    `<p>A nuvem tem ${esc(countsTxt(remote))}. Para proteger seus dados, um aparelho vazio <b>nunca</b> apaga o que está na nuvem.</p>`+
    '<p>Você pode trazer os dados da nuvem para cá, ou deixar como está (este aparelho fica sem sincronizar).</p>',
    [{v:null,label:'Deixar como está',cls:'ghost'},{v:'cloud',label:'Trazer os dados da nuvem'}]),
  resolve:conflicts=>resolveDlg(conflicts)
};
let quiet=false;
function makeEngine(){
  const uid=ck.uid,key=ck.key,kdf=ck.kdf;
  return Sync.createEngine({
    api:{getRow:async()=>{const r=await client.getRow();remoteDevice=r&&r.device||'';return r},
         insertRow:(e,d)=>client.insertRow(e,d),updateRow:(rev,e,d)=>client.updateRow(rev,e,d)},
    device:devName(),
    seal:s=>Sync.seal(key,kdf,s,uid),
    open:e=>Sync.open(key,e,uid),
    getLocal:()=>Dados.payload(S),
    setLocal:st=>{S=Dados.combine(S,st);undoSnap=null;$('undoBtn').hidden=true;quiet=true;save();quiet=false;render()},
    getMeta:()=>{const m=readMeta();return m&&m.uid===uid?{rev:m.rev,base:m.base}:null},
    setMeta:m=>{if(!lsSet(META_KEY,JSON.stringify({uid,rev:m.rev,base:m.base})))toast('Pouco espaço neste navegador para a sincronização')},
    normalize:Dados.normalize,tooNew:Dados.tooNew,adopt:Dados.adopt,auto:Dados.autoMerge,isEmpty:Dados.isEmpty,
    ui:syncUi
  });
}
const DONE_MSG={uploaded:'Dados enviados para a nuvem, criptografados',pulled:'Dados atualizados com os da nuvem',merged:'Mudanças deste e de outro aparelho foram juntadas'};
let running=null,again=false,soonT;
function syncNow(manual){
  if(!sess()||!ck){renderSync();return Promise.resolve()}
  const blk=syncBlocked();if(blk){setSt('legacy',blk);return Promise.resolve()}
  if(manual)paused=false;
  if(paused)return Promise.resolve();
  if(running){again=true;return running}
  setSt('running');
  running=(async()=>{
    try{
      const r=await makeEngine().run();
      if(r.status==='cancelled'){paused=true;setSt('paused','A primeira sincronização deste aparelho não foi concluída. Nada foi enviado.')}
      else if(r.status==='conflict'){paused=true;setSt('conflict','Há mudanças diferentes no mesmo item esperando sua escolha. Nada foi apagado.')}
      else if(r.status==='blocked'){paused=true;setSt('blocked','Este aparelho está sem dados e não vai apagar a nuvem.')}
      else{syncAt=Date.now();setSt('ok');if(DONE_MSG[r.status])toast(DONE_MSG[r.status]);else if(manual)toast('Tudo sincronizado');if(r.later)again=true}
    }catch(x){
      if(x.code==='offline')setSt('offline');
      else if(x.code==='too-new'){paused=true;setSt('newer','Os dados da nuvem foram gravados por uma versão mais nova do app. Atualize este aparelho para sincronizar; nada foi gravado na nuvem.');try{swReg&&swReg.update()}catch(e){}}
      else if(x.code==='auth'){ck=null;setSt('off',x.message)}
      else if(x.code==='bad-phrase'){const uid=ck&&ck.uid;ck=null;if(uid){try{await keyStore.del(uid)}catch(e){}}
        setSt('off','A frase-senha guardada neste aparelho não abre os dados da nuvem. Digite a frase-senha de novo.')}
      else setSt('error',x.message||'erro desconhecido');
    }finally{running=null;if(again){again=false;syncNow()}}
  })();
  return running;
}
function syncSoon(){if(quiet||!sess()||!ck)return;clearTimeout(soonT);soonT=setTimeout(()=>syncNow(),2500)}

function startSync(){
  afterSave=()=>{syncSoon();renderSync()};
  const se=sess();
  if(se)keyStore.get(se.user.id).then(k=>{if(k&&k.key){ck={uid:se.user.id,key:k.key,kdf:k.kdf};syncNow()}else renderSync()}).catch(()=>renderSync());
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncNow()});
  addEventListener('online',()=>syncNow());
  addEventListener('focus',()=>syncNow());
  setInterval(()=>{if(!document.hidden)syncNow()},120000);
  renderSync();
}

route();render();startSync();
}
