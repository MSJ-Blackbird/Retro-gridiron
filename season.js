// v2.8 season: 17-game schedule, simulated league games, standings with tiebreakers, 7-team playoffs per
// conference and the Super Bowl. Loaded after index.html's script; uses its globals (S, TEAMS, T, POS, save, render, V).
// career.season = {yr, ph:"reg"|"po"|"done", wk, g:[week][game], po:{rd, seeds, g:[round][game]}, champ}
// a game is [home, away, homeScore, awayScore] (scores null until played)
"use strict";
const DIVS=["East","North","South","West"],CONFS=["AFC","NFC"];
const divTeams=(cf,dv)=>TEAMS.filter(t=>t.conf==cf&&t.div==dv).map(t=>t.id);
// ---- schedule (NFL formula: 6 division + 4 vs a same-conference division + 4 vs an other-conference division
// + 2 same-place games in the conference + 1 same-place game across conferences = 17). Every week is a full slate.
function makeSchedule(yr,place){
  const pl=id=>place&&place[id]!=null?place[id]:0,byPlace=(cf,dv)=>divTeams(cf,dv).sort((a,b)=>pl(a)-pl(b)||(a<b?-1:1));
  const weeks=[],y=yr-2026;
  // division: round robin twice
  const rr4=[[[0,1],[2,3]],[[0,2],[1,3]],[[0,3],[1,2]]];
  for(let leg=0;leg<2;leg++)for(const rd of rr4){const w=[];for(const cf of CONFS)for(const dv of DIVS){const d=byPlace(cf,dv);for(const[a,b]of rd)w.push(leg?[d[b],d[a]]:[d[a],d[b]])}weeks.push(w)}
  // conference rotation pairing (3 ways to pair 4 divisions)
  const PAIRS=[[[0,1],[2,3]],[[0,2],[1,3]],[[0,3],[1,2]]],cp=PAIRS[y%3];
  const full=(A,B,flip)=>{const out=[];for(let r=0;r<4;r++){const w=[];for(let i=0;i<4;i++){const a=A[i],b=B[(i+r)%4];w.push((i+r+flip)%2?[a,b]:[b,a])}out.push(w)}return out};
  // 4 weeks vs one division in the conference, 4 weeks vs one division in the other conference
  const intra=[[],[],[],[]],inter=[[],[],[],[]];
  for(const cf of CONFS)for(const[i,j]of cp)full(byPlace(cf,DIVS[i]),byPlace(cf,DIVS[j]),y%2).forEach((w,k)=>intra[k].push(...w));
  const io=y%4;for(let i=0;i<4;i++)full(byPlace("AFC",DIVS[i]),byPlace("NFC",DIVS[(i+io)%4]),(y+1)%2).forEach((w,k)=>inter[k].push(...w));
  weeks.push(...intra,...inter);
  // 2 same-place weeks vs the other two divisions in the conference
  for(const pr of PAIRS.filter(p=>p!==cp)){const w=[];for(const cf of CONFS)for(const[i,j]of pr){const A=byPlace(cf,DIVS[i]),B=byPlace(cf,DIVS[j]);for(let k=0;k<4;k++)w.push((k+y)%2?[A[k],B[k]]:[B[k],A[k]])}weeks.push(w)}
  // 17th game: same place vs a different division in the other conference
  {const w=[],o2=(y+2)%4;for(let i=0;i<4;i++){const A=byPlace("AFC",DIVS[i]),B=byPlace("NFC",DIVS[(i+o2)%4]);for(let k=0;k<4;k++)w.push((k+y)%2?[A[k],B[k]]:[B[k],A[k]])}weeks.push(w)}
  // shuffle week order, but finish with division games like the NFL does
  const div=weeks.slice(0,6),rest=weeks.slice(6);for(let i=rest.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[rest[i],rest[j]]=[rest[j],rest[i]]}
  const order=[rest[0],div[0],rest[1],rest[2],div[1],rest[3],rest[4],div[2],rest[5],rest[6],rest[7],div[3],rest[8],rest[9],div[4],rest[10],div[5]];
  // even out home games (8 or 9 each) by flipping non-division games
  const hc={},gm=order.slice(6).flat();for(const w of order)for(const[h]of w)hc[h]=(hc[h]||0)+1;
  for(let pass=0;pass<20;pass++){let ch=0;for(const g of gm){const[h,a]=g;if(T(h).div==T(a).div&&T(h).conf==T(a).conf)continue;if(hc[h]>9&&(hc[a]||0)<9||hc[h]>8&&(hc[a]||0)<8){g[0]=a;g[1]=h;hc[h]--;hc[a]=(hc[a]||0)+1;ch++}}if(!ch)break}
  return order.map(w=>w.map(([h,a])=>[h,a,null,null]))}
function newSeason(c,yr,place){return{yr,ph:"reg",wk:0,g:makeSchedule(yr,place),po:null,champ:null}}
// ---- simulated games
const teamStr=(ps,sd)=>{const a=ps.filter(p=>!p.bench&&POS[p.pos].side==sd);return a.length?a.reduce((s,p)=>s+p.ovr-(p.inj>0?12:0),0)/a.length:40};
function simScore(c,h,a){const H=c.league[h],A=c.league[a],pois=l=>{let k=0,p=Math.exp(-l),s=p,u=Math.random();while(u>s&&k<12){k++;p*=l/k;s+=p}return k};
  const exp=(o,d,home)=>Math.max(6,21.5+(o-d)*.55+(home?1.2:-1.2));
  const pts=(o,d,home)=>{const e=exp(o,d,home),td=pois(e*.62/7),fg=pois(e*.38/3);return td*7+fg*3-(td&&Math.random()<.06?1:0)};
  let hs=pts(teamStr(H,"O"),teamStr(A,"D"),1),as=pts(teamStr(A,"O"),teamStr(H,"D"),0);
  if(hs==as&&Math.random()<.9)Math.random()<.5?hs+=3:as+=3;return[hs,as]}
// ---- standings
function standings(c){const s=c.season,R={};for(const t of TEAMS)R[t.id]={id:t.id,w:0,l:0,t:0,pf:0,pa:0,dw:0,dl:0,dt:0,cw:0,cl:0,ct:0,vs:{}};
  for(const wk of s.g)for(const[h,a,hs,as]of wk){if(hs==null)continue;const H=R[h],A=R[a],th=T(h),ta=T(a),dv=th.conf==ta.conf&&th.div==ta.div,cf=th.conf==ta.conf;
    H.pf+=hs;H.pa+=as;A.pf+=as;A.pa+=hs;const k=hs>as?["w","l"]:hs<as?["l","w"]:["t","t"];H[k[0]]++;A[k[1]]++;
    if(dv){H["d"+k[0]]++;A["d"+k[1]]++}if(cf){H["c"+k[0]]++;A["c"+k[1]]++}
    (H.vs[a]=H.vs[a]||[0,0])[0]+=hs>as?1:hs==as?.5:0;H.vs[a][1]++;(A.vs[h]=A.vs[h]||[0,0])[0]+=as>hs?1:hs==as?.5:0;A.vs[h][1]++}
  for(const r of Object.values(R)){const n=r.w+r.l+r.t;r.pct=n?(r.w+r.t/2)/n:0;const dn=r.dw+r.dl+r.dt,cn=r.cw+r.cl+r.ct;r.dp=dn?(r.dw+r.dt/2)/dn:0;r.cp=cn?(r.cw+r.ct/2)/cn:0;r.pd=r.pf-r.pa}
  return R}
// tiebreakers, simplified: win %, head to head, division record (same division), conference record, point difference, then a fixed coin toss
function cmp(R,yr){return(a,b)=>{const A=R[a],B=R[b];if(A.pct!=B.pct)return B.pct-A.pct;const h=A.vs[b];if(h&&h[1]){const p=h[0]/h[1];if(p!=.5)return p>.5?-1:1}
  const ta=T(a),tb=T(b);if(ta.div==tb.div&&ta.conf==tb.conf&&A.dp!=B.dp)return B.dp-A.dp;if(A.cp!=B.cp)return B.cp-A.cp;if(A.pd!=B.pd)return B.pd-A.pd;
  const hs=x=>{let v=yr*31;for(const ch of x)v=(v*33+ch.charCodeAt(0))%9973;return v};return hs(a)-hs(b)}}
function divOrder(c,R,cf,dv){return divTeams(cf,dv).sort(cmp(R,c.season.yr))}
function seeds(c,R){const out={};for(const cf of CONFS){const k=cmp(R,c.season.yr),win=DIVS.map(dv=>divOrder(c,R,cf,dv)[0]).sort(k);
  const wc=TEAMS.filter(t=>t.conf==cf&&!win.includes(t.id)).map(t=>t.id).sort(k).slice(0,3);out[cf]=[...win,...wc]}return out}
// ---- playoffs
const RND=["Wild Card","Divisional","Conference Championship","Super Bowl"];
function poRound(c){const s=c.season,p=s.po,rd=p.rd,res=rd?p.g[rd-1]:null,seedOf=(cf,id)=>p.seeds[cf].indexOf(id);
  const winners=g=>g.map(([h,a,hs,as])=>hs>as?h:a);let games=[];
  if(rd==0)for(const cf of CONFS){const S7=p.seeds[cf];games.push([S7[1],S7[6]],[S7[2],S7[5]],[S7[3],S7[4]])}
  else if(rd<3)for(const cf of CONFS){let alive=(rd==1?[p.seeds[cf][0]]:[]).concat(winners(res).filter(id=>T(id).conf==cf)).sort((a,b)=>seedOf(cf,a)-seedOf(cf,b));
    if(rd==1)games.push([alive[0],alive[3]],[alive[1],alive[2]]);else games.push([alive[0],alive[1]])}
  else{const w=winners(res),R=standings(c),k=cmp(R,s.yr);games.push(k(w[0],w[1])<=0?[w[0],w[1]]:[w[1],w[0]])}
  p.g[rd]=games.map(([h,a])=>[h,a,null,null])}
function startPlayoffs(c){const s=c.season,R=standings(c);s.ph="po";s.po={rd:0,seeds:seeds(c,R),g:[]};poRound(c)}
// ---- the week: the current list of games, your game in it, and advancing
function curGames(c){const s=c.season;return s.ph=="reg"?s.g[s.wk]:s.ph=="po"?s.po.g[s.po.rd]:[]}
function myGame(c){return curGames(c).find(g=>g[0]==c.team||g[1]==c.team)||null}
function weekName(c){const s=c.season;return s.ph=="reg"?"Week "+(s.wk+1):s.ph=="po"?RND[s.po.rd]:"Season over"}
function simOthers(c){for(const g of curGames(c))if(g[2]==null){let[hs,as]=simScore(c,g[0],g[1]);if(c.season.ph=="po"&&hs==as)Math.random()<.5?hs+=3:as+=3;g[2]=hs;g[3]=as}}
// record a finished week, keep a copy of its games for the results screen, then move on
function advance(c){const s=c.season;s.last={name:weekName(c),g:curGames(c).map(x=>x.slice())};
  // a week passes: injuries heal; other teams pick up the odd injury too (GUESS: about one every three weeks)
  for(const t of TEAMS){const ps=c.league[t.id];for(const p of ps)if(p.inj>0)p.inj--;if(t.id!=c.team&&Math.random()<.33){const st=ps.filter(p=>!p.bench&&POS[p.pos].side!="K");const p=st[Math.floor(Math.random()*st.length)];if(p)p.inj=1+Math.floor(Math.random()*3)}}
  if(s.ph=="reg"){s.wk++;if(s.wk>=s.g.length)startPlayoffs(c)}
  else if(s.ph=="po"){if(s.po.rd==3){const[h,a,hs,as]=s.po.g[3][0];s.champ=hs>as?h:a;s.ph="done";seasonEnd(c)}else{s.po.rd++;poRound(c)}}
  c.week=s.ph=="reg"?s.wk+1:s.ph=="po"?18+s.po.rd:22}
function seasonEnd(c){const s=c.season,R=standings(c),r=R[c.team],po=s.po,last=po.g.flat().filter(g=>g[0]==c.team||g[1]==c.team).pop();let fin="Missed the playoffs";
  if(last){const rd=po.g.findIndex(x=>x.includes(last)),won=(last[0]==c.team)==(last[2]>last[3]);fin=won?"Won the Super Bowl":"Lost in the "+RND[rd]}
  // job security at the end of the season (GUESS: numbers)
  const wins=po.g.flat().filter(g=>(g[0]==c.team&&g[2]>g[3])||(g[1]==c.team&&g[3]>g[2])).length;c.job=Math.max(0,Math.min(100,(c.job??60)+(last?5+wins*6:-12)+(r.w<6?-10:0)+(s.champ==c.team?20:0)));
  const sb=po.g[3][0];c.hist=c.hist||[];c.hist.push({yr:s.yr,w:r.w,l:r.l,t:r.t,fin,champ:s.champ,ru:sb[2]>sb[3]?sb[1]:sb[0]})}
// your game is over: store the score, play the rest of the week, show the results
function gameDone(c,my,op){const g=myGame(c);if(!g)return;const home=g[0]==c.team;g[2]=home?my:op;g[3]=home?op:my;simOthers(c);
  c.fans=Math.max(0,Math.min(100,c.fans+(my>op?4:my<op?-4:0)));c.job=Math.max(0,Math.min(100,(c.job??60)+(my>op?3:my<op?-3:0)));c.morale=Math.max(0,Math.min(100,c.morale+(my>op?3:my<op?-3:0)));advance(c)}
function simWeek(c){simOthers(c);advance(c)}
// next year's places in each division come from the final standings
function nextSeason(c){const R=standings(c),place={};for(const cf of CONFS)for(const dv of DIVS)divOrder(c,R,cf,dv).forEach((id,i)=>place[id]=i);
  c.year++;c.season=newSeason(c,c.year,place);c.week=1}
const recStr=r=>`${r.w}-${r.l}${r.t?"-"+r.t:""}`;
window.RGS2={makeSchedule,newSeason,standings,seeds,curGames,myGame,weekName,simWeek,gameDone,nextSeason,recStr,RND,divOrder,cmp,simScore,teamStr};
