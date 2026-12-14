// v3.0 offseason: aging and progression, retirements, expiring contracts, the draft, AI free agency, then the next season.
// Saved: career.off = {step, yr, notes, order, pick, pool, mine} while the offseason is running; career.retired (your retirees,
// kept for the Hall of Fame); player.peak, player.seasons. Loaded after frontoffice.js.
"use strict";
const OFF_STEPS=["recap","resign","draft","fa"];
const ageCurve=a=>a<=23?[1,6]:a<=25?[0,4]:a<=28?[-1,2]:a<=30?[-2,1]:a<=32?[-4,0]:[-6,-1];
// one year of development for a player: young players grow toward their potential, older ones decline
function develop(p,mine){const[a,b]=ageCurve(p.age);let d=ri(a,b);if(p.ovr+d>p.pot)d=Math.max(Math.min(d,p.pot-p.ovr),Math.min(0,d));
  if(mine&&(p.gp||0)>=6&&p.age<=29)d+=1; // playing time helps your players a little (GUESS)
  const old=p.ovr;p.attrs=p.attrs.map(v=>cl(v+d+ri(-1,1),25,99));p.ovr=Math.round(p.attrs.reduce((s,v)=>s+v,0)/4);
  p.vis[0]=p.ovr;p.vis[1]=cl(p.vis[1]+(p.age>=29?-ri(0,3):ri(-1,2)),25,99);p.vis[2]=cl(p.vis[2]+(p.age<=26?ri(0,2):ri(-1,1)),25,99);p.vis[3]=cl(p.vis[3]+(p.age>=31?-ri(0,2):ri(-1,1)),25,99);
  // the stars you see get closer to the truth the longer he plays
  const noise=p.rookie?3:1.5;p.shown=cl(Math.round(p.ovr+gauss()*noise),20,99);p.rookie=false;p.age++;p.peak=Math.max(p.peak||0,p.ovr);p.seasons=(p.seasons||0)+1;p.gp=0;
  return p.ovr-old}
const retires=p=>{const a=p.age;if(a>=37)return true;if(a>=34)return Math.random()<.35+(a-34)*.15+(p.ovr<55?.2:0);if(a>=31&&p.ovr<50)return Math.random()<.4;return false};
// draft order for next year's draft: non-playoff teams worst first, then playoff teams by how far they got, champion last
function draftOrder(c){const s=c.season,R=RGS2.standings(c),po=s.po,k=RGS2.cmp(R,s.yr),exit={};
  po.g.forEach((rd,i)=>rd.forEach(([h,a,hs,as])=>{exit[hs>as?a:h]=i}));exit[s.champ]=5;
  const ids=TEAMS.map(t=>t.id).sort((a,b)=>{const ea=exit[a]??-1,eb=exit[b]??-1;if(ea!=eb)return ea-eb;return-k(a,b)});
  const y=s.yr+1,out=[];for(let rd=1;rd<=7;rd++)for(const id of ids){const pk=c.picks.find(x=>x.y==y&&x.rd==rd&&x.orig==id);out.push({rd,orig:id,own:pk?pk.own:id})}return out}
function prospects(n){const used=new Set(),W=["QB","RB","WR","WR","WR","TE","OL","OL","OL","DL","DL","DL","LB","LB","CB","CB","CB","S","S","K","P"],out=[];
  for(let i=0;i<n;i++){const pos=W[Math.floor(Math.random()*W.length)],top=i<12?ri(66,74):i<40?ri(60,68):i<110?ri(52,62):ri(42,55),p=makePlayer(pos,top,true,used);
    p.age=ri(21,23);p.rookie=true;p.pot=cl(p.ovr+ri(2,18),p.ovr,99);p.shown=cl(Math.round(p.ovr+gauss()*5),20,99);p.yrs=4;p.num=0;out.push(p)}
  return out.sort((a,b)=>b.shown-a.shown)}
const rookieSal=n=>+Math.max(.8,9.5*Math.pow(.955,n)).toFixed(1);   // n = overall pick number from 0
const PW2={QB:1.25,DL:1.1,CB:1.05,WR:1.05,OL:1,LB:.95,TE:.9,S:.9,RB:.85,K:.4,P:.4};
function aiChoose(c,team,pool){const ps=c.league[team],need=pos=>{const n=ps.filter(p=>p.pos==pos).length,want=(SLOTS[pos]||1)+1;return n<want?1.12:1};
  let best=null,bv=-1;for(const p of pool.slice(0,30)){const v=p.shown*PW2[p.pos]*need(p.pos)*(.95+Math.random()*.1);if(v>bv){bv=v;best=p}}return best}
function renumber(ps,p){const used=new Set(ps.filter(x=>x!==p).map(x=>x.num));if(p.num&&!used.has(p.num))return;const[a,b]=POS[p.pos].n;for(let n=a;n<=b;n++)if(!used.has(n)){p.num=n;return}p.num=ri(a,b)}
function draftPick(c,p){const o=c.off,sl=o.order[o.pick],ps=c.league[sl.own];o.pool.splice(o.pool.indexOf(p),1);p.sal=rookieSal(o.pick);p.yrs=4;p.drafted={yr:o.yr,rd:sl.rd,pick:o.pick+1,by:sl.own};
  if(POS[p.pos].side=="K"&&ps.some(x=>x.pos==p.pos)){ // a drafted kicker or punter takes the job only if he is better
    const cur=ps.find(x=>x.pos==p.pos);if(p.ovr>cur.ovr||sl.own==c.team&&p.shown>cur.shown){ps.splice(ps.indexOf(cur),1);cur.sal=RGFO.ask(cur);cur.yrs=0;c.fa.push(cur);p.bench=false;p.slot=0;ps.push(p)}else{p.sal=RGFO.ask(p);p.yrs=0;c.fa.push(p)}}
  else{renumber(ps,p);p.bench=true;p.slot=null;ps.push(p)}
  o.log.push({n:o.pick+1,rd:sl.rd,tm:sl.own,name:p.name,pos:p.pos,shown:p.shown});o.pick++}
function simPicks(c,stopAtMine){const o=c.off;while(o.pick<o.order.length){const sl=o.order[o.pick];if(stopAtMine&&sl.own==c.team)return;draftPick(c,aiChoose(c,sl.own,o.pool))}}
// ---- the offseason steps
function start(c){const s=c.season,notes=[],mine=c.league[c.team];c.retired=c.retired||[];if(window.RGAW)RGAW.seasonAwards(c);
  // contracts run down a year; progression and retirement for every player in the league
  for(const t of TEAMS){const ps=c.league[t.id];for(const p of ps.slice()){p.yrs=Math.max(0,(p.yrs||1)-1);p.inj=0;const d=develop(p,t.id==c.team);
      if(t.id==c.team&&Math.abs(d)>=3)notes.push(`${p.pos} ${p.name}: ${d>0?"improved":"declined"} (${d>0?"+":""}${d})`);
      if(retires(p)){ps.splice(ps.indexOf(p),1);if(t.id==c.team){notes.push(`${p.pos} ${p.name} retired at ${p.age}`);c.retired.push({id:p.id,name:p.name,pos:p.pos,num:p.num,age:p.age,peak:p.peak||p.ovr,stats:p.stats||{},yr:s.yr,seasons:p.seasons||1,aw:p.aw||[],pbw:p.pbw||0})}}}}
  for(const p of c.fa||[])p.age++;c.fa=(c.fa||[]).filter(p=>!retires(p));
  c.off={step:0,yr:s.yr+1,notes,order:null,pick:0,pool:null,log:[]}}
// your expiring players: listed on the re-sign step. AI teams decide now
function aiContracts(c){for(const t of TEAMS){if(t.id==c.team)continue;const ps=c.league[t.id];for(const p of ps.slice())if(p.yrs<=0){
  if(Math.random()<(p.ovr>=60&&p.age<=31?.75:.35)){p.sal=RGFO.ask(p);p.yrs=RGFO.yrsAsk(p)}else{ps.splice(ps.indexOf(p),1);p.sal=RGFO.ask(p);c.fa.push(p)}}}}
function resign(c,id,keep){const ps=c.league[c.team],p=ps.find(x=>x.id==id);if(!p||p.yrs>0)return;
  if(keep){const a=RGFO.ask(p);if(a-p.sal>RGFO.space(c))return toast("Not enough cap space");if(p.morale<40&&Math.random()<.5){p.keepNo=1;return toast(`${p.name} wants to test free agency`)}p.sal=a;p.yrs=RGFO.yrsAsk(p);toast(`${p.name} re-signed: $${a}M x ${p.yrs}y`)}
  else{ps.splice(ps.indexOf(p),1);p.sal=RGFO.ask(p);c.fa.push(p)}}
function toDraft(c){const o=c.off;for(const p of c.league[c.team].filter(p=>p.yrs<=0))resign(c,p.id,false);aiContracts(c);o.order=draftOrder(c);o.pool=prospects(7*32+40);o.pick=0;o.step=2;simPicks(c,true)}
// AI free agency and roster tidy-up, then the new season
function finishOff(c){const o=c.off;simPicks(c,false);
  for(const t of TEAMS){if(t.id==c.team)continue;const ps=c.league[t.id];
    for(const[pos,n]of LAYOUT){while(ps.filter(p=>p.pos==pos).length<n){const f=c.fa.filter(p=>p.pos==pos).sort((a,b)=>b.ovr-a.ovr)[0]||makePlayer(pos,48,true,new Set());if(c.fa.includes(f))c.fa.splice(c.fa.indexOf(f),1);f.sal=RGFO.ask(f);f.yrs=2;renumber(ps,f);ps.push(f)}}
    RGFO.aiDepth(ps);for(const sd of["O","D"]){const bn=ps.filter(p=>p.bench&&POS[p.pos].side==sd).sort((a,b)=>a.ovr-b.ovr);while(bn.length>12){const p=bn.shift();ps.splice(ps.indexOf(p),1);p.sal=RGFO.ask(p);p.yrs=0;c.fa.push(p)}}}
  // your empty starting spots are filled from your bench (best first) so a new season never starts with gaps you didn't choose
  const mine=c.league[c.team];
  // no kicker or punter left: sign the best one available so special teams still work
  for(const pos of["K","P"])if(!mine.some(p=>p.pos==pos)){const f=c.fa.filter(p=>p.pos==pos).sort((a,b)=>b.ovr-a.ovr)[0]||makePlayer(pos,58,false,new Set());if(c.fa.includes(f))c.fa.splice(c.fa.indexOf(f),1);f.sal=RGFO.ask(f);f.yrs=2;f.bench=false;f.slot=0;o.notes.push(`Signed ${pos} ${f.name}`);mine.push(f)}
  for(const[pos,n]of LAYOUT)for(let i=0;i<n;i++)if(!mine.some(p=>p.pos==pos&&!p.bench&&p.slot===i)){const b=mine.filter(p=>p.pos==pos&&p.bench).sort((a,b)=>b.shown-a.shown)[0];if(b){b.bench=false;b.slot=i;b.rested=false}}
  // free agent pool: the best leftovers plus a few new faces; new pick year added three years out
  c.fa=c.fa.filter(p=>p.age<=34).sort((a,b)=>b.ovr-a.ovr).slice(0,45);for(const p of c.fa){p.yrs=0;p.bench=true;p.slot=null}
  const ny=o.yr+3;if(!c.picks.some(x=>x.y==ny))for(const t of TEAMS)for(let rd=1;rd<=7;rd++)c.picks.push({y:ny,rd,own:t.id,orig:t.id});c.picks=c.picks.filter(x=>x.y>o.yr);
  c.dead=0;c.off=null;RGS2.nextSeason(c);c.rec={w:0,l:0,t:0}}
// auto mode also trims your bench to 12 a side, releasing the lowest rated
function trimMine(c){const ps=c.league[c.team];for(const sd of["O","D"]){const bn=ps.filter(p=>p.bench&&POS[p.pos].side==sd).sort((a,b)=>a.shown-b.shown);while(bn.length>12){const p=bn.shift();ps.splice(ps.indexOf(p),1);p.sal=RGFO.ask(p);p.yrs=0;c.fa.push(p)}}}
function auto(c){const o=c.off;if(!o)return;if(o.step<=1){for(const p of c.league[c.team].filter(p=>p.yrs<=0))resign(c,p.id,p.ovr>=55&&RGFO.ask(p)-p.sal<=RGFO.space(c));toDraft(c)}if(o.step==2){simPicksAuto(c)}trimMine(c);finishOff(c)}
function simPicksAuto(c){const o=c.off;while(o.pick<o.order.length){const sl=o.order[o.pick];draftPick(c,aiChoose(c,sl.own,o.pool))}o.step=3}
// ---- screens
V.off=function(){const c=S.career,o=c.off;if(!o){S.view="home";return V.home()}const step=OFF_STEPS[o.step],h=c.hist[c.hist.length-1]||{};
  const nav=(l,a)=>`<button class="btn on" data-a="${a}">${l}</button>`,head=t=>banner(t,`${c.year} offseason · ${["Recap","Re-sign","Draft","Free agency"].map((n,i)=>i==o.step?`<b style="color:var(--acc)">${n}</b>`:n).join(" › ")}`);
  if(step=="recap"){const aw=window.RGAW?RGAW.recap(c):"";return head("SEASON REVIEW")+`<div class="box"><h3>${c.year} SEASON</h3><div>${T(c.team).name}: ${RGS2.recStr(h)} · ${h.fin||""}. Champion: ${h.champ?plate(T(h.champ)):""}</div></div>${aw}<div class="box"><h3>YOUR PLAYERS</h3><div style="font-size:12px;max-height:40vh;overflow:auto">${o.notes.length?o.notes.join("<br>"):"No big changes."}</div></div><div class="row"><button class="btn" data-a="offauto">Auto-finish offseason</button><span class="sp"></span>${nav("Continue","offnext")}</div>`}
  if(step=="resign"){const ex=c.league[c.team].filter(p=>p.yrs<=0);return head("EXPIRING CONTRACTS")+`<div class="dim" style="font-size:11px">These players' deals are up. Re-sign them at their asking price or let them go to free agency. Anyone left here goes when you continue. Cap space: $${RGFO.space(c).toFixed(1)}M</div><div class="box"><h3>EXPIRING</h3>${ex.length?ex.map(p=>`<div class="row" style="flex-wrap:nowrap;font-size:12px"><span style="width:32px">${p.pos}</span><span class="sp">${p.name} <span class="dim">${p.age}y</span></span><span style="width:70px">${stars(bars(p))}</span><span style="width:130px;text-align:right;white-space:nowrap">asks $${RGFO.ask(p)}M x ${RGFO.yrsAsk(p)}y</span><button class="btn" style="padding:3px 7px;font-size:11px" data-a="offre" data-id="${p.id}">Re-sign</button><button class="btn" style="padding:3px 7px;font-size:11px" data-a="offgo" data-id="${p.id}">Let go</button></div>`).join(""):"Nobody. Everyone is under contract."}</div><div class="row"><span class="sp"></span>${nav("To the draft","offnext")}</div>`}
  if(step=="draft"){const sl=o.order[o.pick],my=sl&&sl.own==c.team,mine=o.order.slice(o.pick).filter(x=>x.own==c.team).length;
    const last=o.log.slice(-6).reverse().map(l=>`${l.n}. ${l.tm}: ${l.pos} ${l.name}`).join("<br>");
    const pool=o.pool.slice().sort((a,b)=>b.shown*PW2[b.pos]-a.shown*PW2[a.pos]).slice(0,60).map(p=>`<div class="row" ${my?`data-a="offdp" data-id="${p.id}"`:""} style="flex-wrap:nowrap;font-size:12px;cursor:${my?"pointer":"default"};border-bottom:1px solid #fff2;padding:2px 0"><span style="width:32px">${p.pos}</span><span class="sp">${p.name} <span class="dim">${p.age}y</span></span><span style="width:70px">${stars(bars(p))}</span><span class="dim" style="width:110px;text-align:right;white-space:nowrap">ceiling ${p.pot-p.ovr>=10?"high":p.pot-p.ovr>=5?"medium":"low"}</span></div>`).join("");
    return head("THE DRAFT")+`<div class="row"><span>${sl?`Round ${sl.rd}, pick ${o.pick+1}: ${plate(T(sl.own))}${my?` <b style="color:var(--acc)">You're on the clock. Tap a player.</b>`:""}`:"Draft complete"}</span><span class="sp"></span><span class="dim">Your picks left: ${mine}</span></div>
      <div class="row" style="align-items:flex-start;flex-wrap:nowrap;gap:8px"><div class="box sp" style="min-width:0"><h3>BEST AVAILABLE (scouted stars, ceiling is a guess)</h3><div style="max-height:46vh;overflow:auto">${pool}</div></div><div class="box" style="width:210px;font-size:11px"><h3>LATEST PICKS</h3>${last||"-"}</div></div>
      <div class="row">${sl?(my?`<button class="btn" data-a="offdauto">Auto-pick for me</button>`:`<button class="btn on" data-a="offdsim">Sim to my next pick</button>`)+`<button class="btn" data-a="offdall">Sim rest of draft</button>`:""}<span class="sp"></span>${sl?"":nav("Continue","offnext")}</div>`}
  const rk=c.league[c.team].filter(p=>p.drafted&&p.drafted.yr==o.yr);
  return head("FREE AGENCY")+`<div class="box"><h3>YOUR ROOKIES</h3><div style="font-size:12px">${rk.map(p=>`${p.pos} ${p.name} (round ${p.drafted.rd}, $${p.sal}M x 4y)`).join("<br>")||"None"}</div></div><div class="dim" style="font-size:11px">Other teams fill their rosters when the new season starts. You can sign free agents and make trades in the Front Office at any time. Rookies start on your bench: check your lineup on the Roster screen.</div><div class="row"><button class="btn" data-a="go" data-v="fo">Front Office</button><button class="btn" data-a="go" data-v="roster">Roster</button><span class="sp"></span>${nav("Start the "+o.yr+" season","offnext")}</div>`};
document.addEventListener("click",async e=>{const b=e.target.closest&&e.target.closest("[data-a]");if(!b)return;const a=b.dataset.a,id=b.dataset.id,c=S.career;if(!a.startsWith("off")&&a!="nextyr"||!c)return;
  if(a=="nextyr"){if(!c.off)start(c);S.view="off"}
  else if(!c.off)return;
  else if(a=="offauto"){auto(c);S.view="home"}
  else if(a=="offnext"){const o=c.off;if(o.step==0)o.step=1;else if(o.step==1)toDraft(c);else if(o.step==2){if(o.pick<o.order.length)return;o.step=3}else{finishOff(c);S.view="home"}}
  else if(a=="offre")resign(c,id,true);else if(a=="offgo")resign(c,id,false);
  else if(a=="offdp"){const o=c.off,sl=o.order[o.pick];if(!sl||sl.own!=c.team)return;const p=o.pool.find(x=>x.id==id);if(p){draftPick(c,p);toast(`You drafted ${p.pos} ${p.name}`);simPicks(c,true)}}
  else if(a=="offdauto"){const o=c.off,sl=o.order[o.pick];if(sl&&sl.own==c.team){draftPick(c,aiChoose(c,c.team,o.pool));simPicks(c,true)}}
  else if(a=="offdsim")simPicks(c,true);else if(a=="offdall")simPicksAuto(c);
  else return;await save();render()});
window.RGOFF={start,develop,draftOrder,prospects,auto,finishOff,toDraft,draftPick,simPicks,renumber};
