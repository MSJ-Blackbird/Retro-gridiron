// v2.9 front office: contracts, salary cap, free agents and trades. Loaded after index.html's script and season.js.
// Saved fields: career.fa (free agents), career.dead (dead money this season, $M), career.tagYr (year the franchise tag was used).
"use strict";
const CAP=280,BENCH_MAX=12;
const FO={tab:0,tm:null,give:[],get:[]};
// what a player would ask for per year. Same curve as new players get (index.html makePlayer), cheaper with age
function ask(p){const P=POS[p.pos],a=p.age>=33?.6:p.age>=30?.8:1;return Math.max(.8,+(P.cap*Math.pow(p.ovr/99,3.2)*a).toFixed(1))}
const yrsAsk=p=>p.age<=26?4:p.age<=29?3:p.age<=31?2:1;
const capOf=c=>c.league[c.team].reduce((s,p)=>s+p.sal,0)+(c.dead||0);
const space=c=>CAP-capOf(c);
// ---- value, measured in draft-pick points (a simplified pick chart). AI uses true ratings, the screen shows ratings you can see
const RV=[700,330,165,85,42,27,15],PW={QB:1.6,DL:1.15,CB:1.05,WR:1.05,OL:.9,LB:.9,TE:.85,S:.85,RB:.8,K:.3,P:.3};
function pVal(p,seen){const o=seen&&!S.set.reveal?p.shown:p.ovr,ag=p.age<26?1.15:p.age<30?1:p.age<32?.7:.4;
  let v=40*Math.exp((o-60)*.137)*(PW[p.pos]||1)*ag;v=Math.min(v,2600);const sur=(ask(p)-p.sal)/30;return v*Math.max(.7,Math.min(1.3,1+sur))}
const pickVal=(c,k)=>RV[k.rd-1]*Math.pow(.8,Math.max(0,k.y-(c.year+1)));
const roundOf=v=>{for(let i=0;i<7;i++)if(v>=RV[i]*.75)return i+1;return 8};
const valTxt=v=>{const r=roundOf(v);return r<8?"Rnd "+r+" pick":"Little value"};
// ---- roster helpers
const benchN=(ps,sd)=>ps.filter(p=>p.bench&&POS[p.pos].side==sd).length;
// AI keeps its best players starting
function aiDepth(ps){for(const[pos,n]of LAYOUT){const all=ps.filter(p=>p.pos==pos).sort((a,b)=>b.ovr-a.ovr);all.forEach((p,i)=>{if(i<n){p.bench=false;p.slot=i;p.rested=false}else{p.bench=true;p.slot=null}})}}
function freeSlot(ps,p){const used=ps.filter(x=>x.pos==p.pos&&!x.bench).map(x=>x.slot);const i=[...Array(SLOTS[p.pos]).keys()].find(k=>!used.includes(k));return i}
// a player joining your team starts if his position has an empty slot, otherwise goes to the bench
function join(ps,p){const i=freeSlot(ps,p);p.rested=false;if(i!=null){p.bench=false;p.slot=i}else{p.bench=true;p.slot=null}ps.push(p)}
function leave(ps,p){ps.splice(ps.indexOf(p),1);p.bench=true;p.slot=null}
// ---- free agents: unsigned players, refreshed each offseason
function makeFA(c,n){const used=new Set(),out=[];for(let i=0;i<n;i++){const pos=pick(["QB","RB","WR","WR","TE","OL","OL","DL","DL","LB","CB","CB","S"]);const p=makePlayer(pos,ri(44,62),true,used);p.age=ri(24,33);p.rookie=false;p.sal=ask(p);p.yrs=0;out.push(p)}c.fa=out}
function signFA(c,id){const ps=c.league[c.team],p=c.fa.find(x=>x.id==id);if(!p)return;const sd=POS[p.pos].side,cost=ask(p);
  if(cost>space(c))return toast(`Not enough cap space ($${space(c).toFixed(1)}M left)`);if(freeSlot(ps,p)==null&&benchN(ps,sd)>=BENCH_MAX)return toast("Bench is full (12 spots). Cut or trade someone first.");
  p.sal=cost;p.yrs=yrsAsk(p)>2?2:yrsAsk(p);p.morale=ri(70,95);c.fa.splice(c.fa.indexOf(p),1);join(ps,p);toast(`${p.name} signed: $${p.sal}M for ${p.yrs} year${p.yrs>1?"s":""}`)}
// cutting: the player becomes a free agent; half his salary this season stays on your cap as dead money
function cut(c,id){const ps=c.league[c.team],p=ps.find(x=>x.id==id);if(!p||POS[p.pos].side=="K")return;const dm=+(p.sal*.5).toFixed(1);
  c.dead=+((c.dead||0)+dm).toFixed(1);leave(ps,p);p.sal=ask(p);p.yrs=0;(c.fa=c.fa||[]).unshift(p);toast(`${p.name} released. Dead money $${dm}M this season`)}
// extension: a player in his last year signs on at his asking price; fewer happy players say no
function extend(c,id){const ps=c.league[c.team],p=ps.find(x=>x.id==id);if(!p||p.yrs>1)return;const a=ask(p);
  if(p.morale<45&&Math.random()<.6){p.morale=Math.max(0,p.morale-5);return toast(`${p.name} won't talk about a new deal right now (unhappy)`)}
  if(a-p.sal>space(c))return toast("Not enough cap space for this raise");p.sal=a;p.yrs=1+yrsAsk(p);p.morale=Math.min(100,p.morale+8);toast(`${p.name} extended: $${a}M a year through ${c.year+p.yrs-1}`)}
// franchise tag: once a season, keeps a player in his last year for one more year at a top salary for his position
function tag(c,id){const ps=c.league[c.team],p=ps.find(x=>x.id==id);if(!p||p.yrs>1)return;if(c.tagYr==c.year)return toast("You already used the franchise tag this season");
  const t=+(POS[p.pos].cap*.85).toFixed(1);if(t-p.sal>space(c))return toast("Not enough cap space for the tag ($"+t+"M)");p.sal=Math.max(p.sal,t);p.yrs=2;c.tagYr=c.year;toast(`${p.name} tagged for one more year at $${p.sal}M`)}
// ---- trades
const tradeable=p=>POS[p.pos].side!="K";
function tradeSides(c){const mine=c.league[c.team],th=c.league[FO.tm];const my=FO.give.map(k=>k[0]=="p"?mine.find(p=>p.id==k.slice(2)):c.picks.find(x=>pk(x)==k)).filter(Boolean);
  const tg=FO.get.map(k=>k[0]=="p"?th.find(p=>p.id==k.slice(2)):c.picks.find(x=>pk(x)==k)).filter(Boolean);return[my,tg]}
const pk=x=>`k:${x.y}:${x.rd}:${x.orig}`;
const isP=x=>!!x.pos,aval=(c,x,seen)=>isP(x)?pVal(x,seen):pickVal(c,x);
function verdict(c){const[my,tg]=tradeSides(c);if(!my.length||!tg.length)return{ok:false,why:"Pick something from each side",gv:0,tk:0};
  const gv=my.reduce((s,x)=>s+aval(c,x),0),tk=tg.reduce((s,x)=>s+aval(c,x),0),cin=tg.filter(isP).reduce((s,p)=>s+p.sal,0),cout=my.filter(isP).reduce((s,p)=>s+p.sal,0);
  if(space(c)-cin+cout<0)return{ok:false,why:"You would be over the cap",gv,tk};
  const ps=c.league[c.team];for(const sd of["O","D"]){const inn=tg.filter(x=>isP(x)&&POS[x.pos].side==sd).length,out=my.filter(x=>isP(x)&&POS[x.pos].side==sd).length;if(benchN(ps,sd)+inn-out>BENCH_MAX+1)return{ok:false,why:"Not enough bench room",gv,tk}}
  // the AI wants about 10% more value than it gives up
  return gv>=tk*1.1?{ok:true,why:"They would accept",gv,tk}:{ok:false,why:gv>=tk*.8?"Close: they want a bit more":"Not enough for them",gv,tk}}
function doTrade(c){const v=verdict(c);if(!v.ok)return toast(v.why);const[my,tg]=tradeSides(c),mine=c.league[c.team],th=c.league[FO.tm];
  for(const x of my){if(isP(x)){leave(mine,x);th.push(x)}else x.own=FO.tm}for(const x of tg){if(isP(x)){leave(th,x);join(mine,x);x.morale=ri(60,90)}else x.own=c.team}
  aiDepth(th);c.trades=(c.trades||[]);c.trades.push({yr:c.year,wk:c.week,tm:FO.tm,gave:my.map(x=>isP(x)?x.name:`${x.y} R${x.rd}`),got:tg.map(x=>isP(x)?x.name:`${x.y} R${x.rd}`)});
  FO.give=[];FO.get=[];toast("Trade done!")}
// ---- screen
const pRow=(p,act,c)=>`<div class="row" style="flex-wrap:nowrap;font-size:12px;border-bottom:1px solid #fff2;padding:2px 0"><span style="width:34px">${p.pos}</span><span class="sp" style="min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">${p.name} <span class="dim">${p.age}y</span></span><span style="width:70px">${stars(bars(p))}</span><span style="width:84px;text-align:right">$${p.sal}M${p.yrs?" · "+p.yrs+"y":""}</span>${act}</div>`;
V.fo=function(){const c=S.career,t=T(c.team),ps=c.league[t.id],tabs=["Contracts","Free agents","Trade"];c.fa=c.fa||[];let body="";
  const sb=(a,id,l,on)=>`<button class="btn" style="padding:3px 7px;margin:1px;font-size:11px${on?";background:var(--acc);color:#10182a":""}" data-a="${a}" data-id="${id}">${l}</button>`;
  if(FO.tab==0){const lst=ps.slice().sort((a,b)=>a.yrs-b.yrs||b.sal-a.sal);
    body=`<div class="dim" style="font-size:11px;margin-bottom:4px">Players in their last year (1y) leave in the offseason unless you extend them. Extend = new deal at their asking price. Tag = keep one player one more year (once a season). Cut = he leaves; half his salary stays on the cap this season.</div>`+
    lst.map(p=>pRow(p,`<span style="width:210px;text-align:right;white-space:nowrap">${p.yrs<=1?sb("foext",p.id,"Extend $"+ask(p)+"M")+sb("fotag",p.id,"Tag"):""}${POS[p.pos].side!="K"?sb("focut",p.id,"Cut"):""}</span>`)).join("")}
  else if(FO.tab==1){body=`<div class="dim" style="font-size:11px;margin-bottom:4px">Unsigned players. Signing costs their asking price against the cap (2-year deals). Better free agents appear each offseason.</div>`+
    (c.fa.length?c.fa.slice().sort((a,b)=>b.shown-a.shown).map(p=>pRow({...p,sal:ask(p),yrs:0},`<span style="width:80px;text-align:right">${sb("fosign",p.id,"Sign")}</span>`)).join(""):"No free agents right now.")}
  else{if(!FO.tm)body=`<div class="dim" style="font-size:11px">Pick a team to trade with. Values are shown as draft-round equivalents. The other team judges players by their true ratings, which may differ from the stars you see.</div><div class="row">${TEAMS.filter(x=>x.id!=c.team).map(x=>`<button class="btn" style="padding:2px;margin:2px" data-a="fotm" data-id="${x.id}">${plate(x)}</button>`).join("")}</div>`;
    else{const th=c.league[FO.tm],v=verdict(c),chip=(k,on,l)=>`<div class="row" data-a="fopick" data-id="${k}" style="cursor:pointer;flex-wrap:nowrap;font-size:12px;padding:2px 4px;border-radius:4px;${on?"background:#f5c51833;outline:1px solid var(--acc)":""}">${l}</div>`;
      const col=(ps2,own,sel)=>ps2.filter(tradeable).sort((a,b)=>PO.indexOf(a.pos)-PO.indexOf(b.pos)||b.shown-a.shown).map(p=>chip("p:"+p.id,sel.includes("p:"+p.id),`<span style="width:30px">${p.pos}</span><span class="sp" style="min-width:0;overflow:hidden;white-space:nowrap">${p.name.split(" ")[1]} ${p.age}y</span><span style="width:66px">${stars(bars(p))}</span><span style="width:96px;text-align:right" class="dim">${valTxt(pVal(p,1))}</span>`)).join("")
        +c.picks.filter(x=>x.own==own&&x.y>c.year).sort((a,b)=>a.y-b.y||a.rd-b.rd).map(x=>chip(pk(x),sel.includes(pk(x)),`<span class="sp">${x.y} round ${x.rd} pick${x.orig!=own?" (from "+x.orig+")":""}</span>`)).join("");
      body=`<div class="row"><button class="btn" data-a="fotm" data-id="">Other team</button><span class="sp"></span><span style="color:${v.ok?"#3ddc4f":"#ff7a5c"}">${v.why}</span><button class="btn ${v.ok?"on":""}" data-a="fodeal">Propose trade</button></div>
      <div class="row" style="align-items:flex-start;flex-wrap:nowrap;gap:8px"><div class="box sp" style="min-width:0"><h3>YOU GIVE</h3><div style="max-height:52vh;overflow:auto">${col(ps,c.team,FO.give)}</div></div><div class="box sp" style="min-width:0"><h3>${FO.tm} GIVES</h3><div style="max-height:52vh;overflow:auto">${col(th,FO.tm,FO.get)}</div></div></div>`}}
  return`<div class="row" style="margin-bottom:4px"><button class="btn" data-a="go" data-v="home">Home</button>${tabs.map((n,i)=>`<button class="btn ${FO.tab==i?"on":""}" data-a="fotab" data-t="${i}">${n}</button>`).join("")}<span class="sp"></span><span>Cap $${capOf(c).toFixed(1)}M / $${CAP}M${c.dead?` <span class="dim">(dead $${c.dead}M)</span>`:""}</span></div>${body}`};
document.addEventListener("click",async e=>{const b=e.target.closest&&e.target.closest("[data-a]");if(!b)return;const a=b.dataset.a,id=b.dataset.id,c=S.career;if(!a.startsWith("fo")||!c)return;
  if(a=="fotab"){FO.tab=+b.dataset.t}else if(a=="fosign")signFA(c,id);else if(a=="focut"){if(!confirm("Release this player?"))return;cut(c,id)}else if(a=="foext")extend(c,id);else if(a=="fotag")tag(c,id);
  else if(a=="fotm"){FO.tm=id||null;FO.give=[];FO.get=[]}else if(a=="fopick"){const mine=id[0]=="p"?c.league[c.team].some(p=>"p:"+p.id==id):c.picks.some(x=>pk(x)==id&&x.own==c.team),L=mine?FO.give:FO.get,i=L.indexOf(id);i>=0?L.splice(i,1):L.push(id)}
  else if(a=="fodeal"){doTrade(c)}else return;await save();render()});
window.RGFO={ask,yrsAsk,capOf,space,pVal,pickVal,makeFA,aiDepth,join,leave,signFA,cut,extend,tag,verdict,doTrade,FO,CAP};
