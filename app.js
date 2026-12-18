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
const fdur=m=>m<60?`${m} min`:`${Math.floor(m/60)}h${m%60?pad(m%60):''}`;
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
const mInfo=k=>MEAS.find(m=>m[0]===k)||MEAS[0];
const COLORS=['#2347d8','#e8892a','#2a9d8f','#c2185b','#4fb3e8','#7b4bd1','#8a6d3b','#d4a017','#5a5a5a','#e0442c'];

function seed(){
  let s=11;const r=()=>(s=(s*16807)%2147483647)/2147483647;
  const mods=[['Musculação','#2347d8'],['Corrida','#e8892a'],['Yoga','#2a9d8f'],['CrossFit','#c2185b']].map(([nome,cor])=>({id:uid()+nome.slice(0,2),nome,cor}));
  const [mu,co,yo,cf]=mods.map(m=>m.id);
  const plan={1:mu,2:co,3:yo,4:mu,5:cf,6:co};
  const sess=[],t=today();
  for(let i=76;i>=0;i--){
    const d=addD(t,-i),w=pd(d).getDay(),m=plan[w];
    if(!m||r()<.22)continue;
    const wk=Math.floor((76-i)/7);let ativ=[],dur=0,esf=6+Math.floor(r()*3);
    if(m===mu){const l=w===1;dur=55+Math.round(r()*15);
      ativ=l?[['Supino reto',`4×10 · ${fn(40+Math.floor(wk/2)*2)} kg`],['Remada curvada',`4×10 · ${fn(35+Math.floor(wk/3)*2.5)} kg`],['Desenvolvimento',`3×12 · ${14+Math.floor(wk/4)*2} kg`],['Rosca direta','3×12 · 12 kg']]
             :[['Agachamento livre',`4×8 · ${fn(60+Math.floor(wk/2)*2.5)} kg`],['Levantamento terra',`3×6 · ${80+Math.floor(wk/2)*5} kg`],['Afundo','3×10 cada perna'],['Prancha','3×45 s']];}
    else if(m===co){const km=(5+r()*3+wk*.12).toFixed(1).replace('.',',');const p=5.9-wk*.04;dur=Math.round(parseFloat(km.replace(',','.'))*p);
      ativ=[['Corrida contínua',`${km} km · ${Math.floor(p)}:${pad(Math.round(p%1*60))}/km`]];if(r()<.4)ativ.push(['Educativos de corrida','10 min']);}
    else if(m===yo){dur=50+Math.round(r()*10);esf=4;ativ=[['Vinyasa flow','40 min'],['Respiração e relaxamento','10 min']];}
    else {dur=50;ativ=[['Aquecimento + mobilidade','12 min'],['WOD — 21-15-9 thruster e barra',`${8+Math.floor(r()*3)}:${pad(Math.floor(r()*60))}`],['Clean',`5×3 · ${fn(50+Math.floor(wk/2)*2.5)} kg`]];esf=8+Math.floor(r()*2);}
    sess.push({id:uid()+i,ex:true,data:d,mod:m,dur,esf,kcal:Math.round(dur*(5.5+esf*.45)),fc:Math.round(112+esf*5+r()*8),...sessHRSample(dur,esf,r()),ativ:ativ.map(([n,d])=>({n,d})),obs:r()<.15?'Dormi pouco, rendimento abaixo.':''});
  }
  const med=[];
  for(let k=0;k<6;k++){const d=addD(t,-75+k*14);med.push({id:uid()+k,ex:true,data:d,peso:+(82.4-k*.62-r()*.3).toFixed(1),gordura:+(22.3-k*.42).toFixed(1),cintura:+(92-k*.9).toFixed(1),peito:+(101+k*.2).toFixed(1),quadril:+(100-k*.4).toFixed(1),braco:+(34.2+k*.14).toFixed(1),coxa:+(57.5+k*.1).toFixed(1)});}
  const metas=[{id:uid()+'a',ex:true,tipo:'sessoes',alvo:4,mod:''},{id:uid()+'b',ex:true,tipo:'minutos',alvo:240,mod:''},{id:uid()+'c',ex:true,tipo:'sessoes',alvo:2,mod:co},{id:uid()+'d',ex:true,tipo:'medida',campo:'peso',alvo:77,ini:82.4,criada:addD(t,-75)}];
  return {v:2,mods,sess,med,metas,watch:seedWatch(sess),exemplo:true,ui:{med:'peso',wk:'passos'}};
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

const APP_VERSION='2026.12.18-3';
let S,storeOk=true,lockSave=false,loadNote='';
/* Migração: aceita dados de qualquer versão anterior sem apagar campos.
   Dados antigos (sem "v") ganham v:2; se tinham exemplos, que não eram marcados, ficam com exLegacy. */
function migrate(o){
  for(const k of['mods','sess','med','metas','watch'])if(!Array.isArray(o[k]))o[k]=[];
  o.ui={med:'peso',wk:'passos',...(o.ui&&typeof o.ui==='object'?o.ui:{})};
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
const exCount=()=>[...S.sess,...S.med,...S.metas,...S.watch].filter(isEx).length;
const showEx=()=>legacyEx()||exCount()>0;
const ownCount=()=>legacyEx()?S.sess.length+S.med.length+S.watch.length:[...S.sess,...S.med,...S.watch].filter(x=>!isEx(x)).length;
const exTag=x=>isEx(x)?'<span class="exchip">exemplo</span>':'';
const isStandalone=()=>{try{return matchMedia('(display-mode: standalone)').matches||navigator.standalone===true}catch(e){return false}};
const daysSince=iso=>{const t=new Date(iso).getTime();return iso&&!isNaN(t)?Math.max(0,Math.floor((Date.now()-t)/864e5)):null};
const fiso=iso=>{const d=new Date(iso);return isNaN(d)?'':fdw(ymd(d))};
function backupWarn(){if(!ownCount())return '';const d=daysSince(S.lastBackup);
  if(d==null)return 'Você ainda não salvou um backup dos seus registros.';
  return d>14?`Seu último backup foi há ${d} dias.`:''}

const modOf=id=>S.mods.find(m=>m.id===id)||{nome:'Sem modalidade',cor:'#999'};
const sortD=a=>a.slice().sort((x,y)=>y.data.localeCompare(x.data));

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
  <div><div class="row" style="gap:4px 10px"><span class="chip" style="background:${esc(m.cor)}22"><i class="dot" style="background:${esc(m.cor)}"></i>${esc(m.nome)}</span>${exTag(s)}<span class="meta">${fdur(+s.dur)}${s.esf?` · esforço ${esc(s.esf)}/10`:''}${s.kcal?` · ${fn(s.kcal,0)} kcal`:''}${s.fc?` · FC média ${fn(s.fc,0)} bpm`:''}${s.fcMax?` · máx. ${fn(s.fcMax,0)} bpm`:''}</span></div>
  ${s.ativ?.length?`<ul>${s.ativ.map(a=>`<li><b>${esc(a.n)}</b>${a.d?`<span>${esc(a.d)}</span>`:''}</li>`).join('')}</ul>`:''}
  ${zoneBar(s.z)}
  ${s.obs?`<p class="obs">${esc(s.obs)}</p>`:''}</div>
  <div class="acts">${acts?`<button class="ic" data-a="edit-sess" data-id="${esc(s.id)}" aria-label="Editar treino">✎</button><button class="ic" data-a="del-sess" data-id="${esc(s.id)}" aria-label="Excluir treino">×</button>`:''}</div></div>`;
}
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
  $('hTitle').textContent=st.n?`${st.n} ${st.n==1?'treino':'treinos'} nesta semana`:'Nenhum treino nesta semana ainda';
  const last12=S.sess.filter(s=>s.data>=addD(cw,-77));
  const tot=last12.reduce((a,s)=>a+(+s.dur||0),0);
  $('hSub').textContent=S.sess.length?`Nas últimas 12 semanas: ${last12.length} treinos, ${fdur(tot)} de atividade.`:'Registre seu primeiro treino para começar a ver a evolução.';
  let streak=0;{let w=weekStats(cw).n?cw:addD(cw,-7);while(weekStats(w).n){streak++;w=addD(w,-7)}}
  const gS=S.metas.find(g=>g.tipo==='sessoes'&&!g.mod);
  const pts=S.med.filter(m=>m.peso!=null&&m.peso!=='').sort((a,b)=>a.data.localeCompare(b.data));
  const pw=pts.length?+pts[pts.length-1].peso:null,dw=pts.length>1?pw-pts[0].peso:null;
  $('figs').innerHTML=[
    ['Treinos na semana',st.n,gS?`de ${gS.alvo}`:''],
    ['Minutos na semana',st.min,''],
    ['Semanas seguidas',streak,streak==1?'semana':'semanas'],
    ['Peso atual',pw==null?'—':fn(pw),pw==null?'':`kg${dw!=null?` · ${dw>0?'+':'−'}${fn(Math.abs(dw))} desde ${fd(pts[0].data)}`:''}`]
  ].map(([a,b,c])=>`<div><span>${a}</span><strong>${esc(b)}</strong><small>${esc(c)}</small></div>`).join('');
  $('key').innerHTML=S.mods.map(m=>`<span><i style="background:${esc(m.cor)}"></i>${esc(m.nome)}</span>`).join('');
  // med selects
  for(const id of['selMed','selMed2'])$(id).innerHTML=MEAS.map(([k,n,u])=>`<option value="${k}"${S.ui.med===k?' selected':''}>${n} (${u})</option>`).join('');
  const mp=S.med.filter(m=>m[S.ui.med]!=null&&m[S.ui.med]!=='').sort((a,b)=>a.data.localeCompare(b.data));
  const [,mn,mu]=mInfo(S.ui.med);
  const dl=mp.length>1?`${mp[mp.length-1][S.ui.med]-mp[0][S.ui.med]>0?'+':'−'}${fn(Math.abs(mp[mp.length-1][S.ui.med]-mp[0][S.ui.med]))} ${mu} desde ${fd(mp[0].data)}`:'';
  $('medDelta').textContent=$('medDelta2').textContent=dl;
  // goals
  $('homeGoals').innerHTML=S.metas.length?S.metas.map(g=>goalHTML(g)).join('')+'<p><a href="#metas">Gerenciar metas</a></p>':empty('Defina uma meta para acompanhar aqui.','new-meta','Nova meta');
  $('goalList').innerHTML=S.metas.length?S.metas.map(g=>goalHTML(g,1)).join(''):empty('Nenhuma meta ainda. Que tal começar com 3 treinos por semana?','new-meta','Nova meta');
  // mod bars
  const from=addD(t,-29),agg=S.mods.map(m=>({m,v:S.sess.filter(s=>s.mod===m.id&&s.data>=from).reduce((a,s)=>a+(+s.dur||0),0),n:S.sess.filter(s=>s.mod===m.id&&s.data>=from).length})).sort((a,b)=>b.v-a.v);
  const mx=Math.max(1,...agg.map(a=>a.v));
  $('modBars').innerHTML=agg.some(a=>a.v)?agg.map(a=>`<div class="m"><span>${esc(a.m.nome)}</span><div class="bar"><i style="width:${a.v/mx*100}%;background:${esc(a.m.cor)}"></i></div><span>${fdur(a.v)} · ${a.n}×</span></div>`).join(''):empty('Sem treinos nos últimos 30 dias.');
  $('recent').innerHTML=S.sess.length?sortD(S.sess).slice(0,4).map(s=>sessHTML(s,1)).join(''):empty('Nenhum treino registrado.','new-sess','Registrar treino');
  renderList();renderMed();renderMods();renderWatch();renderDados();
}
function renderList(){
  const fm=$('fMod').value;
  $('fMod').innerHTML='<option value="">Todas</option>'+S.mods.map(m=>`<option value="${esc(m.id)}">${esc(m.nome)}</option>`).join('');
  $('fMod').value=S.mods.some(m=>m.id===fm)?fm:'';
  const q=$('fBusca').value.trim().toLowerCase();
  const l=sortD(S.sess).filter(s=>(!$('fMod').value||s.mod===$('fMod').value)&&(!q||[s.obs,...(s.ativ||[]).flatMap(a=>[a.n,a.d]),modOf(s.mod).nome].join(' ').toLowerCase().includes(q)));
  if(!l.length){$('lista').innerHTML=S.sess.length?empty('Nenhum treino encontrado com esses filtros.'):empty('Seu histórico aparece aqui.','new-sess','Registrar primeiro treino');return}
  let h='',cur='';
  for(const s of l){const w=wkStart(s.data);if(w!==cur){cur=w;const g=l.filter(x=>wkStart(x.data)===w);h+=`<div class="wk">Semana de ${fd(w)}<span>${g.length} ${g.length==1?'treino':'treinos'} · ${fdur(g.reduce((a,x)=>a+(+x.dur||0),0))}</span></div>`}h+=sessHTML(s,1)}
  $('lista').innerHTML=h;
}
function renderMed(){
  const l=sortD(S.med);
  $('tMed').innerHTML=l.length?`<thead><tr><th>Data</th>${MEAS.map(([,n,u])=>`<th>${n} (${u})</th>`).join('')}<th><span hidden>Ações</span></th></tr></thead><tbody>${l.map(m=>`<tr><td>${fdw(m.data)}${exTag(m)}</td>${MEAS.map(([k])=>`<td>${m[k]==null||m[k]===''?'':fn(m[k])}</td>`).join('')}<td><button class="ic" data-a="edit-med" data-id="${esc(m.id)}" aria-label="Editar medidas">✎</button><button class="ic" data-a="del-med" data-id="${esc(m.id)}" aria-label="Excluir medidas">×</button></td></tr>`).join('')}</tbody>`:'<tbody><tr><td>Nenhuma medida anotada ainda.</td></tr></tbody>';
}
function renderMods(){
  $('modList').innerHTML=S.mods.length?S.mods.map(m=>{const n=S.sess.filter(s=>s.mod===m.id).length;return `<div class="m"><i class="dot" style="background:${esc(m.cor)}"></i><b>${esc(m.nome)}</b><span>${n} ${n==1?'treino':'treinos'}</span><button class="ic" data-a="edit-mod" data-id="${esc(m.id)}" aria-label="Editar ${esc(m.nome)}">✎</button><button class="ic" data-a="del-mod" data-id="${esc(m.id)}" aria-label="Excluir ${esc(m.nome)}">×</button></div>`}).join(''):empty('Cadastre suas modalidades.','new-mod','Nova modalidade');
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
  lineChart(svg,S.med.filter(m=>m[k]!=null&&m[k]!=='').map(m=>({t:pd(m.data).getTime(),v:+m[k],d:m.data})).sort((a,b)=>a.t-b.t),un,g,'Sem anotações para esta medida');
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
function draw(){const F={weeks:drawWeeks,med:drawLine,med2:drawLine,wbars:drawWBars,wline:drawWLine,sleep:drawSleep,hr:drawHR,kcal:drawKcal};document.querySelectorAll('svg[data-chart]').forEach(s=>{if(!s.closest('section').hidden)F[s.dataset.chart](s)})}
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
function renderWatch(){
  $('ringCard').innerHTML=$('ringHome').innerHTML=ringCardHTML();
  $('wFigs').innerHTML=$('wFigsHome').innerHTML=wFigsHTML();
  $('selW').innerHTML=WK.map(([k,n,u])=>`<option value="${k}"${S.ui.wk===k?' selected':''}>${n} (${u})</option>`).join('');
  const W=sortD(S.watch),max=120;
  $('tWatch').innerHTML=W.length?`<thead><tr><th>Data</th><th>Movimento (kcal)</th><th>Exercício (min)</th><th>Em pé (h)</th><th>Calorias totais</th><th>Passos</th><th>Distância (km)</th><th>FC repouso</th><th>FC mín–máx</th><th>VFC (ms)</th><th>VO₂ máx.</th><th>Sono</th><th><span hidden>Ações</span></th></tr></thead><tbody>${W.slice(0,max).map(w=>`<tr><td>${fdw(w.data)}${closed3(w)?' ●':''}${exTag(w)}</td>${[['mov',0],['exe',0],['pe',0],['_kt',0],['passos',0],['dist',1],['fcr',0],['_fc',0],['vfc',0],['vo2',1]].map(([k,dg])=>k==='_kt'?`<td>${kTot(w)==null?'':fn(kTot(w),0)}</td>`:k==='_fc'?`<td>${has(w.fcMin)&&has(w.fcMax)?fn(w.fcMin,0)+'–'+fn(w.fcMax,0):''}</td>`:`<td>${has(w[k])?fn(w[k],dg)+(RING.some(r=>r[0]===k)&&has(w[k+'Meta'])?` / ${fn(w[k+'Meta'],0)}`:''):''}</td>`).join('')}<td>${sleepTot(w)==null?'':fhm(sleepTot(w))}</td><td><button class="ic" data-a="edit-watch" data-id="${esc(w.id)}" aria-label="Editar dia">✎</button><button class="ic" data-a="del-watch" data-id="${esc(w.id)}" aria-label="Excluir dia">×</button></td></tr>`).join('')}</tbody>`:'<tbody><tr><td>Nenhum dia anotado ainda.</td></tr></tbody>';
  $('tWatchMore').textContent=W.length>max?`Mostrando os ${max} dias mais recentes de ${W.length}.`:W.length?'● = três anéis fechados':'';
  const [k,,un,dg]=WK.find(x=>x[0]===S.ui.wk)||WK[0],pts=S.watch.filter(w=>wval(w,k)!=null).sort((a,b)=>a.data.localeCompare(b.data));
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
function drawWLine(svg){
  const [k,n,un]=WK.find(x=>x[0]===S.ui.wk)||WK[0];
  lineChart(svg,S.watch.filter(w=>wval(w,k)!=null).map(w=>({t:pd(w.data).getTime(),v:wval(w,k),d:w.data})).sort((a,b)=>a.t-b.t),un,null,`Sem dados de ${n.toLowerCase()} ainda`);
}
function importCSV(txt){
  const lines=String(txt||'').replace(/^\uFEFF/,'').replace(/\r/g,'').split('\n').filter(l=>l.trim());
  if(lines.length<2)return 'Escolha um arquivo ou cole o conteúdo, com a linha de cabeçalho e pelo menos um dia.';
  const dl=lines[0].includes('\t')?'\t':lines[0].includes(';')?';':',';
  const split=l=>{const o=[];let c='',q=false;for(const ch of l){if(ch==='"')q=!q;else if(ch===dl&&!q){o.push(c);c=''}else c+=ch}o.push(c);return o.map(x=>x.trim())};
  const norm=x=>x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\(.*?\)/g,'').replace(/[^a-z0-9]+/g,' ').trim();
  const MAP=[['data',/^(data|date|dia|day)/],['skip',/(in bed|na cama|em cama|inbed)/],['deitar',/(deitar|bedtime|hora de dormir|sleep start|inicio do sono)/],['acordar',/(hora de acordar|wake time|wake up|sleep end|fim do sono)/],['rem',/\brem\b/],['profundo',/(deep|profundo)/],['essencial',/(core|essencial)/],['acordado',/(awake|acordado)/],['sonoMeta',/((sono|sleep).*(meta|goal)|(meta|goal).*(sono|sleep))/],['sono',/(sono|sleep|asleep|dormi)/],['vfc',/(variabilidade|variability|hrv)/],['fcCam',/(caminhando|walking heart|walking hr|walking average)/],['recup',/(recuperacao|recovery)/],['kcalRep',/(energia em repouso|resting energy|basal|calorias em repouso)/],['kcalTot',/(total energy|energia total|calorias totais|total calories)/],['fcr',/((fc|frequencia cardiaca|heart rate|\bhr\b).*(repouso|resting)|(repouso|resting) (heart|hr|fc)|^(repouso|resting)$)/],['fcMin',/(heart rate|frequencia cardiaca|\bfc\b|\bhr\b).*\b(min|minima|minimo)\b/],['fcMax',/(heart rate|frequencia cardiaca|\bfc\b|\bhr\b).*\b(max|maxima|maximo)\b/],['fcMed',/(heart rate|frequencia cardiaca|\bfc\b)/],['vo2',/vo2/],['mov',/(movimento|move|active energy|energia ativa|calorias ativas|active calories)/],['exe',/(exercicio|exercise)/],['pe',/(em pe|stand)/],['passos',/(passos|steps|step count)/],['dist',/(distancia|distance)/]];
  const hdr=split(lines[0]),units=hdr.map(h=>/\bmin/i.test(h)?'min':/(\(|\b)(h|hr|hrs|hours|horas)(\)|\b)/i.test(h)?'h':'');
  const cols=hdr.map(hd=>{const h=norm(hd),m=MAP.find(([,re])=>re.test(h));if(!m||m[0]==='skip')return null;return m[0]!=='data'&&/(meta|goal)/.test(h)&&['mov','exe','pe'].includes(m[0])?m[0]+'Meta':m[0]});
  if(!cols.includes('data'))return 'Não encontrei a coluna de data na primeira linha.';
  if(cols.filter(c=>c&&c!=='data').length===0)return 'Não reconheci nenhuma coluna de dados (Movimento, Passos, FC em repouso…).';
  const num=(x,c)=>{x=String(x).replace(/[^\d,.\-]/g,'');if(!x)return null;if(c==='passos'||(dl===';'&&/^\d{1,3}(\.\d{3})+$/.test(x)))x=x.replace(/[.,]/g,'');if(x.includes(',')&&x.includes('.'))x=x.lastIndexOf(',')>x.lastIndexOf('.')?x.replace(/\./g,'').replace(',','.'):x.replace(/,/g,'');else x=x.replace(',','.');const n=parseFloat(x);return isNaN(n)?null:n};
  const dt=x=>{let m=/(\d{4})-(\d{1,2})-(\d{1,2})/.exec(x);if(m)return `${m[1]}-${pad(+m[2])}-${pad(+m[3])}`;m=/(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(x);return m?`${m[3]}-${pad(+m[2])}-${pad(+m[1])}`:null};
  const SUM=['kcalRep','kcalTot','mov','exe','pe','passos','dist','sono','profundo','essencial','rem','acordado'],DUR=SF.map(x=>x[0]),acc={};
  for(const l of lines.slice(1)){const v=split(l),d=dt(v[cols.indexOf('data')]||'');if(!d)continue;const o=acc[d]=acc[d]||{};
    cols.forEach((c,i)=>{if(!c||c==='data')return;if(c==='deitar'||c==='acordar'){const tm=parseTime(v[i]);if(tm)o[c]=tm;return}const n=DUR.includes(c)?parseDur(v[i],units[i]||(String(v[i]).includes(':')?'':'h')):num(v[i]??'',c);if(n==null)return;if(o[c]!=null&&c==='fcMin')o[c]=Math.min(o[c],n);else if(o[c]!=null&&c==='fcMax')o[c]=Math.max(o[c],n);else if(['fcMed','fcCam','vfc','fcr'].includes(c)){o._n=o._n||{};const k=o._n[c]=(o._n[c]||0)+1;o[c]=o[c]==null?n:o[c]+(n-o[c])/k}else o[c]=SUM.includes(c)&&o[c]!=null?o[c]+n:n});}
  const ds=Object.keys(acc);if(!ds.length)return 'Não encontrei datas válidas (use AAAA-MM-DD ou DD/MM/AAAA).';
  const lm=sortD(S.watch)[0]||{movMeta:500,exeMeta:30,peMeta:12,sonoMeta:450};let novos=0;
  for(const d of ds){const o=acc[d];delete o._n;if(o.kcalTot!=null){if(o.kcalRep==null&&o.mov!=null)o.kcalRep=Math.round(o.kcalTot-o.mov);delete o.kcalTot}for(const k of['dist'])if(o[k]!=null)o[k]=+o[k].toFixed(2);for(const k of['fcMed','fcCam','vfc','fcr'])if(o[k]!=null)o[k]=Math.round(o[k]);
    let w=S.watch.find(x=>x.data===d);if(w&&isEx(w)){S.watch=S.watch.filter(x=>x!==w);w=null}if(!w){w={id:uid(),data:d,movMeta:lm.movMeta,exeMeta:lm.exeMeta,peMeta:lm.peMeta,sonoMeta:lm.sonoMeta??450};S.watch.push(w);novos++}
    Object.assign(w,o);}
  wSel=[...ds].sort().pop();
  return {n:ds.length,novos};
}

/* ---------- forms ---------- */
const dlg=$('dlg'),frm=$('frm');
const opt=(v,l,sel)=>`<option value="${esc(v)}"${sel?' selected':''}>${esc(l)}</option>`;
const foot=`<p class="err" id="fErr"></p><footer><button type="button" class="ghost" data-a="close">Cancelar</button><button class="pri" type="submit">Salvar</button></footer>`;
const ativRow=(a={})=>`<div class="ativ"><input class="an" list="dlAtiv" placeholder="Exercício" aria-label="Exercício" value="${esc(a.n)}"><input class="ad" placeholder="Séries, carga, distância…" aria-label="Detalhe" value="${esc(a.d)}"><button type="button" class="ic" data-a="rm-ativ" aria-label="Remover atividade">×</button></div>`;
function open(kind,id){
  frm.dataset.kind=kind;frm.dataset.id=id||'';let h='',ft='';
  if(kind==='sess'){
    const s=S.sess.find(x=>x.id===id)||{data:today(),mod:S.mods[0]?.id,dur:60,ativ:[{}],obs:'',esf:''};
    const names=[...new Set(S.sess.flatMap(x=>(x.ativ||[]).map(a=>a.n)).filter(Boolean))];
    h=`<h2 style="margin:0">${id?'Editar treino':'Registrar treino'}</h2>
    <div class="f2"><label>Data<input type="date" id="sData" value="${esc(s.data)}" max="${today()}" required></label>
    <label>Modalidade<select id="sMod">${S.mods.map(m=>opt(m.id,m.nome,m.id===s.mod)).join('')}</select></label>
    <label>Duração (min)<input type="number" id="sDur" min="1" max="600" inputmode="numeric" value="${esc(s.dur)}"></label>
    <label>Esforço (1–10)<select id="sEsf">${opt('','—',!s.esf)}${Array.from({length:10},(_,i)=>opt(i+1,i+1,+s.esf===i+1)).join('')}</select></label>
    <label>Calorias ativas (kcal)<input type="number" id="sKcal" min="0" inputmode="numeric" value="${esc(s.kcal??'')}" placeholder="do Apple Watch"></label>
    <label>FC média (bpm)<input type="number" id="sFc" min="0" max="250" inputmode="numeric" value="${esc(s.fc??'')}" placeholder="do Apple Watch"></label>
    <label>FC máxima (bpm)<input type="number" id="sFcMax" min="0" max="250" inputmode="numeric" value="${esc(s.fcMax??'')}" placeholder="do Apple Watch"></label></div>
    <details${s.z?' open':''}><summary>Minutos em cada zona de FC (opcional)</summary><div class="f2" style="margin-top:8px">${[0,1,2,3,4].map(i=>`<label>Zona ${i+1}<input type="number" id="sZ${i}" min="0" inputmode="numeric" value="${esc(s.z?.[i]??'')}"></label>`).join('')}</div></details>
    <div><div class="row" style="justify-content:space-between;margin-bottom:6px"><b>Atividades</b>${id?'':'<button type="button" class="sm ghost" data-a="repeat">Repetir último desta modalidade</button>'}</div>
    <div id="ativs" style="display:grid;gap:8px">${(s.ativ?.length?s.ativ:[{}]).map(ativRow).join('')}</div>
    <button type="button" class="sm ghost" data-a="add-ativ" style="margin-top:8px">+ Atividade</button>
    <datalist id="dlAtiv">${names.map(n=>`<option value="${esc(n)}">`).join('')}</datalist></div>
    <label>Anotações<textarea id="sObs" rows="2">${esc(s.obs)}</textarea></label>`;
    if(!S.mods.length){toast('Cadastre uma modalidade primeiro');location.hash='ajustes';return}
  }else if(kind==='med'){
    const m=S.med.find(x=>x.id===id)||{data:today()};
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
    h=`<h2 style="margin:0">Importar dados do Apple Watch</h2>
    <p class="hint">Use um CSV com uma linha por dia — por exemplo, exportado por um app como o Health Auto Export, ou uma planilha sua. A primeira linha deve ter os nomes das colunas; reconheço nomes em português ou inglês: <code>Data, Movimento, Exercício, Em pé, Passos, Distância, FC em repouso, VO2 máx</code> (ou <code>Date, Active Energy, Exercise Time, Stand Hours, Step Count, Distance, Resting Heart Rate, VO2 Max</code>). Para o sono: <code>Sono, REM, Essencial, Profundo, Acordado, Hora de dormir, Hora de acordar</code> (ou <code>Sleep Analysis [Asleep/REM/Core/Deep/Awake]</code>), em horas, h:mm ou minutos (se o cabeçalho disser min). Para as calorias: <code>Calorias em repouso</code> (ou <code>Resting Energy</code>); com <code>Calorias totais</code>, o repouso é calculado. Para o coração: <code>FC em repouso, FC mínima, FC média, FC máxima, FC caminhando, Variabilidade, Recuperação</code> (ou <code>Heart Rate [Min/Avg/Max], Walking Heart Rate Average, Heart Rate Variability, Cardio Recovery</code>). Distância em km. Linhas do mesmo dia são somadas.</p>
    <label>Arquivo CSV<input type="file" id="wFile" accept=".csv,.txt,text/csv"></label>
    <label>…ou cole o conteúdo<textarea id="wTxt" rows="5" placeholder="Data;Movimento;Exercício;Em pé;Passos\n2026-12-16;540;42;12;9120"></textarea></label>`;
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
    <label>Cor<input type="color" id="oCor" value="${esc(m.cor)}" style="padding:4px;width:80px"></label>
    <div class="sw">${COLORS.map(c=>`<button type="button" data-a="cor" data-c="${c}" style="background:${c}" aria-label="Cor ${c}"></button>`).join('')}</div>`;
  }
  frm.innerHTML=h+(ft||foot);
  if(kind==='danger')$('dOk').onchange=()=>{$('dGo').disabled=!$('dOk').checked};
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
    const data=$('sData').value,dur=Math.round(+$('sDur').value);
    if(!data)return err('Informe a data.');if(!(dur>0))return err('Informe a duração em minutos.');
    const o={id:id||uid(),data,mod:$('sMod').value,dur,esf:$('sEsf').value?+$('sEsf').value:null,kcal:$('sKcal').value?Math.round(+$('sKcal').value):null,fc:$('sFc').value?Math.round(+$('sFc').value):null,fcMax:$('sFcMax').value?Math.round(+$('sFcMax').value):null,z:(()=>{const z=[0,1,2,3,4].map(i=>$('sZ'+i).value);return z.some(v=>v!=='')?z.map(v=>Math.round(+v||0)):null})(),obs:$('sObs').value.trim(),
      ativ:[...frm.querySelectorAll('.ativ')].map(r=>({n:r.querySelector('.an').value.trim(),d:r.querySelector('.ad').value.trim()})).filter(a=>a.n||a.d)};
    if(id)S.sess[S.sess.findIndex(x=>x.id===id)]=o;else S.sess.push(o);
  }else if(k==='med'){
    const data=$('mData').value;if(!data)return err('Informe a data.');
    const o={id:id||uid(),data};let any=0;
    for(const[m]of MEAS){const v=$('m_'+m).value;if(v!==''){o[m]=+(+v).toFixed(1);any=1}}
    if(!any)return err('Preencha pelo menos uma medida.');
    if(id)S.med[S.med.findIndex(x=>x.id===id)]=o;else S.med.push(o);
  }else if(k==='meta'){
    const tipo=$('gTipo').value,alvo=+$('gAlvo').value;if(!(alvo>0))return err('Informe um alvo maior que zero.');
    const o={id:id||uid(),tipo,alvo};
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
    let o={id:id||uid(),data,...f};
    if(dup&&isEx(dup)){o={id:dup.id,data,...f};if(id)S.watch=S.watch.filter(x=>x.id!==id)}
    else if(dup){o={...dup};if([...SF,...TF].some(([k])=>k!=='sonoMeta'&&f[k]!=null))for(const[k]of[...SF,...TF])if(k!=='sonoMeta')o[k]=null;for(const k in f)if(f[k]!=null)o[k]=f[k];if(id)S.watch=S.watch.filter(x=>x.id!==id)}
    const ix=S.watch.findIndex(x=>x.id===o.id);if(ix>=0)S.watch[ix]=o;else S.watch.push(o);
    wSel=data;
  }else if(k==='wimp'){
    const file=$('wFile').files[0];
    (file?file.text():Promise.resolve($('wTxt').value)).then(txt=>{
      const res=importCSV(txt);if(typeof res==='string')return err(res);
      save();dlg.close();render();toast(`${res.n} ${res.n==1?'dia importado':'dias importados'} (${res.novos} novos, ${res.n-res.novos} atualizados)`,before);
    },()=>err('Não consegui ler o arquivo.'));
    return;
  }else if(k==='mod'){
    const nome=$('oNome').value.trim();if(!nome)return err('Dê um nome à modalidade.');
    if(S.mods.some(m=>Dados.normName(m.nome)===Dados.normName(nome)&&m.id!==id))return err('Já existe uma modalidade com esse nome.');
    const o={id:id||uid(),nome,cor:$('oCor').value};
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
    case 'new-sess':open('sess');break;case 'edit-sess':open('sess',id);break;case 'del-sess':del('sess','Treino excluído');break;
    case 'new-med':open('med');break;case 'edit-med':open('med',id);break;case 'del-med':del('med','Medidas excluídas');break;
    case 'new-meta':open('meta');break;case 'edit-meta':open('meta',id);break;case 'del-meta':del('metas','Meta excluída');break;
    case 'new-mod':open('mod');break;case 'edit-mod':open('mod',id);break;
    case 'del-mod':{const n=S.sess.filter(s=>s.mod===id).length;if(n){toast(`Esta modalidade tem ${n} ${n==1?'treino':'treinos'}. Exclua ou mude esses treinos antes.`);break}const before=snap();S.mods=S.mods.filter(x=>x.id!==id);S.metas=S.metas.filter(g=>g.mod!==id);save();render();toast('Modalidade excluída',before);break}
    case 'close':dlg.close();break;
    case 'new-watch':open('watch');break;case 'edit-watch':open('watch',id);break;case 'del-watch':del('watch','Dia excluído');break;
    case 'imp-watch':open('wimp');break;
    case 'wprev':case 'wnext':{const W=sortD(S.watch),i=W.findIndex(x=>x.data===b.dataset.d),j=i+(a==='wprev'?1:-1);if(W[j]){wSel=W[j].data;renderWatch()}break}
    case 'add-ativ':$('ativs').insertAdjacentHTML('beforeend',ativRow());$('ativs').lastElementChild.querySelector('input').focus();break;
    case 'rm-ativ':{const r=b.closest('.ativ');if($('ativs').children.length>1)r.remove();else r.querySelectorAll('input').forEach(i=>i.value='');break}
    case 'repeat':{const l=sortD(S.sess).find(s=>s.mod===$('sMod').value);if(!l){$('fErr').textContent='Ainda não há treino desta modalidade para repetir.';break}$('ativs').innerHTML=l.ativ.map(ativRow).join('')||ativRow();$('sDur').value=l.dur;$('fErr').textContent=`Copiado do treino de ${fdw(l.data)}.`;break}
    case 'cor':$('oCor').value=b.dataset.c;break;
    case 'clear-ex':{if(legacyEx()){open('danger','legacy');break}
      const before=snap(),n=exCount();for(const k of['sess','med','metas','watch'])S[k]=S[k].filter(x=>!isEx(x));S.exemplo=false;S.exLegacy=false;save();render();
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
for(const id of['selMed','selMed2'])$(id).addEventListener('change',e=>{S.ui.med=e.target.value;save();render()});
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
const VIEWS=['inicio','treinos','evolucao','watch','ajustes'],ALIAS={medidas:'evolucao',metas:'ajustes'};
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
        paused:syncSt.msg,conflict:syncSt.msg,blocked:syncSt.msg,legacy:syncSt.msg,off:syncSt.msg||'Pronto para sincronizar.'};
      txt=who+(T[syncSt.s]||'');
      btns=[[syncSt.s==='conflict'?'Escolher o que fica':syncSt.s==='blocked'?'Ver opções':syncSt.s==='paused'?'Continuar':'Sincronizar agora','pri',()=>syncNow(true)],['Sair','ghost',logout]];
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
const KIND={sess:'Treino',med:'Medidas',metas:'Meta',mods:'Modalidade',watch:'Dia do Apple Watch'};
const FIELD={data:'data',mod:'modalidade',dur:'duração',esf:'esforço',kcal:'calorias',fc:'FC média',fcMax:'FC máxima',z:'zonas',ativ:'atividades',obs:'observações',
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
    normalize:Dados.normalize,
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
