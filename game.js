// Phase 2: playable offense. Defense and the opponent's drives are simulated.
// v2.6 draft: coin toss, kickoff returns, halftime, overtime, extra point or 2-pt try, difficulty.
(()=>{
const FW=53.3,PX=14,CLK=1.5,GAIN=2.7,U=2,SK=.8;
const cl=(v,a,b)=>Math.max(a,Math.min(b,v)),rr=(a,b)=>a+Math.random()*(b-a),ri=(a,b)=>Math.floor(rr(a,b+1)),D=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),avg=a=>a.reduce((s,x)=>s+x,0)/a.length;
const SKIN=["#f2c9a0","#e0a878","#c68642","#8d5524","#5c3a21","#3b2416"];
// routes: [yards forward, yards lateral] from the start spot (lateral: + toward middle, - toward sideline)
const RT={go:[[35,0]],slant:[[4,0],[12,9]],out:[[8,0],[8,-9]],curl:[[10,0],[7.5,0]],flat:[[1,-9],[3,-17]],post:[[10,0],[24,9]],
  hitch:[[6,0],[4.5,0]],corner:[[10,0],[19,-9]],drag:[[2,3],[5,22]],seam:[[32,1]],dig:[[12,0],[12,12]],wheel:[[1,-7],[6,-11],[28,-12]],screen:[[-1.5,-7],[-1.5,-9]],angle:[[2,-4],[6,4]],blk:null,fake:[[3,1.5]]};
// v2.8 playbook. k: pass | run | pa (play-action) | screen | draw.  f: spread (3 WR) or heavy (2 WR + fullback).
// good/bad: defensive looks this play is strong or weak against (see LOOKS). hole: in | out | power for runs.
const PB={
  quick:{n:"Quick Outs",k:"pass",f:"spread",r:{WR1:"out",WR2:"slant",WR3:"curl",TE1:"flat",RB:"flat"},good:["blitz","c3"],bad:["c2"],d:"Short, safe throws to the sideline and middle."},
  deep:{n:"Four Verticals",k:"pass",f:"spread",r:{WR1:"go",WR2:"post",WR3:"go",TE1:"seam",RB:"flat"},good:["c3","box"],bad:["prev","blitz"],d:"Everyone runs deep. Needs time to throw."},
  slants:{n:"Slants",k:"pass",f:"spread",r:{WR1:"slant",WR2:"slant",WR3:"slant",TE1:"flat",RB:"blk"},good:["blitz","man"],bad:["c3"],d:"Quick inside cuts. The RB stays in to block a blitzer."},
  curl:{n:"Curl-Flat",k:"pass",f:"spread",r:{WR1:"curl",WR2:"curl",WR3:"flat",TE1:"curl",RB:"flat"},good:["c3","prev"],bad:["man"],d:"Receivers stop and turn back in the soft spots of a zone."},
  smash:{n:"Smash",k:"pass",f:"spread",r:{WR1:"hitch",WR2:"hitch",WR3:"corner",TE1:"corner",RB:"flat"},good:["c2"],bad:["c3"],d:"Short hitch plus a corner route over it. Beats two deep safeties."},
  mesh:{n:"Mesh",k:"pass",f:"spread",r:{WR1:"go",WR2:"drag",WR3:"drag",TE1:"curl",RB:"angle"},good:["man","blitz"],bad:["prev"],d:"Two shallow crossers rub past each other. Hard to cover man to man."},
  shot:{n:"Deep Shot",k:"pass",f:"spread",r:{WR1:"post",WR2:"go",WR3:"dig",TE1:"seam",RB:"blk"},good:["man","box"],bad:["prev","c2"],d:"Big play: a post and a go route. The RB stays in to block."},
  seam:{n:"TE Seam",k:"pass",f:"spread",r:{WR1:"out",WR2:"out",WR3:"curl",TE1:"seam",RB:"wheel"},good:["c2","box"],bad:["man"],d:"The tight end splits the safeties down the middle."},
  screen:{n:"RB Screen",k:"screen",f:"spread",r:{WR1:"go",WR2:"go",WR3:"curl",TE1:"out",RB:"screen"},good:["blitz","man"],bad:["box"],d:"Let the rush come, dump it to the RB behind a wall of blockers."},
  pa:{n:"Play-Action",k:"pa",f:"heavy",r:{WR1:"post",WR2:"go",TE1:"seam",FB:"flat",RB:"fake"},good:["box","c3"],bad:["prev","blitz"],d:"Fake the handoff so linebackers step up, then throw over them."},
  inside:{n:"Inside Zone",k:"run",f:"spread",hole:"in",good:["c2","prev"],bad:["box"],d:"Run between the tackles. Follow the yellow arrow."},
  outside:{n:"Outside Stretch",k:"run",f:"spread",hole:"out",good:["blitz","box"],bad:["c2"],d:"Run wide and turn the corner."},
  power:{n:"Power",k:"run",f:"heavy",hole:"power",good:["c2","c3"],bad:["box"],d:"A fullback leads through the hole. Good for short yardage."},
  draw:{n:"Draw",k:"draw",f:"spread",hole:"in",good:["blitz","prev"],bad:["box"],d:"Looks like a pass, then a late handoff once the rush has gone past."}};
const PBIDS=Object.keys(PB);
// defensive looks shown before the snap. cb: corner cushion, lb: linebacker depth, bl: blitzers
const LOOKS={
  c2:{n:"Cover 2",d:"Two safeties deep, each guarding half the field. Corners stay short. Weak spots: the middle and between the safeties."},
  c3:{n:"Cover 3",d:"Three deep zones: both corners and one safety. Weak spots: short throws underneath and quick outs."},
  man:{n:"Man (Cover 1)",d:"Each defender follows one receiver, one safety deep. Crossing routes and slants get open."},
  blitz:{n:"Blitz",d:"Extra rushers come after the QB, leaving receivers alone. Throw it quick or screen it."},
  box:{n:"Run stuff",d:"Eight defenders near the line to stop the run. Throw deep or use play-action."},
  prev:{n:"Prevent",d:"Everyone plays deep to stop big plays. Short passes and runs are open."}};
window.RGPB={PB,PBIDS,LOOKS,RT};
// GUESS: difficulty numbers. cr catch radius, pr receiver pick radius, pc catch bonus, pk pocket time x, tk tackle odds +, ds defender speed x, ki knockdown/INT x, op opponent drive TD odds +
const DIFF={easy:{cr:4.6,pr:13,pc:.06,pk:1.25,tk:-.07,ds:.95,ki:.7,op:-.05},normal:{cr:3.6,pr:11,pc:0,pk:1,tk:0,ds:1,ki:1,op:0},hard:{cr:3,pr:9,pc:-.05,pk:.85,tk:.05,ds:1.04,ki:1.25,op:.05}};
let G=null,PY=7;
const fillP=pos=>({name:"Filler",pos,num:0,vis:[35,35,35,35],attrs:[35,35,35,35],face:[1,0,1,0],stats:{}});
// v3.2: an injured starter is replaced by the best healthy backup at his position (each backup fills one spot)
const pl=(ps,pos,i)=>{const k=(ps===G.my?"m":"o")+pos+i;if(G.sub[k])return G.sub[k];const s=ps.find(p=>p.pos==pos&&!p.bench&&p.slot===i);if(s&&!(s.inj>0))return s;
  const used=Object.values(G.sub),b=ps.filter(p=>p.pos==pos&&p.bench&&!(p.inj>0)&&!used.includes(p)).sort((a,b)=>b.ovr-a.ovr)[0];if(b){G.sub[k]=b;return b}
  return G.fc[k]=G.fc[k]||fillP(pos)};
const sfx=n=>{if(window.SFX)SFX.play(n)};
// injuries happen after a game, not during it (there are no in-game subs)
// GUESS: each of your starters (not the kicker/punter) has a 1.5% chance, about one injury every 3 games. Mostly 1-2 weeks
function postInjuries(g){for(const p of g.my){if(p.bench||p.name=="Filler"||p.inj>0||POS[p.pos].side=="K"||Math.random()>=.015)continue;
  const r=Math.random(),w=r<.5?1:r<.75?2:r<.93?ri(3,4):ri(6,8);p.inj=w;g.inj.push(`${p.pos} ${p.name} (${w} week${w>1?"s":""})`)}}
const sa=(ps,sd)=>avg(ps.filter(p=>!p.bench&&POS[p.pos].side==sd).map(p=>p.vis[0]));
const ent=(p,tm,role,x,y)=>({p,tm,role,x,y,vx:0,vy:0,spd:(5.5+p.vis[1]*.035)*SK*(tm?G.df.ds:1),rt:null,ri:0,cd:0,sl:0});
const nm=p=>p.name.split(" ")[1]||p.name;
const st=(p,k,v)=>{p.stats=p.stats||{};p.stats[k]=(p.stats[k]||0)+v;p.ss=p.ss||{};p.ss[k]=(p.ss[k]||0)+v;const m=G.gs.get(p)||{};m[k]=(m[k]||0)+v;G.gs.set(p,m)};
const mv=(e,tx,ty,sp,dt)=>{const dx=tx-e.x,dy=ty-e.y,d=Math.hypot(dx,dy);if(d<.05)return true;const s=Math.min(d,sp*dt);e.x+=dx/d*s;e.y+=dy/d*s;e.vx=dx/d*sp;e.vy=dy/d*sp;return d<=s+.001};
const scr=(x,y)=>[(x-G.cam.x)*PX*G.z+G.W/2,(y-G.cam.y)*PY*G.z+G.H/2+10],lerp=(g,r)=>({x:g.bs.x+(g.tgt.x-g.bs.x)*r,y:g.bs.y+(g.tgt.y-g.bs.y)*r});
// v2.5: field is drawn mirrored on even quarters; text is flipped back so it stays readable
const ft=(k,s,x,y)=>{if(G.fl<0){k.save();k.translate(x,y);k.scale(-1,1);k.fillText(s,0,0);k.restore()}else k.fillText(s,x,y)};
// v2.7 animations: an(e,name,secs) plays a one-off move; STAY moves end lying on the ground
const an=(e,k,d)=>{if(!e)return;e.an=k;e.at=G.time;e.ad=d||.36},STAY={dive:1,fall:1,sack:1,bdive:1,slide:1};
const pop=(x,y,s,c)=>G.fx.push({x,y,s,c:c||"#fff",t:0});
const shake=v=>{G.shk=Math.max(G.shk||0,v)};
const clock=s=>Math.floor(s/60)+":"+("0"+Math.floor(s%60)).slice(-2);
// the defense picks a look for this down. GUESS: weights by down and distance
function pickLook(){const g=G,y=g.ytg,late=g.q>=4&&g.clk<90&&g.sc[1]>g.sc[0],w=late?{prev:5,c2:3,c3:2}:y<=2?{box:4,blitz:2,man:2,c3:1}:y>=8&&g.down>=2?{blitz:2.5,c2:2.5,c3:2,man:2,prev:1}:{c3:3,c2:2.5,man:2,box:1.5,blitz:1};
  let t=Math.random()*Object.values(w).reduce((a,b)=>a+b,0);for(const k in w){t-=w[k];if(t<=0)return k}return"c3"}
function setup(keep){const g=G,ps=g.my,qs=g.op,los=g.x,c=26.65,o=[];
  const O=(p,r,x,y)=>{const e=ent(p,0,r,x,y);o.push(e);return e},E=(p,r,x,y)=>ent(p,1,r,x,y);
  if(!PB[g.pid]||!g.pb.includes(g.pid))g.pid=g.pb[0];const P=PB[g.pid],hv=P.f=="heavy";if(!keep||!g.look)g.look=pickLook();const L=g.look;
  g.qb=O(pl(ps,"QB",0),"QB",los-3.8,c);g.rb=O(pl(ps,"RB",0),"RB",los-6,c);
  g.w=[O(pl(ps,"WR",0),"WR1",los-.5,6),O(pl(ps,"WR",1),"WR2",los-.5,47.3)];if(!hv)g.w.push(O(pl(ps,"WR",2),"WR3",los-1.8,38));
  g.fb=hv?O(pl(ps,"RB",1),"FB",los-3.9,c+1.6):null;
  g.te=O(pl(ps,"TE",0),"TE1",los-.6,32.3);O(pl(ps,"TE",1),"TE2",los-.6,21.4);
  [24.4,26.2,28,29.8].forEach((y,i)=>O(pl(ps,"OL",i),"OL",los-.6,y));
  // defense lines up according to the look
  const lbd={box:3,blitz:2.5,prev:7}[L]||4.5,cbd={man:1.2,blitz:1.2,c2:1.5,c3:5,box:2,prev:7.5}[L],SF={c2:[[13,14],[13,39]],c3:[[6,36],[15,26.6]],man:[[6,36],[13,26.6]],blitz:[[5,36],[4,18]],box:[[4.5,31],[12,22]],prev:[[18,16],[18,37]]}[L];
  g.dl=[23.5,25.5,27.8,29.8].map((y,i)=>E(pl(qs,"DL",i),"DL",los+1.1,y));g.lb=[21,26.6,32].map((y,i)=>E(pl(qs,"LB",i),"LB",los+lbd,y));
  g.cb=[7,46.3].map((y,i)=>E(pl(qs,"CB",i),"CB",los+cbd,y));g.sf=SF.map(([x,y],i)=>E(pl(qs,"S",i),"S",los+x,y));
  g.dfs=[...g.dl,...g.lb,...g.cb,...g.sf];g.off=o;g.el=[...g.w,g.te,g.rb,...(g.fb?[g.fb]:[])];
  const[c0,c1]=g.cb,[l0,l1,l2]=g.lb,[s0,s1]=g.sf,o1=g.w[0],o2=g.w[1],sl=g.w[2]||g.fb,te=g.te,rb=g.rb;
  g.cov={c2:[[c0,o1,2],[c1,o2,2],[s0,o1,9],[s1,o2,9],[l2,te,3],[l0,rb,3],[l1,sl,3]],c3:[[c0,o1,5],[c1,o2,5],[s1,sl,7],[s0,sl,2.5],[l2,te,2.5],[l0,rb,2.5]],
    man:[[c0,o1,1.2],[c1,o2,1.2],[s0,sl,1.5],[l2,te,1.5],[l0,rb,1.5],[s1,te,8]],blitz:[[c0,o1,1],[c1,o2,1],[s0,sl,1.5],[l1,te,1.5]],
    box:[[c0,o1,1.8],[c1,o2,1.8],[s1,sl,6],[l2,te,2],[l0,rb,2],[s0,sl,2.5]],prev:[[c0,o1,7],[c1,o2,7],[s0,o1,12],[s1,o2,12],[l0,rb,5],[l2,te,5],[l1,sl,5]]}[L];
  g.bl=L=="blitz"?[l0,l2,s1]:[];g.spy=g.cov.some(a=>a[0]===l1)||g.bl.includes(l1)?null:l1;
  g.fl=g.q%2?1:-1;Object.assign(g,{cr:null,rec:null,catcher:null,runp:false,t:0,ph:"pre",stop:false,qr:null,tk:null,inp:{on:0},pm:false,drw:0,scrn:false,pa:false});route();g.cam=g.cam||{x:los,y:c};gui()}
function setupKR(){const g=G;g.fl=g.q%2?1:-1;const ps=g.my,qs=g.op,kl=g.kl,c=26.65,o=[];
  const O=(p,r,x,y)=>{const e=ent(p,0,r,x,y);o.push(e);return e},E=(p,r,x,y)=>ent(p,1,r,x,y);
  const rp=[pl(ps,"RB",0),pl(ps,"WR",0),pl(ps,"WR",1),pl(ps,"WR",2)].reduce((a,b)=>b.vis[1]>a.vis[1]?b:a);g.ret=O(rp,"KR",kl,c);
  const bp=[pl(ps,"RB",0),pl(ps,"WR",0),pl(ps,"WR",1),pl(ps,"WR",2),pl(ps,"TE",0),pl(ps,"TE",1),pl(ps,"OL",0),pl(ps,"OL",1),pl(ps,"OL",2),pl(ps,"OL",3),pl(ps,"LB",0)].filter(p=>p!==rp).slice(0,10);
  // dynamic-kickoff style: return team set up around their own 30-35, coverage team at the receiving 40
  const bl=bp.map((p,i)=>i<9?O(p,"BK",rr(30,34),6+i*5.2):O(p,"BK",Math.max(kl,0)+12,c));
  g.dfs=[...[0,1,2,3].map(i=>pl(qs,"DL",i)),...[0,1,2].map(i=>pl(qs,"LB",i)),pl(qs,"CB",0),pl(qs,"CB",1),pl(qs,"S",0),pl(qs,"S",1)].map((p,i)=>E(p,"KC",40,4+i*4.5));
  const free=[...g.dfs];for(const b of bl.slice().sort((a,b)=>a.y-b.y)){const d=free.reduce((a,x)=>Math.abs(x.y-b.y)<Math.abs(a.y-b.y)?x:a);free.splice(free.indexOf(d),1);b.tg=d}
  Object.assign(g,{bl:[],spy:null,drw:0,pa:false,scrn:false,mu:0,hy:null,x:kl,fd:999,kr:true,off:o,qb:g.ret,el:[],cov:[],dl:[],lb:[],cr:null,rec:null,catcher:null,runp:false,t:0,stop:false,qr:null,tk:null,hold:0,inp:{on:0}});g.cam=g.cam||{x:kl,y:c};gui()}
function block(c,dt){const g=G;for(const b of g.off){if(b===c||(!g.kr&&b.role=="QB"))continue;b.cool=Math.max(0,(b.cool||0)-dt);let d=b.tg;
    if(b.en>0){b.en-=dt;if(d&&!(d.gr>0)){d.hb=Math.max(d.hb||0,.05);b.x=d.x-.9;b.y=d.y}if(b.en<=0){b.cool=.8;b.tg=null}continue}
    if(!d||d.gr>0||d.hb>0){d=b.tg=g.dfs.filter(x=>!(x.gr>0)&&!(x.hb>0)).reduce((a,x)=>!a||D(x,b)<D(a,b)?x:a,null);if(!d){mv(b,c.x+2,c.y,b.spd*.5,dt);continue}}
    mv(b,d.x-.8,d.y+(c.y-d.y)*.1,b.spd*.9,dt);
    if(!(b.cool>0)&&D(b,d)<1.2){const t=cl(1.4+(b.p.vis[2]-d.p.vis[2])/50,.5,2.6)*rr(.6,1.3);b.en=t;d.hb=t}}}
function route(){const g=G,p=PB[g.pid];g.mu=p.good.includes(g.look)?1:p.bad.includes(g.look)?-1:0;
  for(const r of g.el){const s=r.y<26.65?1:-1,d=p.r&&RT[p.r[r.role]];r.rt=d?d.map(([f,l])=>[r.x+f,r.y+s*l]):null;r.ri=0;r.sx=r.x;r.sy=r.y;r.blk=p.r&&p.r[r.role]=="blk"}
  g.hy=p.hole?(p.hole=="out"?[19.8,33.5]:p.hole=="power"?[24.6,28.8]:[24.6,26.7,28.8])[ri(0,p.hole=="out"||p.hole=="power"?1:2)]+rr(-.4,.4):null}
function snap(k,rec){const g=G;if(g.ph!="pre")return;g.t=0;g.kind=k;g.qr=rec||null;
  const blk=avg(g.off.filter(e=>e.role=="OL").map(e=>e.p.vis[0])),rs=avg(g.dl.map(e=>e.p.vis[0]));
  const P=PB[g.pid];if(k=="pass"&&P.k=="run")k="run";g.kind=k;if((k=="run"&&P.k!="run")||k=="qb"){g.mu=0;if(k=="run")g.hy=26.7+rr(-2,2)}
  g.pk=(Math.random()<.12?rr(1.4,2.2):cl((3.6+(blk-rs)/25)*rr(.7,1.4),2,6))*g.df.pk*(1+.15*g.mu)*(g.look=="blitz"&&!g.el.some(r=>r.blk)?.8:1)*(g.look=="prev"?1.25:1);
  g.hold=cl(1.1+(blk-rs)/50,.6,2.2)*(1+.2*g.mu);sfx("hut");g.runp=k=="run"||k=="qb";g.drw=k=="pass"&&P.k=="draw"?.8:0;g.pa=k=="pass"&&P.k=="pa";g.scrn=P.k=="screen"&&!g.runp;if(g.drw)g.pk=0;g.ph="set";g.sn=k=="pass"?.25:.35;gui()}
function launch(){const g=G;if(g.kr){g.cr=g.ret;g.ph="run";g.t=0;g.hold=0;return gui()}if(g.runp){const hy=g.hy!=null?g.hy:26.7+rr(-2,2);g.hy=hy;g.dl.forEach(d=>{d.ty=Math.abs(d.y-hy)<2.4?hy+(d.y<hy?-2.4:2.4):d.y});g.cr=g.kind=="qb"?g.qb:g.rb;g.ph="run"}else g.ph="pocket";g.t=0;gui()}
function pre(i,d,dx,dy){if(d<14){let b=null,bd=45;for(const r of G.el){const s=scr(r.x,r.y),n=Math.hypot(s[0]-i.x,s[1]-12-i.y);if(n<bd){bd=n;b=r}}if(b)b==G.rb?snap("run"):snap("quick",b);return}
  if(dx>40&&Math.abs(dx)>Math.abs(dy)*1.2)return snap("qb");if(dx<-30)snap("pass")}
function moves(dx,dy){const c=G.cr;if(!c||c.dv>0||c.sld>0)return;if(c===G.qb&&dx<0&&Math.abs(dx)>=Math.abs(dy)){c.sld=.5;an(c,"slide",.5);pop(c.x,c.y,"SLIDE","#a6ff6a");return}if(dx>0&&Math.abs(dx)>=Math.abs(dy)){c.dv=rr(.2,.34);an(c,"bdive",.3);return}if((c.jcd||0)<=0){c.jk=.35;c.jcd=.7;c.jy=(dy<0?-1:1)*14;an(c,"juke",.3)}}
function scramble(){const g=G;g.cr=g.qb;g.ph="run";g.runp=false;g.kind="scr";g.t=0;g.hold=0;gui()}
function spike(){const g=G;if(g.ph!="pre"||g.pat||g.down>=4)return;g.res={kind:"spk",x:g.x};an(g.qb,"spike",.4);g.ph="dead";g.tm=1;g.stop=true;g.clk-=1;g.bn={a:"SPIKED",b:"Clock stopped"};g.bt=1;g.runp=false;g.catcher=null;sfx("whistle");gui()}
function kneel(){const g=G;if(g.ph!="pre")return;g.res={kind:"knee",x:g.x-1};an(g.qb,"kneel",.35);g.ph="dead";g.tm=.9;g.stop=false;g.bn={a:"TAKES A KNEE",b:""};g.bt=1;g.runp=false;g.catcher=null;gui()}
const follow=(e,dt)=>{if(!e.rt)return;if(e.ri<e.rt.length){const w=e.rt[e.ri];if(mv(e,w[0],w[1],e.spd,dt))e.ri++}else{const a=e.rt[e.rt.length-1],b=e.rt[e.rt.length-2]||[e.sx,e.sy],l=Math.hypot(a[0]-b[0],a[1]-b[1])||1;e.x+=(a[0]-b[0])/l*e.spd*.4*dt;e.y=cl(e.y+(a[1]-b[1])/l*e.spd*.4*dt,2,51)}};
function proj(e,T){let x=e.x,y=e.y,k=e.ri,s=e.spd*T;while(s>0&&e.rt&&k<e.rt.length){const[tx,ty]=e.rt[k],d=Math.hypot(tx-x,ty-y);if(d<=s){x=tx;y=ty;s-=d;k++}else{x+=(tx-x)/d*s;y+=(ty-y)/d*s;s=0}}return{x,y}}
function fire(tx,ty){const g=G,q=g.qb;if(g.cr===g.qb)g.cr=null;tx=Math.max(tx,q.x-1);ty=cl(ty,.5,FW-.5);g.tgt={x:tx,y:ty};g.T=Math.max(.4,Math.hypot(tx-q.x,ty-q.y)/26);
  let b=null,bd=1e9;for(const r of g.el){const p=proj(r,g.T),d=Math.hypot(p.x-tx,p.y-ty);if(d<bd){bd=d;b=r}}
  g.rec=bd<g.df.pr?b:null;g.bs={x:q.x,y:q.y};an(q,"throw",.36);sfx("throw");g.ph="fly";g.t=0;st(q.p,"att",1);gui()}
function thr(i){const g=G,q=g.qb,dx=i.x0-i.x,dy=i.y0-i.y;
  if(Math.hypot(dx,dy)<14){let b=null,bd=80;for(const r of g.el){const s=scr(r.x,r.y),d=Math.hypot(s[0]-i.x,s[1]-i.y);if(d<bd){bd=d;b=r}}if(!b)return;const p=proj(b,Math.max(.4,D(q,b)/26));return fire(p.x,p.y)}
  fire(q.x+dx/PX*GAIN,q.y+dy/PX*GAIN)}
function land(){const g=G,t=g.tgt,r=g.rec,q=g.qb.p;if(!r||D(r,t)>g.df.cr)return end("inc",g.x);
  const d=g.dfs.reduce((a,b)=>D(a,t)<D(b,t)?a:b),dd=D(d,t),len=Math.hypot(t.x-g.qb.x,t.y-g.qb.y);
  let pc=.5+r.p.vis[0]/260+(q.attrs[0]-60)/400-(dd<2.2?.3*d.p.vis[0]/100:0);if(len>25)pc*=cl(.55+q.attrs[1]/200,.5,1);pc=cl(pc+g.df.pc+.08*(g.mu||0),.12,.95);
  if(dd<2.2&&Math.random()<(.05+.15*d.p.vis[0]/100)*g.df.ki*(1-.3*(g.mu||0)))return end("inc",g.x);if(Math.random()<pc){if(dd<2.2||len>25){an(r,"leap",.45);r.lp=.45}else an(r,"catch",.28);sfx("catch");g.cr=r;g.catcher=r;g.ph="run";g.t=0;g.hold=0;st(q,"cmp",1);st(r.p,"rec",1);return}
  if(dd<2.2&&Math.random()<(.06+.14*d.p.vis[0]/100)*g.df.ki*(1-.3*(g.mu||0))){an(d,"catch",.4);d.x=t.x;d.y=t.y;st(q,"int",1);st(d.p,"dint",1);sfx("boo");return end("int",t.x)}
  end("inc",g.x)}
// a back kept in to block picks up the nearest free rusher
function pblock(r,q,dt){const g=G;let t=r.bt;if(t&&!(t.hb>0)){r.bt=t=null}
  if(!t){const fr=[...g.bl,...g.dl].filter(d=>!(d.hb>0)&&D(d,q)<8);t=fr.length?fr.reduce((a,b)=>D(a,q)<D(b,q)?a:b):null;if(!t)return mv(r,q.x-1,q.y+(r.y<q.y?-1.5:1.5),r.spd*.5,dt);
    mv(r,(t.x+q.x)/2,(t.y+q.y)/2,r.spd*.85,dt);if(D(r,t)<1.3){t.hb=cl(1.2+(r.p.vis[2]-t.p.vis[2])/50,.5,2.2)*rr(.7,1.3);r.bt=t;r.en=t.hb}return}
  r.x=t.x-.9;r.y=t.y;r.en=t.hb}
function air(dt){const g=G,q=g.qb;
  if(g.drw&&g.ph=="pocket"&&g.t>=g.drw){g.drw=0;g.runp=true;g.kind="run";g.cr=g.rb;g.ph="run";g.t=0;g.hold=.8;if(g.hy==null)g.hy=26.7;return gui()}
  if(g.ph=="pocket"&&g.qr&&g.t>=.3){const b=g.qr;g.qr=null;const p=proj(b,Math.max(.4,D(q,b)/26));return fire(p.x,p.y)}
  for(const r of g.el)if(r.blk&&r!==g.rec)pblock(r,q,dt);else if(g.ph=="fly"&&r==g.rec){const rem=Math.max(.15,g.T-g.t);mv(r,g.tgt.x,g.tgt.y,cl(D(r,g.tgt)/rem,r.spd*.5,r.spd*1.15),dt)}else follow(r,dt);
  for(const[d,r,c]of g.cov){if(g.pa&&d.role=="LB"&&g.t<.8+.25*g.mu){mv(d,g.x+1,d.y,d.spd*.6,dt);continue}mv(d,r.x+c,r.y,d.spd*(.8+d.p.vis[0]/500)*(1-.1*g.mu),dt)}
  if(g.ph=="fly"&&g.t>.2)for(const d of g.dfs.slice().sort((a,b)=>D(a,g.tgt)-D(b,g.tgt)).slice(0,2))mv(d,g.tgt.x,g.tgt.y,d.spd*.6,dt);
  const pk=g.t>g.pk;for(const d of g.dl){if(d.hb>0){d.hb-=dt;continue}mv(d,q.x,q.y,d.spd*(pk?(g.drw?.7:.95):.15),dt)}if(g.spy)mv(g.spy,q.x+3,q.y,g.spy.spd*(pk?.8:.2),dt);
  for(const b of g.bl){if(b.hb>0){b.hb-=dt;continue}if(g.t>.2)mv(b,q.x,q.y,b.spd*.6,dt)}
  const rush=[...g.dl,...g.bl];if(g.ph=="pocket"&&!g.drw&&(rush.some(d=>!(d.hb>0)&&D(d,q)<1.2)||g.t>g.pk+2)){const s=rush.reduce((a,b)=>D(a,q)<D(b,q)?a:b);s.fc=s.x>q.x?-1:1;s.x=q.x-s.fc*1.2;s.y=q.y+(s.y>q.y?.45:-.45);an(s,"dive");an(q,"fall",.36);st(s.p,"sk",1);sfx("crunch");shake(.25);return end("sack",q.x)}
  if(g.ph=="fly"&&g.t>=g.T)land()}
function carry(dt){const g=G,c=g.cr,i=g.inp,held=d=>(g.runp&&g.t<g.hold&&d.role=="DL")||d.hb>0;
  const scrm=g.cr===g.qb&&!g.runp&&c.x<g.x;if(scrm){for(const r of g.el)follow(r,dt);for(const[d,r,cc]of g.cov)if(!(d.gr>0))mv(d,r.x+cc,r.y,d.spd*(.8+d.p.vis[0]/500),dt)}
  const fade=cl((g.t-(2+c.p.vis[3]/40))*.08,0,.3);c.tire=fade/.3;
  const sp=c.spd*(1-fade)*(c.bs>0?1.2:.95)*(c.sl>0?.6:1);c.bs=Math.max(0,(c.bs||0)-dt);c.jk=Math.max(0,(c.jk||0)-dt);c.jcd=Math.max(0,(c.jcd||0)-dt);
  if(c.lp>0){c.lp-=dt;c.x+=c.spd*.35*dt;for(const d of g.dfs)if(!(d.gr>0))mv(d,c.x,c.y,d.spd*.5,dt);return}
  if(c.sld>0){c.sld-=dt;c.x+=sp*1.6*c.sld*dt;if(c.x>=100)return end("td",c.x);if(c.sld<=0)return end("slide",c.x);for(const d of g.dfs)if(!(d.gr>0))mv(d,c.x+.8,c.y,d.spd*.6,dt);return}
  if(c.dv>0){c.dv-=dt;c.pr=1;c.x+=sp*1.7*dt;if(c.x>=100)return end("td",c.x);if(g.dfs.some(d=>!(d.gr>0)&&D(d,c)<1.6))c.dv=Math.min(c.dv,.04);if(c.dv<=0)return end("tackle",c.x);for(const d of g.dfs)if(!(d.gr>0))mv(d,c.x,c.y,d.spd*.95,dt);return}
  let vx,vy;const m=i.on?Math.hypot(i.x-i.x0,i.y-i.y0):0;
  if(S.set.joy&&m>12){vx=sp*(i.x-i.x0)/m;vy=sp*(i.y-i.y0)/m;if(vx<-sp*.25){vx=-sp*.25;vy=Math.sign(vy||1)*Math.sqrt(sp*sp-vx*vx)}}else{const sv=i.on?cl((i.y-i.y0)/45,-1,1):0;vy=sv*sp*.6;vx=Math.sqrt(sp*sp-vy*vy)}
  c.x+=vx*dt;c.y+=(vy+(c.jy||0))*dt;c.jy=(c.jy||0)*.85;c.vx=vx;c.vy=vy;
  if(c.x>=100)return end("td",c.x);if(c.y<0||c.y>FW)return end("oob",c.x);
  if(g.kr||g.runp||g.scrn)block(c,dt);else for(const e of g.off)if(e.role=="OL")mv(e,g.x+.8,e.y,2.5,dt);
  for(const d of g.dfs){d.cd-=dt;if(d.gr>0){d.gr-=dt;if(d.gr<=0&&d.an=="trip")d.an=null;continue}if(scrm&&g.cov.some(a=>a[0]===d))continue;const h=held(d);if(d.hb>0)d.hb-=dt;
    if(h&&(g.kr||d.ty==null||d.hb>0))mv(d,c.x,c.y,d.spd*.25,dt);else if(h)mv(d,d.x+.01,d.ty,d.spd*.6,dt);else if(g.runp&&!g.kr&&g.t<.55+.25*g.mu&&d.role!="DL"&&!g.bl.includes(d))continue;else mv(d,c.x+c.vx*.3,c.y+c.vy*.3,d.spd*.95,dt);
    if(d.cd<=0&&D(d,c)<(d.hb>0?.95:1.35)){d.cd=1.5;const win=c.jk>0,p=cl(.68+(d.p.vis[0]-c.p.vis[0])/300+g.df.tk,.4,.92)*(d.hb>0?.18:h?.45:1)*(win?.7:1)*(g.kr?1:1-.1*(g.mu||0));
      if(Math.random()<p){st(d.p,"tk",1);d.gr=1.4;d.fc=d.x>c.x?-1:1;d.x=c.x-d.fc*1.3;d.y=c.y+(d.y>c.y?.45:-.45);an(d,"dive");an(c,"fall");shake(.12);sfx("thud");if(Math.random()<.12&&!win){c.x+=rr(1.5,3.5)}return end("tackle",c.x)}
      d.gr=1.3;c.bs=.8;an(d,"trip",.4);d.fc=d.x>c.x?-1:1;sfx("cheer");if(win)pop(c.x,c.y,"JUKE!","#a6ff6a");else{an(c,"stiff",.4);pop(c.x,c.y,"BROKEN TACKLE!","#f5c518")}}}
  }
function sep(){const g=G,a=[...g.off,...g.dfs].filter(e=>!(e.gr>0)&&e!==g.cr);for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++){const p=a[i],q=a[j],d=D(p,q);if(d<.9&&d>.001){const m=(.9-d)/2/d,ox=(p.x-q.x)*m,oy=(p.y-q.y)*m;p.x+=ox;p.y+=oy;q.x-=ox;q.y-=oy}}}
function end(k,x){const g=G,q=g.qb.p,y=Math.round(x-g.x),cr=g.cr||g.qb;g.res={kind:k,x,fd:!g.pat&&!g.kr&&(k=="tackle"||k=="oob"||k=="slide")&&x>=g.fd&&x<100};if(k=="tackle"&&g.cr&&!g.cr.an)g.cr.pr=1;g.ph="dead";g.tm=k=="td"?2.2:k=="inc"?2.5:g.res.fd?1.9:1.1;g.stop=k=="inc"||k=="oob"||k=="td";
  if(g.pat||g.kr){if(g.kr){st(cr.p,"kr",1);st(cr.p,"kryd",y);if(k=="td")st(cr.p,"krtd",1)}}
  else if(g.catcher&&k!="sack"&&k!="int"){st(q,"pyd",y);st(g.catcher.p,"recyd",y);if(k=="td"){st(q,"ptd",1);st(g.catcher.p,"rectd",1)}}
  else if(g.runp||(g.cr&&g.cr===g.qb)){const rp=g.cr.p;st(rp,"car",1);st(rp,"ryd",y);if(k=="td")st(rp,"rtd",1)}
  const B=g.pat?(k=="td"?["TWO POINTS!",nm(cr.p)]:null):{td:["TOUCHDOWN!!!",nm(cr.p)+" "+y+" yds"+(g.kr?" kick return":"")],sack:["SACKED",""],int:["INTERCEPTED",""],inc:["INCOMPLETE",""]}[k];g.bn=null;g.bq=null;if(k=="td")sfx("td");else if(k=="inc"||k=="oob")sfx("whistle");if(B){const o={a:B[0],b:B[1]};if(k=="inc"){g.bq=o;g.bd=1}else g.bn=o}g.bt=1.4;gui()}
function after(){const g=G,r=g.res,k=r.kind;
  if(g.pat){g.clk=g.pc;g.pat=false;if(k=="td")g.sc[0]+=2;return myEnd(k=="td"?"2-POINT TRY GOOD":"2-POINT TRY FAILED",kickStart(),0)}
  if(k=="td")return td();
  if(g.kr){g.kr=false;return scrim(cl(Math.round(r.x),1,99))}
  if(k=="int")return myEnd("INTERCEPTED",100-r.x,.1);
  if(k=="knee")g.clk-=22;if(!g.stop)g.clk-=5;
  if(k=="spk")g.down++;else if(k!="inc"){g.x=cl(r.x,1,99);if(g.x>=g.fd){g.down=1;if(g.x<100){pop(g.x,26.65,"FIRST DOWN!","#ffd400");sfx("first")}}else g.down++}else g.down++;
  g.ytg=g.down==1?Math.min(10,100-g.x):g.fd-g.x;if(g.down==1)g.fd=g.x+g.ytg;
  if(g.down>4)return myEnd("TURNOVER ON DOWNS",100-g.x,.06);
  g.go=false;nextPre()}
function nextPre(){const g=G,go=()=>{g.wait=.5;setup()};if(g.clk<=0)return clockOut(go);go()}
function scrim(x){const g=G;g.kr=false;g.x=x;g.down=1;g.ytg=Math.min(10,100-x);g.fd=x+g.ytg;g.go=false;nextPre()}
// GUESS: about 60% of kickoffs to the opponent are touchbacks to the 35, the rest are returned to their 22-42
const kickStart=()=>Math.random()<.6?35:ri(22,42);
const xpP=()=>cl(.94+(pl(G.my,"K",0).vis[0]-70)/400,.85,.99);
const line=()=>`${G.my0.id} ${G.sc[0]} - ${G.opp.id} ${G.sc[1]}`;
function show(a,b,t,next){const g=G;g.ph="sim";g.tm=t;g.bn={a,b};g.bt=99;g.nx=()=>{g.bn=null;next()};gui()}
function over(msg){const g=G;g.over=true;show(msg||"FINAL",line(),2.4,final)}
function toss(){const g=G,me=Math.random()<.5;g.rcv0=me?"me":"op";show("COIN TOSS",me?"You receive the kickoff":g.opp.id+" receives the kickoff",2.2,()=>me?kickoff():oppDrive("KICKOFF",kickStart(),0))}
// clock hit 0 at a dead ball: next quarter, halftime, overtime or final
// GUESS: overtime lasts one full quarter (real NFL is 10 min vs 15 min quarters, but short quarters left too little time for two drives)
function clockOut(cont){const g=G;
  if(g.q==1||g.q==3){g.q++;g.clk=g.Q;return show("END OF Q"+(g.q-1),"Teams switch ends",1.8,cont)}
  if(g.q==2)return show("HALFTIME",line(),3.4,()=>{g.q=3;g.clk=g.Q;g.rcv0=="op"?kickoff():oppDrive("2ND HALF KICKOFF",kickStart(),0)});
  if(g.q==4&&g.sc[0]==g.sc[1])return show("OVERTIME",line()+"   Both teams get the ball, then next score wins",3.6,()=>{g.q=5;g.clk=g.Q;g.ot={n:0};toss()});
  if(g.po&&g.sc[0]==g.sc[1])return show("ANOTHER OVERTIME",line()+"   Playoff games cannot end in a tie: next score wins",3,()=>{g.q++;g.clk=g.Q;toss()});
  over("")}
function td(){const g=G;g.sc[0]+=6;g.kr=false;g.bn=null;if(g.ot&&g.ot.n>=1&&g.sc[0]>g.sc[1])return over("TOUCHDOWN - YOU WIN");g.ph="pat";gui()}
function xp(){const g=G,ok=Math.random()<xpP();if(ok)g.sc[0]++;myEnd(ok?"EXTRA POINT GOOD":"EXTRA POINT MISSED",kickStart(),0)}
function two(){const g=G;g.pat=true;g.pc=g.clk;g.x=98;g.down=1;g.ytg=2;g.fd=100;g.go=false;g.wait=.4;setup()}
function kickoff(){const g=G;sfx("kick");g.kl=Math.random()<.45?-rr(1,6):rr(3,16);setupKR();g.ph="ko";g.bn={a:"KICKOFF",b:g.kl<0?"Into the end zone: return it, or take a touchback at your 35":"Lands at your "+Math.round(g.kl)+": return it"};g.bt=99;gui()}
function kret(){const g=G;if(g.ph!="ko")return;g.bn=null;g.ph="set";g.sn=.5;gui()}
function ktb(){const g=G;if(g.ph!="ko"||g.kl>=0)return;g.kr=false;show("TOUCHBACK","Ball on your 35",1.2,()=>scrim(35))}
// your possession is over; the opponent gets the ball at `start` (their own yard line)
function myEnd(msg,start,bonus){const g=G;g.go=false;g.pat=false;g.kr=false;
  if(g.ot){g.ot.n++;if(g.ot.n>=2&&g.sc[0]!=g.sc[1])return over(msg)}
  if(g.clk<=0)return show(msg,line(),1.8,()=>clockOut(()=>oppDrive(msg,start,bonus)));
  oppDrive(msg,start,bonus)}
function oppDrive(msg,start,bonus){const g=G,oS=sa(g.op,"O"),dS=sa(g.my,"D"),dur=ri(35,70),
    // GUESS: near the end of a half or OT, a drive that needs more time than is left is less likely to score
    fr=g.q==2||g.q>=4?cl(g.clk/dur,0,1):1;
  const pT=cl(.2+(oS-dS)/150+bonus+(start-25)/300+g.df.op,.05,.6)*fr,pF=(.16+(start-25)/400)*Math.min(1,fr*2),r=Math.random();let res,sc=0,nx=25;
  if(r<pT){g.sc[1]+=7;res="TOUCHDOWN";sc=1;sfx("boo")}else if(r<pT+pF){g.sc[1]+=3;res="FIELD GOAL";sc=1}else{res=Math.random()<.2?"TURNOVER":"PUNT";nx=ri(20,42)}
  g.clk-=dur;g.pend=sc?kickoff:()=>scrim(nx);g.ph="sim";g.tm=3.4;g.bn={a:msg,b:g.opp.id+" drive: "+res};g.bt=99;g.nx=afterOpp;gui()}
function afterOpp(){const g=G;g.bn=null;if(g.ot){g.ot.n++;if(g.ot.n>=2&&g.sc[0]!=g.sc[1])return over("")}if(g.clk<=0)return clockOut(g.pend);g.pend()}
function special(k){const g=G,x=g.x;
  if(k=="fg"){const d=Math.round(117-x),kk=pl(g.my,"K",0),p=cl(.97-(d-22)*.014+(kk.vis[0]-70)/250,.04,.97);
    sfx("kick");if(Math.random()<p){g.sc[0]+=3;sfx("cheer");return myEnd("FIELD GOAL GOOD",kickStart(),0)}sfx("miss");return myEnd("FIELD GOAL MISSED",100-x,0)}
  const net=cl(ri(36,50)+(pl(g.my,"P",0).vis[0]-70)/8,28,60);myEnd("PUNT",x+net>=100?20:100-(x+net),-.04)}
function fin(){const g=G,f=g.nx;g.nx=null;if(f)f()}
function final(){const g=G;postInjuries(g);g.ph="end";g.bn=null;gui()}
function finish(save){const c=S.career;if(save){const w=G.sc[0]>G.sc[1],l=G.sc[0]<G.sc[1];c.rec=c.rec||{w:0,l:0,t:0};w?c.rec.w++:l?c.rec.l++:c.rec.t++;
  c.log.push({yr:c.year,wk:c.week,opp:G.opp.id,s:G.sc.slice()});for(const p of G.my)if(!p.bench)p.gp=(p.gp||0)+1;if(window.RGAW)RGAW.gameDone(c,G.gs);if(window.RGS2&&c.season)RGS2.gameDone(c,G.sc[0],G.sc[1])}
  cancelAnimationFrame(G.raf);G.el0.remove();if(window.SFX)SFX.crowd(false);G=null;S.view=save&&c.season&&c.season.last?"weekres":"home";if(save)window.save();render()}
// play-call menu: the active playbook, marked against the look the defense is showing
function pmenu(){const g=G,L=LOOKS[g.look],tag=id=>PB[id].good.includes(g.look)?["#3ddc4f","▲ good vs this look"]:PB[id].bad.includes(g.look)?["#ff5a3c","▼ weak vs this look"]:["#fff",""];
  return`<div style="position:fixed;left:40px;right:40px;top:26px;bottom:30px;background:#0b1428f2;border:2px solid #fff;border-radius:8px;padding:8px;overflow:auto;text-align:left;font-size:12px">
  <div style="margin-bottom:6px"><span style="color:#f5c518">DEFENSE SHOWS: ${L.n.toUpperCase()}</span> <span style="opacity:.75">${L.d}</span></div>
  <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:4px">${g.pb.map(id=>{const[c,t]=tag(id),p=PB[id];return`<button class="btn" data-p="pk" data-id="${id}" style="margin:0;text-align:left;border-color:${c};background:${id==g.pid?"#17284f":"#0000"};font-size:12px;padding:5px 6px">${p.n}<br><small style="font-size:10px;color:${c}">${t||({run:"Run",draw:"Run",pass:"Pass",pa:"Pass",screen:"Pass"})[p.k]}</small></button>`}).join("")}</div>
  <div style="text-align:center;margin-top:6px"><button class="btn" data-p="pm" style="margin:0">Close</button></div></div>`}
function gui(){const g=G,e=g.gui;let h="";const B=(p,t)=>`<button class="btn" style="background:#17284fdd" data-p="${p}">${t}</button>`;
  if(g.ph=="ko")h=B("kret","Return kick")+(g.kl<0?B("ktb","Touchback (35)"):"");
  if(g.ph=="pat")h=B("xp","Kick extra point ("+Math.round(xpP()*100)+"%)")+B("two","Go for 2");
  if(g.ph=="pre"&&!(g.wait>0)){if(g.down==4&&!g.go)h=B("go","Go for it")+B("punt","Punt")+(g.x>=52?B("fg","Field goal "+Math.round(117-g.x)+"y"):"");else h=`<div style="position:fixed;right:46px;top:24px">${B("pm","Play: "+PB[g.pid].n+" ▾")}</div>${g.pm?pmenu():""}${g.pat?"":`<div style="position:fixed;left:6px;bottom:26px">${B("knee","Kneel")}${g.down<4?B("spk","Spike"):""}</div>`}`}
  if(g.ph=="end"){const L=[...g.gs].filter(([p,m])=>m.att||m.car||m.rec||m.kr).map(([p,m])=>`${nm(p)}: ${m.att?`${m.cmp||0}/${m.att} ${m.pyd||0}yd ${m.ptd||0}TD ${m.int||0}INT `:""}${m.car?`${m.car} car ${m.ryd||0}yd ${m.rtd||0}TD `:""}${m.rec?`${m.rec} rec ${m.recyd||0}yd ${m.rectd||0}TD `:""}${m.kr?`${m.kr} KR ${m.kryd||0}yd${m.krtd?" "+m.krtd+"TD":""}`:""}`);
    h=`<div style="display:inline-block;width:min(92vw,560px);background:#000d;border:2px solid #fff;border-radius:8px;padding:8px;text-align:left"><div style="font-size:16px;color:#f5c518">FINAL${g.ot?" (OT)":""}: ${g.my0.id} ${g.sc[0]} - ${g.opp.id} ${g.sc[1]} ${g.sc[0]>g.sc[1]?"WIN":g.sc[0]<g.sc[1]?"LOSS":"TIE"}</div><div style="max-height:calc(100vh - 150px);overflow:auto;font-size:12px;margin:4px 0">${L.join("<br>")}${g.inj.length?`<div style="color:#ff7a5c;margin-top:4px">Injuries: ${g.inj.join(", ")}</div>`:""}</div><div style="text-align:center"><button class="btn" style="background:#17284f" data-p="done">Continue</button></div></div>`}
  e.innerHTML=h+(g.ph!="end"?`<button class="btn" style="position:fixed;right:6px;top:22px;padding:3px 8px;background:#17284fdd" data-p="quit">X</button>`:"")}
// which picture a player shows this frame: one-off moves first, then lying down, then what the play calls for
function poseOf(e){const g=G,t=g.time-(e.at||0),ph=g.ph,carry=e===g.cr||(e===g.qb&&!g.cr&&(ph=="pre"||ph=="set"||ph=="pocket"))||(g.kr&&e===g.ret&&ph!="dead");
  const flat=e.gr>0||e.pr||(e.an&&(STAY[e.an]||e.an=="trip"));
  if(ph=="dead"&&g.res&&g.res.fd&&e===g.cr){if(g.tm<1.15){e.gr=0;e.pr=0;return g.tm>1?"signal0":"signal"+(1+Math.floor(g.time*4)%2)}if(flat&&g.tm<1.5)return"getUp"+Math.min(2,Math.floor((1.5-g.tm)/.12))}
  if(ph=="dead"&&flat&&g.res&&g.res.kind!="td"&&g.tm<.45)return"getUp"+Math.min(2,Math.floor((.45-g.tm)/.15));
  if(e.an){const n=e.an,d=e.ad;
    if(n=="throw")return t<d?"throw"+Math.min(2,Math.floor(t/d*3)):null;
    if(n=="kneel")return"kneel"+(t<d?0:1);if(n=="leap"){if(t<d)return"leap"+Math.min(2,Math.floor(t/d*3));e.an=null}else if(n=="spike")return"spike"+(t<d*.5?0:1);
    if(STAY[n]||n=="trip")return n+Math.min(3,Math.floor(t/d*4));
    if(t<d)return n=="catch"?"catch":n=="stiff"?"stiff":n=="juke"?"juke":null;e.an=null}
  if(e.gr>0||e.pr)return"down";
  if(ph=="dead"&&g.res&&g.res.kind=="td"&&e===g.cr)return Math.floor(g.time*3)%3==2?"spike1":"celeb";
  if(ph=="pre"||ph=="set"||ph=="ko"){if(g.kr)return"ready";return e.role=="OL"||e.role=="DL"?"three":e.role=="QB"?"qbset":e.role=="TE2"?"three":"ready"}
  if(e.ms>1.2){const f=Math.floor((e.rp||0)*8/2.6)%8;return(carry?"carry":"run")+f}
  if(e.role=="OL"||e.role=="DL"||e.role=="BK"||e.role=="TE2"||e.en>0)return ph=="dead"?"stand":"block"+(Math.floor(g.time*3+e.y)%2);
  if(e===g.qb&&(ph=="pocket"||ph=="fly"))return"qbset";
  return ph=="dead"?"stand":"ready"}
function sprite(k,e){const g=G,[x,y]=scr(e.x,e.y),X=Math.round(x),Y=Math.round(y),u=U*(1+(g.z-1)*.75);
  // speed and run-cycle phase from how far the player moved since the last frame
  const mvd=e.lx==null?0:Math.hypot(e.x-e.lx,e.y-e.ly),dvx=e.lx==null?0:e.x-e.lx;e.lx=e.x;e.ly=e.y;const df=g.dtf||1/60;
  e.ms=(e.ms||0)*.7+mvd/df*.3;e.rp=(e.rp||0)+mvd;if(Math.abs(dvx)/df>1.5&&!(e.gr>0)&&!e.an)e.fc=dvx>0?1:-1;if(!e.fc)e.fc=e.tm?-1:1;
  if(g.ph=="pre"||g.ph=="set"||g.ph=="ko")e.fc=e.tm?-1:1;
  const pose=poseOf(e),lying=/^(down|dive3|fall3|sack3|trip3|bdive3|slide2)$/.test(pose),team=e.tm?g.opp:g.my0,num=e.p.num||null;
  k.fillStyle="#0005";k.fillRect(X-(lying?13:6)*u/2*1.6,Y-u,(lying?13:6)*u*1.6,u*1.5);
  const f=window.RGS&&RGS.get(team,e.tm?g.away:false,SKIN[(e.p.face||[1])[0]]||SKIN[1],num,pose,e.fc*g.fl<0);
  if(!f){e.hb=false;const t=e.tm?g.dc:g.mc,R=(a,b,w,h,c)=>{k.fillStyle=c;k.fillRect(X+a*u,Y+b*u,w*u,h*u)};if(lying){R(-5,-4,10,3,t.c1);return}R(-3,-8,6,5,t.c1);R(-2,-12,4,4,SKIN[1]);return}
  k.save();k.translate(X,Y);k.scale(e.fc,1);k.drawImage(f.c,-f.ox*u,-f.oy*u,f.c.width*u,f.c.height*u);k.restore();
  e.hd=f.hand?[X+e.fc*f.hand[0]*u,Y+f.hand[1]*u]:null;e.hb=!!f.ball;
  if(G.ph=="pocket"&&G.el.includes(e)){k.fillStyle="#f5c518";k.font="bold 11px monospace";ft(k,"★",X-5,Y-25*u-2)}}
function dots(k,a,b,col){const len=Math.hypot(b.x-a.x,b.y-a.y),h=Math.min(28,len*.9);k.fillStyle=col;for(let n=1;n<=14;n++){const r=n/14,p=scr(a.x+(b.x-a.x)*r,a.y+(b.y-a.y)*r);k.fillRect(p[0]-1.5,p[1]-Math.sin(Math.PI*r)*h-1.5,3,3)}}
// grass texture (drawn once) and the crowd behind each end zone
const GRASS=(()=>{try{const c=document.createElement("canvas");c.width=c.height=32;const k=c.getContext("2d");if(!k||!k.createPattern)return null;let s=7;const r=()=>(s=(s*16807)%2147483647)/2147483647;
  for(let i=0;i<70;i++){k.fillStyle=r()<.5?"#00000016":"#ffffff10";k.fillRect(Math.floor(r()*32),Math.floor(r()*32),r()<.3?2:1,1)}return k.createPattern(c,"repeat")||null}catch(e){return null}})();
let CROWD=null;
function stands(k,t0,yw,pxz){const g=G;if(!CROWD){try{const c=document.createElement("canvas");c.width=64;c.height=64;/* drawn at 2x */const q=c.getContext("2d");if(q&&q.createPattern){let s=11;const r=()=>(s=(s*16807)%2147483647)/2147483647;
    const cols=[g.my0.c1,g.my0.c2,g.opp.c1,"#e8e8e8","#d9b45a","#8a5a2b","#c43","#358"];q.fillStyle="#1d2230";q.fillRect(0,0,64,64);
    for(let y=0;y<64;y+=8){q.fillStyle="#2a3042";q.fillRect(0,y+6,64,2);for(let x=(y/8%2)*3;x<64;x+=6){if(r()<.15)continue;q.fillStyle=cols[Math.floor(r()*cols.length)];q.fillRect(x,y+3,4,3);q.fillStyle=SKIN[Math.floor(r()*6)];q.fillRect(x+1,y+1,2,2)}}
    q.fillStyle="#0006";q.fillRect(0,0,64,64);
    CROWD={p:q.createPattern(c,"repeat"),c}}else CROWD={}}catch(e){CROWD={}}}
  if(!CROWD.p)return;const a=scr(-10,0)[0],b=scr(110,0)[0];k.fillStyle=CROWD.p;k.save();k.translate(0,t0+(g.time*8|0)%2);if(a>0)k.fillRect(-2,-t0-4,a-6*pxz+2,yw+t0+40);if(b<G.W)k.fillRect(b+6*pxz,-t0-4,G.W-b,yw+t0+40);k.restore();
  k.fillStyle="#2d4a2a";if(a>0)k.fillRect(a-6*pxz,t0,6*pxz,yw);if(b<G.W)k.fillRect(b,t0,6*pxz,yw)}
// goalpost seen from the side: post at the end line, crossbar across the field (up/down the screen), uprights leaning away
function goalpost(k,x,dir,pxz,pyz){const c=26.65,b=scr(x,c),L=scr(x,c-3.08),Rr=scr(x,c+3.08),hz=Math.round(-dir*10*pxz/14),ht=Math.round(30*pxz/14),up=Math.round(46*pxz/14),bx=b[0]+hz;
  const ln=(x0,y0,x1,y1,w,col)=>{k.strokeStyle=col;k.lineWidth=w;k.beginPath();k.moveTo(x0,y0);k.lineTo(x1,y1);k.stroke()};
  k.fillStyle="#0003";k.fillRect(Math.min(b[0],bx),b[1]-1,Math.abs(hz)+4,4);
  ln(b[0],b[1],b[0],b[1]-ht,4,"#f2d41f");ln(b[0],b[1]-ht,bx,b[1]-ht,4,"#f2d41f");          // post and neck
  ln(bx-3,b[1]-ht-2,bx+3,b[1]-ht-2,4,"#f2d41f");                                          // crossbar, end-on
  ln(bx+2,b[1]-ht-4,bx+2+hz*.15,b[1]-ht-up-4,3,"#c9aa0d");ln(bx-2,b[1]-ht,bx-2+hz*.15,b[1]-ht-up,3,"#f2d41f")}
function draw(){const g=G;if(innerWidth!=g.W||innerHeight!=g.H){g.W=innerWidth;g.H=innerHeight;PY=(g.H-34)/FW;g.cv.width=g.W*g.dpr;g.cv.height=g.H*g.dpr;g.ctx.setTransform(g.dpr,0,0,g.dpr,0,0)}const k=g.ctx,W=g.W,H=g.H;const sk=g.shk>0?Math.sin(g.time*97)*g.shk*14:0,sk2=g.shk>0?Math.cos(g.time*83)*g.shk*10:0;k.setTransform(g.fl<0?-g.dpr:g.dpr,0,0,g.dpr,(g.fl<0?W*g.dpr:0)+sk*g.dpr,sk2*g.dpr);const f=g.cr||(g.ph=="fly"?lerp(g,cl(g.t/g.T,0,1)):g.qb);
  const zt=g.cr&&g.ph!="dead"&&(g.cr!==g.qb||g.qb.x>=g.x)?1.45:1,sm=g.ph=="run"||g.ph=="fly"||g.ph=="pocket"?.1:.04;g.z+=(zt-g.z)*.06;const pyz=PY*g.z,pxz=PX*g.z,hv=(H-34)/2/pyz;
  g.cam.x+=(f.x+(g.cr?4:7)-g.cam.x)*sm;g.cam.y+=(cl(g.cr?g.cr.y:FW/2,hv,FW-hv)-g.cam.y)*.1;k.imageSmoothingEnabled=false;k.fillStyle="#2c5a22";k.fillRect(0,0,W,H);
  const t0=scr(0,0)[1],yw=FW*pyz;
  stands(k,t0,yw,pxz);
  for(let i=-10;i<110;i+=5){k.fillStyle=i<0||i>=100?(i<0?g.mc.c1:g.dc.c1):(i/5%2?"#4a8636":"#528f3c");k.fillRect(scr(i,0)[0],t0,5*pxz+1,yw)}
  if(GRASS){k.save();k.translate(scr(0,0)[0],t0);k.fillStyle=GRASS;k.fillRect(scr(-10,0)[0]-scr(0,0)[0],0,120*pxz,yw);k.restore()}
  // end zone stripes, hash marks, sideline ticks, pylons
  k.fillStyle="#0002";for(const ez of[-10,100])for(let j=0;j<10;j+=2)k.fillRect(scr(ez+j,0)[0],t0,pxz,yw);
  k.fillStyle="#fffb";for(let i=1;i<100;i++){if(i%5==0)continue;const sx=scr(i,0)[0];for(const hy of[.6,23.6,29.1,52.1])k.fillRect(sx,scr(0,hy)[1],2,.6*pyz)}
  k.fillStyle="#ff7a1a";for(const px of[0,100,-10,110])for(const py of[0,FW]){const p=scr(px,py);k.fillRect(p[0]-3,p[1]-(py?6:0),6,6)}
  k.fillStyle="#fffc";k.font="bold 20px monospace";k.textAlign="center";
  for(let i=0;i<=100;i+=5){const sx=scr(i,0)[0];k.fillRect(sx,t0,2,yw);if(i%10==0&&i>0&&i<100){const n=String(Math.min(i,100-i));ft(k,n,sx,t0+8*pyz);ft(k,n,sx,t0+yw-3*pyz)}}
  k.fillRect(0,t0-1,W,2);k.fillRect(0,t0+yw,W,2);goalpost(k,-10,-1,pxz,pyz);goalpost(k,110,1,pxz,pyz);k.fillStyle=g.mc.c2;k.font="bold 24px monospace";ft(k,g.my0.name.toUpperCase(),scr(-5,0)[0],scr(0,26.6)[1]);k.fillStyle=g.dc.c2;ft(k,g.opp.name.toUpperCase(),scr(105,0)[0],scr(0,26.6)[1]);
  if(!g.kr&&(g.ph=="pre"||g.ph=="set"||g.ph=="pocket")){k.fillStyle="#3b5bdb";k.fillRect(scr(g.x,0)[0],t0,2,yw)}if(g.fd<=100){k.fillStyle="#ffd400";k.fillRect(scr(g.fd,0)[0],t0,2,yw)}
  if((g.ph=="pre"||g.ph=="set"||g.ph=="pocket")&&!g.runp){k.strokeStyle="#a6ff6a";k.lineWidth=2;for(const r of g.el)if(r.rt&&r.ri<r.rt.length){k.beginPath();const s=scr(r.x,r.y);k.moveTo(s[0],s[1]);for(let j=r.ri;j<r.rt.length;j++){const w=scr(r.rt[j][0],r.rt[j][1]);k.lineTo(w[0],w[1])}k.stroke();const e=scr(r.rt[r.rt.length-1][0],r.rt[r.rt.length-1][1]);k.fillStyle="#a6ff6a";k.fillRect(e[0]-3,e[1]-3,6,6)}}
  if(g.ph=="pre"&&g.hy!=null&&!g.kr){const a=scr(g.rb.x+1,g.rb.y),b=scr(g.x+2.5,g.hy);k.fillStyle="#ffd40099";for(let n=1;n<10;n++){const r=n/10;k.fillRect(a[0]+(b[0]-a[0])*r-2,a[1]+(b[1]-a[1])*r-2,4,4)}k.fillStyle="#ffd400";k.font="bold 22px monospace";k.textAlign="center";k.fillText("»",b[0],b[1]+6)}
  if(g.runp&&g.ph=="run"&&g.t<g.hold+1){k.fillStyle="#ffd400";k.font="bold 22px monospace";const h=scr(g.x+2.5,g.hy);k.fillText("»",h[0],h[1]+6)}
  const all=[...g.off,...g.dfs].sort((a,b)=>a.y-b.y);for(const e of all)sprite(k,e);
  let b=g.cr||g.qb,bp=scr(b.x,b.y),z=0;if(g.ph=="dead"&&g.res.kind=="inc"&&g.tgt)bp=scr(g.tgt.x,g.tgt.y);if(g.ph=="fly"){const r=cl(g.t/g.T,0,1),p=lerp(g,r);bp=scr(p.x,p.y);const hh=Math.min(28,Math.hypot(g.tgt.x-g.bs.x,g.tgt.y-g.bs.y)*.9),s0=scr(g.bs.x,g.bs.y),s1=scr(g.tgt.x,g.tgt.y);z=Math.sin(Math.PI*r)*hh;g.ba=Math.atan2(s1[1]-s0[1]-Math.cos(Math.PI*r)*Math.PI*hh,s1[0]-s0[0]);dots(k,g.bs,g.tgt,"#fff6")}
  k.fillStyle="#0005";k.fillRect(bp[0]-4,bp[1],8,3);{const hold=g.ph!="fly"&&!(g.ph=="dead"&&g.res.kind=="inc")&&b.hd,bi=window.RGS&&RGS.ball(g.ph=="fly"?g.ba:hold?-.6:0);
    const bx=hold?b.hd[0]:bp[0],by=hold?b.hd[1]:bp[1]-z-(g.ph=="dead"?5:12);if(hold&&b.hb){}else if(bi)k.drawImage(bi,Math.round(bx)-11,Math.round(by)-11,22,22);else{k.fillStyle="#7a3b12";k.fillRect(bx-4,by-3,8,5)}}
  for(const f of g.fx){const p=scr(f.x,f.y);k.globalAlpha=Math.min(1,(1-f.t)*2.5);k.font="bold 13px monospace";k.textAlign="center";k.fillStyle="#000";ft(k,f.s,p[0]+1,p[1]-62-f.t*24+1);k.fillStyle=f.c;ft(k,f.s,p[0],p[1]-62-f.t*24);k.globalAlpha=1}
  const i=g.inp;if(S.set.joy&&g.ph=="run"&&i.on){const m=Math.hypot(i.x-i.x0,i.y-i.y0),q=Math.min(1,34/Math.max(m,1));k.strokeStyle="#fff8";k.lineWidth=2;k.beginPath();k.arc(i.x0,i.y0,34,0,6.3);k.stroke();k.fillStyle="#ffffffaa";k.beginPath();k.arc(i.x0+(i.x-i.x0)*q,i.y0+(i.y-i.y0)*q,12,0,6.3);k.fill()}if(i.on&&g.ph=="pocket"&&Math.hypot(i.x-i.x0,i.y-i.y0)>=14){const q=g.qb,a={x:q.x,y:q.y},e={x:Math.max(q.x-1,q.x+(i.x0-i.x)/PX*GAIN),y:cl(q.y+(i.y0-i.y)/PX*GAIN,.5,FW-.5)},t=scr(e.x,e.y);dots(k,a,e,"#fff");}
  k.setTransform(g.dpr,0,0,g.dpr,0,0);k.fillStyle="#000";k.fillRect(0,0,W,22);k.fillStyle="#fff";k.font="bold 14px monospace";k.textAlign="left";k.fillText(`${g.my0.id} ${g.sc[0]}  ${g.opp.id} ${g.sc[1]}`,10,16);k.textAlign="center";k.fillText(`${g.q>4?"OT":"Q"+g.q}  ${clock(Math.max(0,g.clk))}`,W/2,16);k.textAlign="right";
  k.fillText(g.ph=="ko"||g.kr?"Kickoff":g.ph=="pat"?"Extra point":g.pat?"2-pt try":["1st","2nd","3rd","4th"][g.down-1]+" & "+(g.fd>=100?"Goal":Math.round(g.ytg)),W-40,16);
  const pn=g.cr||g.qb;k.textAlign="left";k.fillText(nm(pn.p)+" ["+pn.p.pos+"]",10,H-8);if(g.ph=="pre"&&!(g.wait>0)){const P=PB[g.pid],run=P.k=="run";k.textAlign="center";k.font="12px monospace";k.fillText(run?"Drag back: snap and run   Swipe forward: QB run   Tap a receiver: quick pass":P.k=="draw"?"Drag back: snap (late handoff)   Tap a receiver: quick pass   Tap RB: run":"Drag back: snap   Swipe forward: QB run   Tap a player: quick pass   Tap RB: run",W/2,H-8)}
  if(g.ph=="run"&&g.cr===g.qb&&g.qb.x>=g.x&&!(g.qb.sld>0)){k.textAlign="center";k.font="12px monospace";k.fillText("Swipe back: slide (no big hit, no fumble)",W/2,H-8)}
  if((g.ph=="pre"||g.ph=="set")&&g.look&&!g.kr){k.textAlign="left";k.font="bold 12px monospace";const t="DEF: "+LOOKS[g.look].n.toUpperCase();k.fillStyle="#000a";k.fillRect(6,26,t.length*7.3+10,17);k.fillStyle="#f5c518";k.fillText(t,11,39)}
  if(g.bn){k.fillStyle="#000b";k.fillRect(0,H/2-34,W,68);k.fillStyle="#f5f500";k.font="bold 30px monospace";k.textAlign="center";k.fillText(g.bn.a,W/2,H/2+2);k.fillStyle="#fff";k.font="bold 14px monospace";k.fillText(g.bn.b,W/2,H/2+24)}
  if(H>W){k.fillStyle="#000e";k.fillRect(0,0,W,H);k.fillStyle="#fff";k.font="bold 18px monospace";k.textAlign="center";k.fillText("Rotate to landscape",W/2,H/2)}}
function step(dt){const g=G;g.time+=dt;g.dtf=dt;g.shk=Math.max(0,(g.shk||0)-dt);for(const f of g.fx)f.t+=dt;g.fx=g.fx.filter(f=>f.t<1);if(g.bn&&g.bt>0){g.bt-=dt;if(g.bt<=0&&g.ph!="sim")g.bn=null}
  const p=g.ph;if(p=="set"){g.sn-=dt;if(g.sn<=0)launch()}
  else if(p=="pocket"||p=="fly"||p=="run"){g.t+=dt;g.clk-=dt*CLK;p=="run"?carry(dt):air(dt);if(G&&G.ph!="dead")sep()}
  else if(p=="dead"){g.tm-=dt;if(g.bq){g.bd-=dt;if(g.bd<=0){g.bn=g.bq;g.bq=null;g.bt=1.3}}if(g.tm<=0)after()}else if(p=="sim"){g.tm-=dt;if(g.tm<=0)fin()}
  else if(p=="pre"&&g.wait>0){g.wait-=dt;if(g.wait<=0)gui()}}
window.startGame=(c,oppId,opt)=>{opt=opt||{};CROWD=null;const my0=T(c.team),opp=T(oppId),el0=document.createElement("div"),cv=document.createElement("canvas"),gu=document.createElement("div");
  el0.style.cssText="position:fixed;inset:0;z-index:20;background:#000;touch-action:none";gu.style.cssText="position:absolute;left:0;right:0;bottom:6px;text-align:center;z-index:2";el0.appendChild(cv);el0.appendChild(gu);document.body.appendChild(el0);
  const dpr=window.devicePixelRatio||1,W=innerWidth,H=innerHeight;PY=(H-34)/FW;cv.width=W*dpr;cv.height=H*dpr;cv.style.cssText="width:100%;height:100%;display:block";const ctx=cv.getContext("2d");ctx.scale(dpr,dpr);
  const Q=(S.set.qmins||2)*60;G={my:c.league[my0.id],op:c.league[opp.id],my0,opp,mc:{c1:my0.c1,c2:my0.c2},dc:{c1:opp.c1,c2:opp.c2},el0,gui:gu,ctx,W,H,Q,q:1,clk:Q,sc:[0,0],x:25,down:1,ytg:10,fd:35,gs:new Map(),fc:{},pb:(()=>{const a=(c.pb||[]).filter(id=>PB[id]);return a.length?a:PBIDS.slice()})(),pid:null,look:null,z:1,cv,dpr,time:0,over:false,go:false,df:DIFF[S.set.diff]||DIFF.normal,ot:null,rcv0:null,kr:false,pat:false,fx:[],shk:0,sub:{},inj:[],away:!!(window.RGS&&RGS.clash(my0,opp)),po:!!opt.po};
  const g=G,mx=e=>g.fl<0?g.W-e.clientX:e.clientX;
  el0.addEventListener("pointerdown",e=>{if((e.target.closest&&e.target.closest("button"))||g.pm)return;g.inp={on:1,x0:mx(e),y0:e.clientY,x:mx(e),y:e.clientY,t0:e.timeStamp}});
  el0.addEventListener("pointermove",e=>{if(g.inp.on){g.inp.x=mx(e);g.inp.y=e.clientY}});
  const up=e=>{const i=g.inp;if(!i.on)return;i.on=0;const dx=i.x-i.x0,dy=i.y-i.y0,d=Math.hypot(dx,dy),fast=e.timeStamp-i.t0<280;
    if(g.ph=="pocket"){if(fast&&d>=40&&dx>0&&Math.abs(dx)>Math.abs(dy)*1.2)scramble();else thr({...i})}
    else if(g.ph=="pre"&&!(g.wait>0))pre(i,d,dx,dy);
    else if(g.ph=="run"){if(g.cr===g.qb&&!g.runp&&g.qb.x<g.x&&dx<-20)thr({...i});else if(g.cr===g.qb&&g.qb.x>=g.x&&dx<-28&&Math.abs(dx)>=Math.abs(dy))moves(dx,dy);else if(d>=28&&fast)moves(dx,dy)}};el0.addEventListener("pointerup",up);el0.addEventListener("pointercancel",()=>g.inp.on=0);
  gu.addEventListener("click",e=>{const bt=e.target.closest&&e.target.closest("[data-p]")||e.target,p=bt&&bt.dataset&&bt.dataset.p;if(!p)return;if(p=="done")finish(true);else if(p=="quit"){if(confirm("Quit this game? It will not count."))finish(false)}
    else if(p=="go"){g.go=true;gui()}else if(p=="punt"||p=="fg")special(p);else if(p=="chg"){if(g.ph=="pre"){g.pid=g.pb[(g.pb.indexOf(g.pid)+1)%g.pb.length];setup(true)}}else if(p=="pm"){if(g.ph=="pre"){g.pm=!g.pm;gui()}}else if(p=="pk"){if(g.ph=="pre"){g.pid=bt.dataset.id;setup(true)}}else if(p=="knee")kneel();else if(p=="spk")spike();else if(p=="kret")kret();else if(p=="ktb")ktb();else if(p=="xp"){if(g.ph=="pat")xp()}else if(p=="two"){if(g.ph=="pat")two()}});
  setup();toss();if(window.SFX)SFX.crowd(true);let last=performance.now();const loop=n=>{if(!G)return;const dt=Math.min(.05,(n-last)/1000);last=n;step(dt);draw();g.raf=requestAnimationFrame(loop)};g.raf=requestAnimationFrame(loop);
  window.startGame.dbg=()=>({g,step,snap,thr,special,draw,scramble,moves,kret,ktb,xp,two,an})};
})();
