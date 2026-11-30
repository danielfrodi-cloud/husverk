{
// ===== Stillingar =====
const CFG={url:'https://lsohrcajqcfrgofpmfkg.supabase.co',key:'sb_publishable_gUEs3XpDAOK_9zwZblcr7Q_d0MBu_Jv'};
const API=CFG.url+'/rest/v1/rpc/';
async function rpc(fn,args){
  const r=await fetch(API+fn,{method:'POST',headers:{apikey:CFG.key,'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify(args||{})});
  const txt=await r.text();let data=null;try{data=txt?JSON.parse(txt):null}catch(e){data=txt}
  if(!r.ok){const err=new Error((data&&data.message)||'Eitthvað fór úrskeiðis, reyndu aftur');err.code=data&&data.code;throw err}
  return data;
}
const LS={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}}};

// ===== Fastar =====
const TI={1:{n:'Þrif',p:40,c:'var(--t1)'},2:{n:'Mikilvægt',p:30,c:'var(--t2)'},3:{n:'Venjulegt',p:20,c:'var(--t3)'},4:{n:'Smáverk',p:10,c:'var(--t4)'}};
const DAYS=['Mánudagur','Þriðjudagur','Miðvikudagur','Fimmtudagur','Föstudagur','Laugardagur','Sunnudagur'];
const DS=['mán','þri','mið','fim','fös','lau','sun'];
const MN=['janúar','febrúar','mars','apríl','maí','júní','júlí','ágúst','september','október','nóvember','desember'];
const MS=['jan','feb','mar','apr','maí','jún','júl','ágú','sep','okt','nóv','des'];
const TITLES=['Nýliði','Lærlingur','Kústberi','Ryksugari','Sópmeistari','Heimilishetja','Goðsögn hússins'];
const COLORS=['#2f6fed','#d6457a','#e07b12','#7c4ddb','#12957a','#c0392b','#0e7490','#7a5c2e'];
const FQ={day:'Dagsverk',week:'Vikuverk',month:'Mánaðarverk'};

// ===== Dagsetningar (Ísland = UTC) =====
const D=s=>new Date(s+'T00:00:00Z');
const iso=d=>d.toISOString().slice(0,10);
const addDays=(s,n)=>{const d=D(s);d.setUTCDate(d.getUTCDate()+n);return iso(d)};
const dow=s=>(D(s).getUTCDay()+6)%7;
const monday=s=>addDays(s,-dow(s));
const monthStart=s=>s.slice(0,8)+'01';
const addMonths=(s,n)=>{const d=D(monthStart(s));d.setUTCMonth(d.getUTCMonth()+n);return iso(d)};
const monthEnd=s=>addDays(addMonths(s,1),-1);
const fmt=s=>`${+s.slice(8)}. ${MS[+s.slice(5,7)-1]}`;
const mname=s=>MN[+s.slice(5,7)-1];
const weekMonth=ws=>monthStart(addDays(ws,3));
function weeksOf(ms){let w=monday(ms);if(weekMonth(w)!==ms)w=addDays(w,7);const out=[];while(weekMonth(w)===ms){out.push(w);w=addDays(w,7)}return out}
const wnum=ws=>weeksOf(weekMonth(ws)).indexOf(ws)+1;
const wrange=ws=>`${fmt(ws)}–${fmt(addDays(ws,6))}`;
const wlabel=ws=>`Vika ${wnum(ws)} í ${mname(weekMonth(ws))}`;

const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const S={token:LS.get('husverk_token'),data:null,view:'idag',pick:null,login:null,members:null,busy:false};
let PM={};
const me=()=>PM[S.data.me];
const isParent=id=>PM[id]&&PM[id].role==='parent';
const lvl=xp=>Math.floor(xp/400)+1;
const title=l=>TITLES[Math.min(TITLES.length-1,Math.floor((l-1)/2))];
const crownSvg='<svg class="crown" viewBox="0 0 34 22" aria-label="Kóróna mánaðarmeistarans"><path d="M3 20h28l2-15-8 6-8-10-8 10-8-6z" fill="#ffc531" stroke="#8a5a00" stroke-width="1.5" stroke-linejoin="round"/><circle cx="17" cy="14" r="2.4" fill="#d6457a"/></svg>';
const dot=(id,sz)=>{const p=PM[id];if(!p)return '';const d=`<span class="dot" style="background:${esc(p.color)}${sz?`;width:${sz}px;height:${sz}px;font-size:${Math.round(sz/2.4)}px`:''}">${esc(ini(p))}</span>`;return X&&X.crown===id?`<span class="dotw">${d}${crownSvg}</span>`:d};
const ini=p=>{const ms=(S.data?S.data.members:S.members)||[];return ms.some(q=>q.id!==p.id&&q.name[0]===p.name[0])?p.name.slice(0,2):p.name[0]};
const nm=id=>PM[id]?esc(PM[id].name):'?';
function avatar(p){const c=esc(p.color);return `<svg viewBox="0 0 76 76" aria-hidden="true"><rect width="76" height="76" rx="24" fill="${c}"/><path d="M10 76c2-18 13-26 28-26s26 8 28 26z" fill="rgba(255,255,255,.9)"/><path d="M30 52l8 9 8-9" fill="${c}" opacity=".55"/><circle cx="38" cy="33" r="15" fill="#ffe0c4"/><path d="M23 31c0-11 7-17 15-17s15 6 15 17c-4-5-9-7-15-7s-11 2-15 7z" fill="#3b2a20"/><circle cx="33" cy="35" r="2" fill="#2a1d15"/><circle cx="43" cy="35" r="2" fill="#2a1d15"/><path d="M34 41q4 3 8 0" stroke="#2a1d15" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`}

// ===== Útreikningar =====
let X=null;
function derive(){
  const d=S.data,t=d.today,ws=monday(t),lws=addDays(ws,-7),ms=monthStart(t),pms=addMonths(ms,-1);
  const sum=(a,b)=>{const o={};d.members.forEach(m=>o[m.id]=0);d.ledger.forEach(l=>{if(l.day>=a&&l.day<=b&&l.member_id in o)o[l.member_id]+=l.amount});return o};
  const top=o=>{let b=null,v=0;for(const k in o)if(o[k]>v){v=o[k];b=k}return b};
  const week=sum(ws,addDays(ws,6)),last=sum(lws,addDays(lws,6)),month=sum(ms,monthEnd(ms)),pmonth=sum(pms,monthEnd(pms));
  const xp={};d.members.forEach(m=>xp[m.id]=Math.max(0,+(d.xp[m.id]||0)));
  X={t,ws,lws,ms,pms,week,last,month,pmonth,xp,sum,top,lastWinner:top(last),crown:top(pmonth),claim:d.claims.find(c=>c.week_start===lws)};
}
const pending=()=>S.data.chores.filter(c=>c.status==='pending');
const offered=()=>S.data.chores.filter(c=>c.status==='offered'&&!(c.freq==='day'&&c.due_date<X.t));
const mine=c=>c.assignee===S.data.me||c.partner===S.data.me;
const when=c=>c.freq==='week'?`${wlabel(c.due_date)} · ${wrange(c.due_date)}`:c.freq==='month'?`Mánaðarverk · ${mname(c.due_date)}`:(c.due_date===X.t?'Í dag':`${DS[dow(c.due_date)]} ${fmt(c.due_date)}`);
const open=c=>c.status==='todo'||c.status==='offered';

// ===== Spjöld =====
function card(c,o={}){
  const t=TI[c.tier],my=mine(c),kid=PM[c.assignee]&&PM[c.assignee].role==='child';
  const st={done:'<span class="tag d">Lokið</span>',pending:'<span class="tag p">Bíður samþykkis</span>',offered:'<span class="tag o">Á skiptimarkaði</span>',missed:'<span class="tag m">Ekki klárað</span>'}[c.status]||'';
  let a='';
  if(c.status==='todo'&&my){a+=`<button class="b go" data-a="done" data-id="${c.id}">Lokið</button>`;
    if(!c.partner&&c.assignee===S.data.me)a+=`<button class="b" data-a="team" data-id="${c.id}">Vinna saman</button>`;
    if(c.assignee===S.data.me)a+=`<button class="b" data-a="offer" data-id="${c.id}">Kemst ekki</button>`;}
  if(c.status==='offered'&&c.assignee===S.data.me)a+=`<button class="b" data-a="unoffer" data-id="${c.id}">Draga til baka</button>`;
  if(c.status==='offered'&&c.assignee!==S.data.me)a+=`<button class="b acc" data-a="take" data-id="${c.id}">Taka vaktina · +${t.p}</button>`;
  if(c.status==='pending'&&o.review&&isParent(S.data.me))a+=`<button class="b go" data-a="ok" data-id="${c.id}">Klárað</button><button class="b no" data-a="nok" data-id="${c.id}">Óklárað · −${t.p/2}</button>`;
  return `<div class="q ${c.status==='done'||c.status==='missed'?'done':''}"><div class="pip" style="background:${t.c}">${t.p}<small>${t.n}</small></div>
  <div><div class="qn">${esc(c.title)}</div>
  <div class="qm"><span>${when(c)}</span><span class="chip">${dot(c.assignee)}${nm(c.assignee)}</span>${c.partner?`<span class="chip">+ ${dot(c.partner)}${nm(c.partner)}</span>`:''}<span>${c.partner?t.p/2+' stig hvor':t.p+' stig'}</span>${c.status==='todo'&&kid?'<span>foreldri samþykkir</span>':''}${st}</div>
  ${a?`<div class="acts">${a}</div>`:''}</div></div>`;
}
function prow(c){
  const t=TI[c.tier],s={done:' · lokið',pending:' · bíður samþykkis',offered:' · á skiptimarkaði',missed:' · ekki klárað'}[c.status]||'';
  return `<div class="pr"><span class="s" style="background:${t.c}"></span><span><span class="nm">${esc(c.title)}</span> <span class="mute small">${t.p} stig${s}</span>${isParent(S.data.me)?` <button class="x" data-a="del" data-id="${c.id}">Eyða</button>`:''}</span><span class="chip">${dot(c.assignee)}${c.partner?dot(c.partner):''}<span>${nm(c.assignee)}${c.partner?' + '+nm(c.partner):''}</span></span></div>`;
}
const list=(cs,empty)=>cs.length?`<div class="list">${cs.map(c=>card(c)).join('')}</div>`:`<div class="empty">${empty}</div>`;

// ===== Skjáir =====
const V={
idag(){
  const C=S.data.chores,t=X.t;let h='';
  if(isParent(S.data.me)&&pending().length)h+=`<div class="banner"><span>${pending().length} ${pending().length===1?'verk bíður':'verk bíða'} samþykkis</span><button class="b pri" data-go="samthykki">Skoða</button></div>`;
  const late=C.filter(c=>mine(c)&&c.freq==='day'&&c.due_date<t&&c.status==='todo');
  const today=C.filter(c=>mine(c)&&c.freq==='day'&&c.due_date===t);
  const wk=C.filter(c=>mine(c)&&c.freq==='week'&&c.due_date===X.ws);
  const mo=C.filter(c=>mine(c)&&c.freq==='month'&&c.due_date===X.ms);
  const next=C.filter(c=>mine(c)&&c.freq==='day'&&c.due_date>t&&c.due_date<=addDays(t,7)&&c.status!=='done');
  h+=`<div class="row"><h2>${DAYS[dow(t)]} ${fmt(t)}</h2><span class="mute small">${today.filter(open).length?today.filter(open).length+' eftir í dag':''}</span></div>`;
  if(late.length)h+=`<h3 style="margin:4px 0 10px">Á eftir</h3>${list(late,'')}<div style="height:16px"></div>`;
  h+=list(today,'Engin dagsverk á þig í dag.');
  h+=`<div class="row sec"><h3>Vikuverk · ${wlabel(X.ws)}</h3></div>${list(wk,'Engin vikuverk á þig þessa viku.')}`;
  h+=`<div class="row sec"><h3>Mánaðarverk · ${mname(X.ms)}</h3></div>${list(mo,'Engin mánaðarverk á þig.')}`;
  if(next.length)h+=`<div class="row sec"><h3>Næstu daga</h3></div>${list(next,'')}`;
  const o=offered().filter(c=>c.assignee!==S.data.me);
  if(o.length)h+=`<div class="banner" style="margin-top:18px"><span>${o.length} ${o.length===1?'verk':'verk'} á skiptimarkaði</span><button class="b" data-go="skipti">Skoða</button></div>`;
  const all=C.filter(c=>c.freq==='day'&&c.due_date===t).sort((a,b)=>a.tier-b.tier);
  h+=`<div class="row sec"><h3>Allt heimilið í dag</h3></div>${all.length?all.map(prow).join(''):'<p class="mute small">Engin dagsverk skráð í dag.</p>'}`;
  return h;
},
plan(){
  const C=S.data.chores,ws=X.ws,load={},hard={};
  S.data.members.forEach(m=>{load[m.id]=0;hard[m.id]=0});
  C.filter(c=>(c.freq==='day'&&c.due_date>=ws&&c.due_date<=addDays(ws,6))||(c.freq==='week'&&c.due_date===ws)).forEach(c=>{const v=TI[c.tier].p;if(c.partner&&c.partner in load){load[c.assignee]+=v/2;load[c.partner]+=v/2}else if(c.assignee in load)load[c.assignee]+=v;if(c.tier===1&&c.assignee in hard)hard[c.assignee]++});
  const mx=Math.max(1,...Object.values(load));
  let h=`<div class="row"><h2>Planið</h2><button class="b pri" data-go="nytt">Bæta við verki</button></div>
  <div class="bal"><b>Álag þessa viku</b>${S.data.members.map(p=>`<div class="br"><span>${esc(p.name)}</span><div class="bar"><i style="width:${load[p.id]/mx*100}%;background:${esc(p.color)}"></i></div><span class="mute">${load[p.id]} stig · ${hard[p.id]} þrif</span></div>`).join('')}</div>
  <h2 style="margin:8px 0 12px">Dagsverk <span class="mute small">${wrange(ws)}</span></h2>`;
  for(let i=0;i<7;i++){const d=addDays(ws,i),cs=C.filter(c=>c.freq==='day'&&c.due_date===d).sort((a,b)=>a.tier-b.tier);
    h+=`<div class="day"><h3>${DAYS[i]} <span class="mute small">${fmt(d)}</span>${d===X.t?'<span class="tag d">Í dag</span>':''}</h3>${cs.map(prow).join('')||'<p class="mute small" style="margin:0">Engin verk.</p>'}</div>`}
  h+=`<h2 style="margin:28px 0 12px">Vikuverk <span class="mute small">${mname(X.ms)}</span></h2>`;
  weeksOf(X.ms).forEach(w=>{const cs=C.filter(c=>c.freq==='week'&&c.due_date===w).sort((a,b)=>a.tier-b.tier);
    h+=`<div class="day"><h3>Vika ${wnum(w)} <span class="mute small">${wrange(w)}</span>${w===ws?'<span class="tag d">Þessi vika</span>':''}</h3>${cs.map(prow).join('')||'<p class="mute small" style="margin:0">Engin vikuverk.</p>'}</div>`});
  const ms=C.filter(c=>c.freq==='month'&&c.due_date===X.ms).sort((a,b)=>a.tier-b.tier);
  h+=`<h2 style="margin:28px 0 12px">Mánaðarverk <span class="mute small">${mname(X.ms)}</span></h2>${ms.map(prow).join('')||'<p class="mute small">Engin mánaðarverk.</p>'}`;
  return h;
},
skipti(){
  return `<div class="row"><h2>Skiptimarkaður</h2></div><p class="mute small" style="margin-top:-4px">Kemstu ekki? Smelltu á „Kemst ekki“ á verkinu og þá lendir það hér. Sá sem tekur vaktina fær stigin, enginn aukabónus.</p>${list(offered(),'Engin verk á skiptimarkaði núna.')}`;
},
stig(){
  const w=X.week,order=S.data.members.slice().sort((a,b)=>w[b.id]-w[a.id]),mx=Math.max(1,...Object.values(w).map(Math.abs));
  const lw=X.lastWinner;
  return `<div class="row"><h2>Stig þessa viku</h2><span class="mute small">Lýkur sunnudag ${fmt(addDays(X.ws,6))} á miðnætti</span></div>
  <div class="lb">${order.map((p,i)=>`<div class="lr"><span class="rk">${i+1}</span>${dot(p.id,40)}<div><b>${esc(p.name)}</b> <span class="mute small">Lv ${lvl(X.xp[p.id])}</span><div class="bar"><i style="width:${Math.max(0,w[p.id])/mx*100}%;background:${esc(p.color)}"></i></div></div><span class="pts">${w[p.id]}</span></div>`).join('')}</div>
  <div class="prize"><div class="pip" style="background:var(--acc);color:var(--accInk)">★</div><div><b>Sigurvegari vikunnar velur einn hlut úr búðinni.</b><div class="mute small">${lw?`Síðasta vika: ${nm(lw)} vann með ${X.last[lw]} stig.`:'Stigin núllstillast á mánudögum en sagan geymist.'} Mánaðarmeistarinn ber kórónuna allan næsta mánuð.</div></div></div>
  <div class="acts" style="margin-top:16px"><button class="b pri" data-go="manudur">Mánaðaryfirlit</button><button class="b" data-go="bud">Búðin</button></div>`;
},
bud(){
  const lw=X.lastWinner,cl=X.claim,can=lw===S.data.me&&!cl,shop=S.data.shop;
  let ban=!lw?'Enginn vann síðustu viku. Sigurvegari þessarar viku velur á mánudaginn.':cl?`${nm(cl.member_id)} valdi: ${esc(cl.item_title)}`:can?`Þú vannst síðustu viku með ${X.last[lw]} stig. Veldu einn hlut!`:`${nm(lw)} vann síðustu viku og má velja einn hlut.`;
  return `<div class="row"><h2>Búðin</h2></div><div class="banner"><span>${ban}</span></div>
  ${shop.length?'':'<div class="empty">Búðin er tóm. Bættu við fyrsta hlutnum hér fyrir neðan.</div>'}
  <div class="shop">${shop.map(i=>`<div class="it ${S.pick===i.id?'pick':''}">${can?`<button class="b" style="text-align:left" data-pick="${i.id}"><b>${esc(i.title)}</b></button>`:`<b>${esc(i.title)}</b>`}${isParent(S.data.me)?`<button class="x" style="justify-self:start" data-a="rmitem" data-id="${i.id}">Fjarlægja</button>`:''}</div>`).join('')}</div>
  ${can&&S.pick?`<div class="acts" style="margin-top:16px"><button class="b acc" data-a="claim">Staðfesta valið</button></div>`:''}
  <h3 style="margin:26px 0 10px">Bæta hlut í búðina</h3>
  <form id="fs"><label>Hvað á að vera í boði?<input id="fsn" required maxlength="80" placeholder="Pizzukvöld að eigin vali"></label>
  <div><button class="b pri" type="submit">Setja í búðina</button></div></form>
  ${S.data.claims.length?`<h3 style="margin:26px 0 10px">Fyrri verðlaun</h3>${S.data.claims.slice(0,8).map(c=>`<div class="pr"><span></span><span>${esc(c.item_title)} <span class="mute small">${wlabel(c.week_start)}</span></span><span class="chip">${dot(c.member_id)}${nm(c.member_id)}</span></div>`).join('')}`:''}`;
},
samthykki(){
  if(!isParent(S.data.me))return `<h2>Samþykktir</h2><div class="empty" style="margin-top:14px">Aðeins foreldrar sjá samþykktir.</div>`;
  const ps=pending();
  return `<div class="row"><h2>Samþykktir</h2></div><p class="mute small" style="margin-top:-4px">Verk barnanna telja ekki fyrr en foreldri velur „Klárað“. „Óklárað“ gefur mínus upp á hálf stig verksins.</p>${ps.length?`<div class="list">${ps.map(c=>card(c,{review:true})).join('')}</div>`:'<div class="empty">Ekkert bíður samþykkis.</div>'}`;
},
manudur(){
  const sec=(ms,label)=>{
    const tot=X.sum(ms,monthEnd(ms)),order=S.data.members.slice().sort((a,b)=>tot[b.id]-tot[a.id]),mx=Math.max(1,...Object.values(tot));
    const ws=weeksOf(ms),champ=X.top(tot);
    const wk=w=>X.sum(w,addDays(w,6));
    return `<div class="row" style="margin-top:8px"><h2>${label}</h2><span class="mute small">${ws.length} vikur</span></div>
    ${champ?`<div class="champ"><span class="dotw" style="position:relative">${dot(champ,52)}</span><div><div class="small">${ms===X.ms?'Í forystu':'Mánaðarmeistari'}</div><b>${nm(champ)}</b><div class="small">${tot[champ]} stig</div></div></div>`:'<div class="empty">Engin stig enn.</div>'}
    <div class="mt">${order.map(p=>`<div class="mr"><span>${esc(p.name)}</span><div class="stk" style="width:${Math.max(0,tot[p.id])/mx*100}%">${ws.map((w,i)=>{const v=Math.max(0,wk(w)[p.id]);return v?`<i title="Vika ${i+1}: ${v}" style="flex:${v};background:${esc(p.color)};opacity:${1-i*.15}"></i>`:''}).join('')}</div><span class="pts" style="font-size:16px;text-align:right">${tot[p.id]}</span></div>`).join('')}</div>
    <div class="tw" style="margin-top:14px"><table><thead><tr><th>Vika</th><th>Sigurvegari</th><th>Stig</th><th>Valdi</th></tr></thead><tbody>
    ${ws.map(w=>{const s=wk(w),win=X.top(s),c=S.data.claims.find(c=>c.week_start===w);return `<tr><td class="n">${wnum(w)} <span class="mute">${wrange(w)}</span></td><td>${win?`<span class="chip">${dot(win)}${nm(win)}</span>`:'<span class="mute">–</span>'}</td><td class="n">${win?s[win]:''}</td><td>${c?esc(c.item_title):'<span class="mute">–</span>'}</td></tr>`}).join('')}
    </tbody></table></div>`};
  return sec(X.ms,`${mname(X.ms)[0].toUpperCase()+mname(X.ms).slice(1)} (í gangi)`)+`<div style="height:24px"></div>`+sec(X.pms,mname(X.pms)[0].toUpperCase()+mname(X.pms).slice(1));
},
nytt(){
  return `<h2>Bæta við verki</h2><p class="mute small">Allir geta bætt við verkum, líka óvæntum eins og sprunginni peru.</p>
  <form id="f"><label>Hvað þarf að gera?<input id="fn" required maxlength="80" placeholder="Tæma uppþvottavélina"></label>
  <label>Flokkur<select id="ft">${[1,2,3,4].map(i=>`<option value="${i}" ${i===3?'selected':''}>${TI[i].n} · ${TI[i].p} stig</option>`).join('')}</select></label>
  <label>Tegund verks<select id="ff"><option value="day">Dagsverk</option><option value="week">Vikuverk</option><option value="month">Mánaðarverk</option></select></label>
  <div id="fsub">${sub('day')}</div>
  <label>Hver tekur það?<select id="fw"><option value="">Slembið, jafnað eftir álagi</option>${S.data.members.map(p=>`<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></label>
  <span class="hint">Flokkurinn ræður stigunum. Verk barna fara til samþykkis hjá foreldri.</span>
  <div><button class="b pri" type="submit">Setja á planið</button></div></form>`;
},
stillingar(){
  const p=isParent(S.data.me);
  let h=`<h2>Stillingar</h2>
  <h3 style="margin:18px 0 10px">Mitt aðgangsorð</h3>
  <form id="fp"><label>Nýtt aðgangsorð<input id="fp1" type="password" minlength="4" required autocomplete="new-password"></label><label>Aftur<input id="fp2" type="password" minlength="4" required autocomplete="new-password"></label><div><button class="b pri" type="submit">Breyta aðgangsorði</button></div></form>
  <div class="acts" style="margin-top:16px"><button class="b no" data-a="logout">Skrá út</button></div>`;
  if(p){h+=`<h3 style="margin:28px 0 4px">Heimilisfólk</h3><p class="mute small" style="margin:0 0 6px">Foreldrar samþykkja verk barna og geta breytt hlutverkum.</p>
  ${S.data.members.map(m=>`<div class="mem">${dot(m.id,40)}<div><b>${esc(m.name)}</b> <span class="mute small">${m.role==='parent'?'foreldri':'barn'}${m.has_password?'':' · hefur ekki skráð sig inn'}</span>
  <div class="acts">${m.role==='child'?`<button class="b" data-a="role" data-id="${m.id}" data-r="parent">Gera að foreldri</button>`:m.id!==S.data.me?`<button class="b" data-a="role" data-id="${m.id}" data-r="child">Gera að barni</button>`:''}${m.has_password&&m.id!==S.data.me?`<button class="b" data-a="reset" data-id="${m.id}">Endurstilla aðgangsorð</button>`:''}</div></div></div>`).join('')}
  <h3 style="margin:28px 0 10px">Bæta við heimilismanni</h3>
  <form id="fm"><label>Nafn<input id="fmn" required maxlength="30"></label><label>Hlutverk<select id="fmr"><option value="child">Barn</option><option value="parent">Foreldri</option></select></label>
  <label>Litur<select id="fmc">${COLORS.map((c,i)=>`<option value="${c}">Litur ${i+1}</option>`).join('')}</select></label><div><button class="b pri" type="submit">Bæta við</button></div></form>`}
  return h;
}};
function sub(f){
  if(f==='day')return `<label>Dagur<select id="fd">${[0,1,2,3,4,5,6].map(i=>{const d=addDays(X.t,i);return `<option value="${d}">${DAYS[dow(d)]} ${fmt(d)}${i===0?' (í dag)':''}</option>`}).join('')}</select></label>`;
  if(f==='week')return `<label>Vika<select id="fd">${[0,1,2,3,4].map(i=>{const w=addDays(X.ws,7*i);return `<option value="${w}">${wlabel(w)} · ${wrange(w)}</option>`}).join('')}</select></label>`;
  return `<label>Mánuður<select id="fd"><option value="${X.ms}">${mname(X.ms)} (þessi mánuður)</option><option value="${addMonths(X.ms,1)}">${mname(addMonths(X.ms,1))}</option></select></label>`;
}

// ===== Slembiúthlutun sem jafnar álag =====
function autoAssign(freq,due,tier){
  const C=S.data.chores,load={},hard={};S.data.members.forEach(m=>{load[m.id]=0;hard[m.id]=0});
  const ws=monday(due),ms=monthStart(due);
  C.filter(c=>freq==='month'?(c.freq==='month'&&c.due_date===ms):((c.freq==='day'&&monday(c.due_date)===ws)||(c.freq==='week'&&c.due_date===ws))).forEach(c=>{if(c.assignee in load){load[c.assignee]+=TI[c.tier].p;if(c.tier===1)hard[c.assignee]++}});
  let best=null,bs=1e9;S.data.members.forEach(m=>{const s=load[m.id]+(tier===1?hard[m.id]*45:0)+Math.random()*25;if(s<bs){bs=s;best=m.id}});
  return best;
}

// ===== Teikning =====
const NAV=[['idag','Í dag','<path d="M4 12l5 5L20 6"/>'],['plan','Planið','<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>'],['skipti','Skipti','<path d="M4 8h14l-4-4M20 16H6l4 4"/>'],['stig','Stig','<path d="M6 20V10M12 20V4M18 20v-7"/>'],['bud','Búðin','<path d="M4 8h16l-1 12H5z"/><path d="M9 8a3 3 0 0 1 6 0"/>'],['samthykki','Samþykktir','<path d="M12 3l8 4v5c0 5-4 8-8 9-4-1-8-4-8-9V7z"/><path d="M9 12l2 2 4-4"/>'],['manudur','Mánaðaryfirlit','<path d="M4 20h16M7 16V9M12 16V5M17 16v-4"/>'],['nytt','Bæta við verki','<path d="M12 5v14M5 12h14"/>'],['stillingar','Stillingar','<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>']];
const $=id=>document.getElementById(id);
function hero(){
  const p=me(),xp=X.xp[p.id],l=lvl(xp),into=xp%400,w=X.week;
  const rank=1+S.data.members.filter(q=>w[q.id]>w[p.id]).length;
  return `<div class="top"><span class="brand">Húsverkaleikurinn</span><button class="gear" data-go="stillingar" aria-label="Stillingar"><svg viewBox="0 0 24 24">${NAV[8][2]}</svg></button></div>
  <div class="char"><div class="av">${avatar(p)}${X.crown===p.id?crownSvg:''}<span class="lv">Lv ${l}</span></div>
  <div><h1>${esc(p.name)}</h1><div class="ttl">${title(l)} · ${p.role==='parent'?'foreldri':'barn'}</div><div class="xp"><i style="width:${into/4}%"></i></div><div class="xpl">${into} / 400 XP að Lv ${l+1}</div></div>
  <div class="wk"><b>${w[p.id]}</b><span>stig þessa viku<br>${rank}. sæti</span></div></div>`;
}
function render(){
  if(!S.token||!S.data){renderLogin();return}
  derive();
  $('app').hidden=false;$('login').hidden=true;
  $('hero').innerHTML=hero();
  $('view').innerHTML=(V[S.view]||V.idag)();
  const pc=pending().length,oc=offered().filter(c=>c.assignee!==S.data.me).length,par=isParent(S.data.me);
  const bd=id=>id==='samthykki'&&pc&&par?`<span class="badge">${pc}</span>`:id==='skipti'&&oc?`<span class="badge">${oc}</span>`:id==='idag'&&pc&&par?`<span class="badge">${pc}</span>`:'';
  $('side').innerHTML=`<span class="brand">Húsverkaleikurinn</span>`+NAV.filter(n=>n[0]!=='samthykki'||par).map(([id,l,i])=>`<button class="nv ${S.view===id?'on':''}" data-go="${id}"><svg viewBox="0 0 24 24">${i}</svg>${l}${id==='idag'?'':bd(id)}</button>`).join('');
  $('tabs').innerHTML=NAV.slice(0,5).map(([id,l,i])=>`<button class="tab ${S.view===id||(id==='stig'&&S.view==='manudur')||(id==='idag'&&S.view==='samthykki')?'on':''}" data-go="${id}"><svg viewBox="0 0 24 24">${i}</svg>${l}${bd(id)}</button>`).join('');
  const f=$('f');if(f){f.addEventListener('submit',addChore);$('ff').addEventListener('change',e=>{$('fsub').innerHTML=sub(e.target.value)})}
  const fs=$('fs');if(fs)fs.addEventListener('submit',e=>{e.preventDefault();const t=$('fsn').value.trim();if(t)act(()=>rpc('add_shop_item',{p_token:S.token,p_title:t}),`${t} er komið í búðina`)});
  const fp=$('fp');if(fp)fp.addEventListener('submit',e=>{e.preventDefault();if($('fp1').value!==$('fp2').value){toast('Aðgangsorðin eru ekki eins');return}act(()=>rpc('change_password',{p_token:S.token,p_password:$('fp1').value}),'Aðgangsorðinu var breytt')});
  const fm=$('fm');if(fm)fm.addEventListener('submit',e=>{e.preventDefault();act(()=>rpc('add_member',{p_token:S.token,p_name:$('fmn').value.trim(),p_role:$('fmr').value,p_color:$('fmc').value}),'Heimilismanni bætt við')});
}
function renderLogin(){
  $('app').hidden=true;$('login').hidden=false;
  const ms=S.members;
  if(!ms){$('login').innerHTML=`<div class="pad"><h1>Húsverkaleikurinn</h1><p class="load" style="color:#fff">Hleð…</p></div>`;return}
  const p=ms.find(m=>m.id===S.login);
  $('login').innerHTML=`<div class="pad"><h1>Húsverkaleikurinn</h1><p>Hver ert þú?</p>
  <div class="who5">${ms.map(m=>`<button class="wb ${m.id===S.login?'on':''}" data-login="${m.id}"><span class="av">${avatar(m)}</span>${esc(m.name)}</button>`).join('')}</div>
  ${p?`<form class="lf" id="fl"><h3 style="margin-bottom:12px">${p.has_password?`Hæ ${esc(p.name)}!`:`Velkomin(n), ${esc(p.name)}! Veldu þér aðgangsorð`}</h3>
  <label>${p.has_password?'Aðgangsorð':'Nýtt aðgangsorð (minnst 4 stafir)'}<input id="lp1" type="password" minlength="4" required autocomplete="${p.has_password?'current-password':'new-password'}"></label>
  ${p.has_password?'':'<label style="margin-top:10px">Aftur<input id="lp2" type="password" minlength="4" required autocomplete="new-password"></label>'}
  <div class="err" id="lerr" role="alert"></div><button class="b pri" type="submit" style="width:100%">Skrá inn</button></form>`:''}</div>`;
  const fl=$('fl');if(fl){$('lp1').focus();fl.addEventListener('submit',async e=>{e.preventDefault();
    if(!p.has_password&&$('lp1').value!==$('lp2').value){$('lerr').textContent='Aðgangsorðin eru ekki eins';return}
    try{$('lerr').textContent='';const t=await rpc('login',{p_member:p.id,p_password:$('lp1').value});S.token=t;LS.set('husverk_token',t);S.view='idag';try{history.replaceState(null,'','#idag')}catch(e){}await load()}catch(err){$('lerr').textContent=err.message}})}
}
let tt;function toast(m){const t=$('toast');t.textContent=m;t.hidden=false;clearTimeout(tt);tt=setTimeout(()=>t.hidden=true,2600)}
async function load(){
  try{S.data=await rpc('get_state',{p_token:S.token});PM=Object.fromEntries(S.data.members.map(m=>[m.id,m]));render()}
  catch(e){if(e.code==='28000'){logout();return}toast(e.message);if(!S.data)renderLoginList()}
}
async function renderLoginList(){try{S.members=await rpc('members_public',{});}catch(e){toast('Næ ekki sambandi við gagnagrunninn')}renderLogin()}
function logout(){if(S.token)rpc('logout',{p_token:S.token}).catch(()=>{});S.token=null;S.data=null;S.login=null;LS.set('husverk_token',null);renderLoginList()}
async function act(fn,msg){if(S.busy)return;S.busy=true;try{const r=await fn();if(msg)toast(typeof msg==='function'?msg(r):msg);await load()}catch(e){if(e.code==='28000')logout();else toast(e.message)}finally{S.busy=false}}
function go(v){S.view=v;S.pick=null;try{history.replaceState(null,'','#'+v)}catch(e){}render();window.scrollTo(0,0)}
function addChore(e){e.preventDefault();
  const title=$('fn').value.trim();if(!title)return;
  const tier=+$('ft').value,freq=$('ff').value,due=$('fd').value,who=$('fw').value||autoAssign(freq,due,tier);
  act(()=>rpc('add_chore',{p_token:S.token,p_title:title,p_tier:tier,p_freq:freq,p_due:due,p_assignee:who}),`${FQ[freq]} sett á ${PM[who].name}: ${title}`).then(()=>{if(S.view==='nytt')go('plan')});
}
function sheet(html){$('sheetIn').innerHTML=html;$('sheet').hidden=false}
function closeSheet(){$('sheet').hidden=true}
const C=id=>S.data.chores.find(c=>c.id===+id);

document.addEventListener('click',e=>{
  const lg=e.target.closest('[data-login]');if(lg){S.login=lg.dataset.login;renderLogin();return}
  const g=e.target.closest('[data-go]');if(g){go(g.dataset.go);return}
  const pk=e.target.closest('[data-pick]');if(pk){S.pick=+pk.dataset.pick;render();return}
  if(e.target.id==='sheet'){closeSheet();return}
  const b=e.target.closest('[data-a]');if(!b)return;
  const a=b.dataset.a,id=b.dataset.id,T=S.token,c=id?C(id):null;
  if(a==='close'){closeSheet();return}
  if(a==='done')act(()=>rpc('complete_chore',{p_token:T,p_id:+id}),r=>r==='pending'?'Sent foreldri til samþykkis':`+${c.partner?TI[c.tier].p/2:TI[c.tier].p} stig`);
  if(a==='team')sheet(`<h3>Vinna „${esc(c.title)}“ saman</h3><p class="mute small">Stigunum er skipt jafnt: ${TI[c.tier].p/2} stig hvor.</p><div class="pick">${S.data.members.filter(p=>p.id!==c.assignee).map(p=>`<button class="pk" data-a="partner" data-id="${c.id}" data-p="${p.id}">${dot(p.id,32)}${esc(p.name)}</button>`).join('')}</div><button class="b" data-a="close">Hætta við</button>`);
  if(a==='partner'){closeSheet();act(()=>rpc('set_partner',{p_token:T,p_id:+id,p_partner:b.dataset.p}),`${PM[b.dataset.p].name} er með þér í liði`)}
  if(a==='offer')act(()=>rpc('offer_chore',{p_token:T,p_id:+id,p_offer:true}),'Vaktin er komin á skiptimarkaðinn');
  if(a==='unoffer')act(()=>rpc('offer_chore',{p_token:T,p_id:+id,p_offer:false}),'Dregið til baka');
  if(a==='take')act(()=>rpc('take_chore',{p_token:T,p_id:+id}),'Þú tókst vaktina');
  if(a==='ok')act(()=>rpc('review_chore',{p_token:T,p_id:+id,p_ok:true}),`Klárað: +${TI[c.tier].p} stig til ${PM[c.assignee].name}`);
  if(a==='nok')act(()=>rpc('review_chore',{p_token:T,p_id:+id,p_ok:false}),`Óklárað: −${TI[c.tier].p/2} stig`);
  if(a==='del')sheet(`<h3>Eyða „${esc(c.title)}“?</h3><p class="mute small">Verkið hverfur af planinu. Stig sem þegar hafa fengist haldast.</p><div class="acts"><button class="b no" data-a="del2" data-id="${c.id}">Eyða</button><button class="b" data-a="close">Hætta við</button></div>`);
  if(a==='del2'){closeSheet();act(()=>rpc('delete_chore',{p_token:T,p_id:+id}),'Verki eytt')}
  if(a==='rmitem')act(()=>rpc('remove_shop_item',{p_token:T,p_id:+id}),'Hlutur fjarlægður');
  if(a==='claim')act(()=>rpc('claim_prize',{p_token:T,p_item:S.pick}),'Til hamingju, valið er skráð!');
  if(a==='role')act(()=>rpc('set_role',{p_token:T,p_member:id,p_role:b.dataset.r}),'Hlutverki breytt');
  if(a==='reset')sheet(`<h3>Endurstilla aðgangsorð ${esc(PM[id].name)}?</h3><p class="mute small">${esc(PM[id].name)} velur nýtt aðgangsorð við næstu innskráningu.</p><div class="acts"><button class="b pri" data-a="reset2" data-id="${id}">Endurstilla</button><button class="b" data-a="close">Hætta við</button></div>`);
  if(a==='reset2'){closeSheet();act(()=>rpc('reset_password',{p_token:T,p_member:id}),'Aðgangsorð endurstillt')}
  if(a==='logout')logout();
});
window.addEventListener('hashchange',()=>{const h=location.hash.slice(1);if(V[h]&&h!==S.view){S.view=h;render()}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&S.token)load()});
setInterval(()=>{if(!document.hidden&&S.token&&!S.busy&&$('sheet').hidden)load()},30000);
const h0=location.hash.slice(1);if(V[h0])S.view=h0;
if(S.token)load();else renderLoginList();
}
