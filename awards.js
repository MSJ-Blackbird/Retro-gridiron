// v3.1 awards, records and Hall of Fame. Loaded after offseason.js.
// Saved in the career: player.ss (this season's stats), player.sh (past seasons), player.aw (awards), player.pbw (Pro Bowls),
// career.awards[year], career.recs (franchise records). The Hall of Fame is stored on the device under "hof",
// shared by every career, and is added to exported saves.
"use strict";
const SL={pyd:"pass yds",ptd:"pass TD",ryd:"rush yds",rtd:"rush TD",recyd:"rec yds",rectd:"rec TD",rec:"catches",sk:"sacks",tk:"tackles",dint:"INT",kryd:"return yds"};
const REC_KEYS=["pyd","ptd","ryd","rtd","rec","recyd","rectd","sk","tk","dint"];
// a player's award score for the season. GUESS: rating drives it for the whole league (other games are simulated),
// your players also get credit for what they actually did in your games, and winning teams get a bump
function aScore(c,p,tm,R){const r=R[tm],w=r?r.pct:.5,ss=p.ss||{},gp=Math.max(1,p.gp||0),mine=tm==c.team;
  let real=0;if(mine&&p.gp){real=((ss.ptd||0)*4+(ss.pyd||0)/20+(ss.rtd||0)*5+(ss.ryd||0)/8+(ss.rectd||0)*5+(ss.recyd||0)/8-(ss.int||0)*4)/gp}
  return p.ovr+w*12+Math.min(12,real)+Math.random()*6}
const AW_OFF=["QB","RB","WR","TE"],AW_DEF=["DL","LB","CB","S"];
function seasonAwards(c){const yr=c.season.yr,R=RGS2.standings(c),all=[];for(const t of TEAMS)for(const p of c.league[t.id])if(!p.bench)all.push({p,tm:t.id,s:aScore(c,p,t.id,R)});
  const best=f=>all.filter(f).sort((a,b)=>b.s-a.s)[0],give=(x,k)=>{if(!x)return null;(x.p.aw=x.p.aw||[]).push(yr+" "+k);return{id:x.p.id,name:x.p.name,pos:x.p.pos,tm:x.tm}};
  const qbBoost=x=>({...x,s:x.s+(x.p.pos=="QB"?6:0)});
  const A={yr};A.MVP=give(all.filter(x=>AW_OFF.includes(x.p.pos)).map(qbBoost).sort((a,b)=>b.s-a.s)[0],"MVP");
  A.OPOY=give(best(x=>AW_OFF.includes(x.p.pos)&&x.p.id!=(A.MVP&&A.MVP.id)),"Offensive Player of the Year");
  A.DPOY=give(best(x=>AW_DEF.includes(x.p.pos)),"Defensive Player of the Year");
  const rook=x=>(x.p.seasons||0)==0;A.OROY=give(best(x=>rook(x)&&AW_OFF.concat("OL").includes(x.p.pos)),"Offensive Rookie of the Year");A.DROY=give(best(x=>rook(x)&&AW_DEF.includes(x.p.pos)),"Defensive Rookie of the Year");
  // All-Pro first team, and Pro Bowl picks (top 2 per starting slot in each conference)
  A.AP=[];for(const[pos,n]of LAYOUT){all.filter(x=>x.p.pos==pos).sort((a,b)=>b.s-a.s).slice(0,n).forEach(x=>{(x.p.aw=x.p.aw||[]).push(yr+" All-Pro");A.AP.push({name:x.p.name,pos,tm:x.tm,id:x.p.id})})}
  for(const cf of["AFC","NFC"])for(const[pos,n]of LAYOUT)all.filter(x=>x.p.pos==pos&&T(x.tm).conf==cf).sort((a,b)=>b.s-a.s).slice(0,n*2).forEach(x=>x.p.pbw=(x.p.pbw||0)+1);
  c.awards=c.awards||{};c.awards[yr]=A;
  // your players: season stats into their history and the franchise records, then reset
  c.recs=c.recs||{game:{},season:{}};for(const p of c.league[c.team]){const ss=p.ss||{};if(Object.keys(ss).length){(p.sh=p.sh||[]).push({yr,tm:c.team,...ss});for(const k of REC_KEYS)if((ss[k]||0)>((c.recs.season[k]||{}).v||0))c.recs.season[k]={v:ss[k],name:p.name,pos:p.pos,yr}}p.ss={}}
  return A}
// your game ended: single-game franchise records
function gameDone(c,gs){c.recs=c.recs||{game:{},season:{}};for(const[p,m]of gs){if(!c.league[c.team].includes(p))continue;for(const k of REC_KEYS)if((m[k]||0)>((c.recs.game[k]||{}).v||0))c.recs.game[k]={v:m[k],name:p.name,pos:p.pos,yr:c.year,wk:c.week}}}
function recap(c){const A=(c.awards||{})[c.off?c.off.yr-1:c.year];if(!A)return"";const row=(k,l)=>A[k]?`<div class="row" style="flex-wrap:nowrap"><span style="width:200px;color:var(--acc)">${l}</span><span class="sp" style="${A[k].tm==c.team?"color:#3ddc4f":""}">${A[k].pos} ${A[k].name} (${A[k].tm})</span></div>`:"";
  const ap=A.AP.filter(x=>x.tm==c.team);
  return`<div class="box"><h3>AWARDS</h3><div style="font-size:12px">${row("MVP","MVP")}${row("OPOY","Offensive Player")}${row("DPOY","Defensive Player")}${row("OROY","Offensive Rookie")}${row("DROY","Defensive Rookie")}<div style="margin-top:3px">Your All-Pros: ${ap.length?ap.map(x=>x.pos+" "+x.name).join(", "):"none"}</div></div></div>`}
// ---- Hall of Fame (device-wide)
S.hof=[];dbGet("hof").then(h=>{S.hof=h||[]}).catch(()=>{});
const hofSave=()=>dbPut("hof",S.hof).catch(()=>toast("Could not save the Hall of Fame"));
function induct(c,id){const r=(c.retired||[]).find(x=>x.id==id);if(!r||S.hof.some(h=>h.id==id))return;
  S.hof.push({id:r.id,name:r.name,pos:r.pos,num:r.num,team:c.team,yrs:`${r.yr-(r.seasons||1)+1}-${r.yr}`,seasons:r.seasons,peak:r.peak,stats:r.stats,aw:r.aw||[],pb:r.pbw||0,inducted:c.year});hofSave();toast(r.name+" enters the Hall of Fame!")}
const statLine=s=>Object.entries(SL).filter(([k])=>s&&s[k]).map(([k,l])=>`${s[k]} ${l}`).join(", ")||"no stats recorded";
const HT=["Hall of Fame","Records","Champions","Awards"];let hofTab=0;
V.hof=function(){const c=S.career;let b="";const card=x=>`<div class="hofc"><div style="font-size:14px"><b>#${x.num} ${x.name}</b> <span>${x.pos}</span></div><div>${x.team?T(x.team).name+" · ":""}${x.yrs||""} · peak ${x.peak||"?"} · Pro Bowls ${x.pb||0}</div><div style="font-size:11px">${statLine(x.stats)}</div><div style="font-size:11px;color:#7a4b00">${(()=>{const aw=x.aw||[],ap=aw.filter(a=>/All-Pro/.test(a)).length;return[...aw.filter(a=>!/All-Pro/.test(a)),...(ap?[ap+"x All-Pro"]:[])].join(" · ")})()}</div></div>`;
  if(hofTab==0){const cand=c?(c.retired||[]).filter(r=>!S.hof.some(h=>h.id==r.id)&&(r.peak>=70||(r.aw||[]).length)):[];
    b=(cand.length?`<div class="hofb"><h3>CANDIDATES (your retired players)</h3>${cand.map(r=>`<div class="row" style="flex-wrap:nowrap"><span class="sp">${r.pos} ${r.name}, peak ${r.peak}, ${r.seasons} seasons, ${statLine(r.stats)}</span><button class="btn" style="padding:3px 8px;font-size:11px;color:#3a2a00;border-color:#7a5a10" data-a="hofin" data-id="${r.id}">Induct</button></div>`).join("")}</div>`:"")+
      `<div class="hofg">${S.hof.length?S.hof.map(card).join(""):`<div style="padding:10px">Nobody yet. When your players retire, the best of them appear here as candidates and you choose who goes in.</div>`}</div>`}
  else if(hofTab==1){if(!c)b="Open a career to see its records.";else{const R=c.recs||{game:{},season:{}},car={};for(const p of[...c.league[c.team],...(c.retired||[])])for(const k of REC_KEYS){const v=(p.stats||{})[k]||0;if(v>((car[k]||{}).v||0))car[k]={v,name:p.name,pos:p.pos}}
    const tb=(t,o,yr)=>`<div class="hofb sp"><h3>${t}</h3>${REC_KEYS.map(k=>`<div class="row" style="flex-wrap:nowrap;font-size:11.5px"><span style="width:84px">${SL[k]}</span><span class="sp">${o[k]?`<b>${o[k].v}</b> ${o[k].name}${yr&&o[k].yr?" ("+o[k].yr+")":""}`:"-"}</span></div>`).join("")}</div>`;
    b=`<div class="row" style="align-items:stretch;flex-wrap:nowrap;gap:6px">${tb("SINGLE GAME",R.game,1)}${tb("SINGLE SEASON",R.season,1)}${tb("CAREER (your players)",car)}</div><div style="font-size:11px">Franchise records for the ${T(c.team).name}, from games you played.</div>`}}
  else if(hofTab==2){b=`<div class="hofb">${c&&(c.hist||[]).length?c.hist.slice().reverse().map(h=>`<div class="row" style="flex-wrap:nowrap"><span style="width:50px">${h.yr}</span><span style="width:160px">Champion: <b>${h.champ}</b> over ${h.ru||"?"}</span><span class="sp">You: ${RGS2.recStr(h)}, ${h.fin}</span></div>`).join(""):"No finished seasons yet."}</div>`}
  else{const A=c&&c.awards||{};b=`<div class="hofb">${Object.keys(A).length?Object.values(A).reverse().map(a=>`<div style="margin-bottom:4px"><b>${a.yr}</b>: ${["MVP","OPOY","DPOY","OROY","DROY"].filter(k=>a[k]).map(k=>`${k} ${a[k].name} (${a[k].tm})`).join(" · ")}</div>`).join(""):"Awards are handed out at the end of each season."}</div>`}
  return`<div class="hof"><div class="row" style="margin-bottom:4px"><button class="btn" data-a="go" data-v="${c?"home":"title"}">Back</button>${HT.map((n,i)=>`<button class="btn ${hofTab==i?"on":""}" data-a="hoft" data-t="${i}">${n}</button>`).join("")}</div>${b}</div>`};
document.addEventListener("click",async e=>{const b=e.target.closest&&e.target.closest("[data-a]");if(!b)return;const a=b.dataset.a;
  if(a=="hoft"){hofTab=+b.dataset.t;render()}else if(a=="hofin"){induct(S.career,b.dataset.id);await save();render()}});
window.RGAW={seasonAwards,gameDone,recap,induct,REC_KEYS};
