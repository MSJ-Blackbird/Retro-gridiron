// v2.7: pixel-art players. Original art, drawn at runtime from a small "puppet" (joints + limbs) so every pose,
// team colour, skin tone and jersey number comes from one definition. Each frame is drawn smooth at sprite
// resolution, then snapped to a fixed palette with hard alpha and a dark outline, so it reads as pixel art.
// RGS.get(look, pose, frame, mirrorDigits) -> {c: canvas, ox, oy, hand:[x,y]} (cached).  RGS.ball(angle) -> canvas.
(()=>{
const SW=36,SH=38,OX=18,OY=34; // frame size and the foot point (ground under the hips) inside it
const R=Math.PI/180;
const hex=h=>{h=h.replace("#","");if(h.length==3)h=h.split("").map(c=>c+c).join("");return[0,2,4].map(i=>parseInt(h.substr(i,2),16))};
const toHex=a=>"#"+a.map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,"0")).join("");
const shade=(h,f)=>toHex(hex(h).map(v=>f<1?v*f:v+(255-v)*(f-1)));
const lum=h=>{const[r,g,b]=hex(h);return(.299*r+.587*g+.114*b)/255};
// 3x5 digits for jersey numbers
const DG=["111101101101111","010110010010111","111001111100111","111001111001111","101101111001001","111100111001111","111100111101111","111001010010010","111101111101111","111101111001111"];

// ---- poses. Angles in degrees: limbs measured from straight down, + swings forward (toward the way the player faces).
// lean: torso tilt forward. legs/arms: [near, far] as [upper angle, bend]. rot: whole body tipped forward (+) or back (-).
// lift: raise off the ground (in sprite px). ball: which hand carries it (0 near, 1 far, null none).
const P={
  stand:{lean:4,legs:[[6,4],[-6,4]],arms:[[12,25],[-10,25]]},
  ready:{lean:22,legs:[[30,45],[-12,30]],arms:[[30,50],[20,50]]},           // skill players before the snap
  three:{lean:70,legs:[[75,115],[45,105]],arms:[[-5,0],[35,60]],low:1},    // linemen 3-point stance
  qbset:{lean:12,legs:[[18,25],[-14,20]],arms:[[40,85],[35,90]],ball:0},
  block:{lean:32,legs:[[34,40],[-26,15]],arms:[[78,25],[70,30]]},
  catch:{lean:0,legs:[[10,10],[-14,25]],arms:[[165,10],[150,15]],lift:1},
  throw0:{lean:-12,legs:[[24,10],[-24,15]],arms:[[-120,95],[70,30]],ball:0}, // wind-up: ball behind the head
  throw1:{lean:14,legs:[[20,15],[-30,30]],arms:[[150,10],[-20,30]]},          // release
  throw2:{lean:26,legs:[[28,30],[-32,25]],arms:[[60,15],[-30,40]]},           // follow-through
  stiff:{lean:20,legs:[[38,30],[-30,55]],arms:[[88,0],[25,110]],ball:1},      // stiff-arm (fend): near arm locked out
  juke:{lean:28,legs:[[48,60],[-38,30]],arms:[[50,60],[15,105]],ball:1},
  celeb:{lean:-4,legs:[[8,10],[-10,30]],arms:[[170,5],[160,10]],lift:2,ball:0},
  spike:{lean:30,legs:[[22,20],[-24,20]],arms:[[40,5],[-40,40]]},
  down:{lean:0,legs:[[4,6],[-4,10]],arms:[[170,10],[150,20]],rot:90},         // face down, arms out
  back:{lean:0,legs:[[10,20],[-6,30]],arms:[[-30,40],[20,40]],rot:-90},       // on the back
};
// run cycle, 8 frames. carry=1 tucks the ball under the far... near arm stays pumping, far arm carries
for(let i=0;i<8;i++){const t=i/8*2*Math.PI,s=Math.sin(t),c=Math.cos(t),kb=a=>18+52*Math.max(0,a);
  const leg=ph=>{const ss=Math.sin(t+ph),cc=Math.cos(t+ph);return[40*ss,kb(-cc)]};
  P["run"+i]={lean:16,legs:[leg(0),leg(Math.PI)],arms:[[-42*s,80],[42*s,80]],bob:Math.abs(c)>.7?0:1};
  P["carry"+i]={lean:18,legs:[leg(0),leg(Math.PI)],arms:[[-42*s,80],[28,115]],bob:Math.abs(c)>.7?0:1,ball:1}}
// tackles and falls: 4 frames each, body tipping over
const tip=(name,base,from,to,lift)=>{for(let i=0;i<4;i++){const r=i/3;P[name+i]={...base,rot:from+(to-from)*r,lift:lift?Math.sin(r*Math.PI)*lift:0}}};
tip("dive",{lean:10,legs:[[-10,10],[-30,20]],arms:[[150,10],[135,20]]},10,88,4);          // tackler launches and lands
tip("fall",{lean:10,legs:[[10,30],[-25,40]],arms:[[110,40],[30,110]],ball:1},5,88,0);     // carrier goes down forward
tip("sack",{lean:-10,legs:[[35,20],[10,40]],arms:[[120,30],[60,40]]},-8,-88,1);         // QB driven onto his back
tip("trip",{lean:-5,legs:[[30,10],[-10,20]],arms:[[120,40],[160,20]]},-5,-88,0);          // beaten defender falls back
tip("bdive",{lean:10,legs:[[-10,10],[-30,20]],arms:[[150,10],[30,115]],ball:1},10,85,3);  // carrier dives forward

// ---- looks: colours for one team kit + one player
const MASK="#8e9096",SHOE="#151515",OUT="#0c0c10";
function kit(team,away){const c1=team.c1,c2=team.c2;
  if(away)return{helm:c1,stripe:c2,jers:"#f4f4f4",trim:lum(c1)<.75?c1:c2,num:lum(c1)<.75?c1:c2,pants:lum(c2)>.35?c2:"#d8d8d8",sock:c1};
  const num=Math.abs(lum(c2)-lum(c1))>.18?c2:lum(c1)>.5?"#111111":"#ffffff";
  return{helm:c1,stripe:c2,jers:c1,trim:c2,num,pants:lum(c2)>.55?c2:"#e8e8e8",sock:c1}}
// pick the away kit for the defense when both teams' main colours are close
function clash(a,b){const A=hex(a.c1),B=hex(b.c1);return Math.hypot(A[0]-B[0],A[1]-B[1],A[2]-B[2])<110}

// ---- drawing one pose into a small canvas
function pts(p){ // returns joints in sprite px (y down), facing +x, before ground fit
  const hip={x:0,y:-11},Lt=9,Lth=5.6,Lsh=5.6,Lua=4,Lfa=3.9,lean=p.lean*R;
  const lg=([a,b])=>{const A=a*R,S=(a-b)*R,k={x:hip.x+Math.sin(A)*Lth,y:hip.y+Math.cos(A)*Lth};return{k,f:{x:k.x+Math.sin(S)*Lsh,y:k.y+Math.cos(S)*Lsh}}};
  const neck={x:hip.x+Math.sin(lean)*Lt,y:hip.y-Math.cos(lean)*Lt},sh={x:hip.x+Math.sin(lean)*(Lt-1.6),y:hip.y-Math.cos(lean)*(Lt-1.6)};
  const am=([a,b])=>{const A=(a+p.lean*.5)*R,F=(a+b+p.lean*.5)*R,e={x:sh.x+Math.sin(A)*Lua,y:sh.y+Math.cos(A)*Lua};return{e,h:{x:e.x+Math.sin(F)*Lfa,y:e.y+Math.cos(F)*Lfa}}};
  const head={x:neck.x+Math.sin(lean)*3.6,y:neck.y-Math.cos(lean)*3.6};
  return{hip,neck,sh,head,L:p.legs.map(lg),A:p.arms.map(am),lean}}
function rotp(o,c,a){const s=Math.sin(a),k=Math.cos(a),x=o.x-c.x,y=o.y-c.y;return{x:c.x+x*k-y*s,y:c.y+x*s+y*k}}
function build(lk,pose){
  const p=P[pose]||P.stand,J=pts(p),rot=(p.rot||0)*R,ctr={x:0,y:-11};
  // rotate everything about the hips, then sit the lowest point on the ground
  const map=o=>rotp(o,ctr,rot),all=[J.hip,J.neck,J.sh,J.head,...J.L.flatMap(l=>[l.k,l.f]),...J.A.flatMap(a=>[a.e,a.h])].map(map);
  const low=Math.max(...all.map(o=>o.y))+(p.rot?3.2:1.4),dy=-low-(p.lift||0)-(p.bob||0)*.8;
  const T=o=>{const q=map(o);return{x:q.x+OX,y:q.y+OY+dy}};
  // our own rasteriser: a pixel is painted when its centre is inside the shape, so edges stay hard (no blending)
  const px=new Array(SW*SH).fill(null);
  const seg=(a,b,w,c)=>{const r=w/2,x0=Math.max(0,Math.floor(Math.min(a.x,b.x)-r)),x1=Math.min(SW-1,Math.ceil(Math.max(a.x,b.x)+r)),y0=Math.max(0,Math.floor(Math.min(a.y,b.y)-r)),y1=Math.min(SH-1,Math.ceil(Math.max(a.y,b.y)+r));
    const dx=b.x-a.x,dy2=b.y-a.y,L=dx*dx+dy2*dy2||1e-6;for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const cx=x+.5,cy=y+.5;let t=((cx-a.x)*dx+(cy-a.y)*dy2)/L;t=t<0?0:t>1?1:t;if(Math.hypot(cx-a.x-t*dx,cy-a.y-t*dy2)<=r)px[y*SW+x]=c}};
  const disc=(o,r,ang,f)=>{for(let y=Math.floor(o.y-r-1);y<=o.y+r+1;y++)for(let x=Math.floor(o.x-r-1);x<=o.x+r+1;x++){if(x<0||y<0||x>=SW||y>=SH)continue;const cx=x+.5-o.x,cy=y+.5-o.y;
    const lx=cx*Math.cos(-ang)-cy*Math.sin(-ang),ly=cx*Math.sin(-ang)+cy*Math.cos(-ang),c=f(lx,ly,Math.hypot(cx,cy));if(c)px[y*SW+x]=c}};
  const dark=c=>shade(c,.7);
  const leg=(l,f)=>{const hp=T(J.hip),kn=T(l.k),ft=T(l.f);seg(hp,kn,3.6,f?dark(lk.pants):lk.pants);seg(kn,ft,2.8,f?dark(lk.sock):lk.sock);
    const fw=rotp({x:2.2,y:0},{x:0,y:0},rot);seg({x:ft.x-.3*fw.x,y:ft.y-.3*fw.y},{x:ft.x+fw.x,y:ft.y+fw.y},2.2,SHOE)};
  const arm=(a,f)=>{const s=T(J.sh),e=T(a.e),h=T(a.h);seg(s,e,3,f?dark(lk.jers):lk.jers);seg(e,h,2.3,f?dark(lk.skin):lk.skin);seg(h,h,2.4,f?dark(lk.glove):lk.glove)};
  leg(J.L[1],1);arm(J.A[1],1);
  const hp=T(J.hip),sh=T(J.sh),nk=T(J.neck),up={x:Math.sin(J.lean),y:-Math.cos(J.lean)};
  seg(hp,sh,6.6,lk.jers);                                                           // torso
  seg(T(J.hip),T(J.hip),5.4,lk.pants);                                              // seat of the pants
  seg(T({x:J.sh.x-.6,y:J.sh.y+.4}),T({x:J.neck.x+.5,y:J.neck.y+.3}),8,lk.jers);     // shoulder pads
  leg(J.L[0],0);
  // helmet (seen from the side): shell, stripe along the crown, face opening, mask, shine
  const hd=T(J.head),ha=J.lean+rot,HR=3.9;
  disc(hd,HR,ha,(x,y,d)=>{if(d>HR)return null;if(x>2.6&&y>-.8&&y<2.6)return MASK;if(x>1.2&&y>-.8&&y<2.2)return lk.skin;
    if(y<-1.6&&Math.abs(x+.2)<.9)return lk.stripe;if(x<-1.2&&x>-2.6&&y<-1.2&&y>-2.8)return shade(lk.helm,1.6);if(y>2.4&&x<.6&&x>-2)return dark(lk.helm);return lk.helm});
  arm(J.A[0],0);
  // number on the chest when the body is fairly upright
  const tl=p.lean+(p.rot||0);if(lk.no!=null&&Math.abs(tl)<40){const c=T({x:J.hip.x+up.x*5.4,y:J.hip.y+up.y*5.4}),s=String(lk.no),w=s.length*4-1,x0=Math.round(c.x-w/2),y0=Math.round(c.y-2.6);
    const ds=lk.mir?s.split("").reverse():s.split("");ds.forEach((ch,j)=>{const g=DG[+ch];for(let r=0;r<5;r++)for(let q=0;q<3;q++){if(g[r*3+(lk.mir?2-q:q)]!="1")continue;const xx=x0+j*4+q,yy=y0+r;if(xx<0||yy<0||xx>=SW||yy>=SH)continue;const i=yy*SW+xx;if(px[i]==lk.jers)px[i]=lk.num}})}
  const cv=document.createElement("canvas");cv.width=SW;cv.height=SH;const k=cv.getContext("2d");if(!k||!k.createImageData)return null;
  const im=k.createImageData(SW,SH);if(!im||!im.data)return null;const d=im.data,o=hex(OUT),cc={};
  for(let i=0;i<SW*SH;i++){const c=px[i];if(c){const v=cc[c]||(cc[c]=hex(c));d[i*4]=v[0];d[i*4+1]=v[1];d[i*4+2]=v[2];d[i*4+3]=255;continue}
    const x=i%SW,y=(i-x)/SW;if((x>0&&px[i-1])||(x<SW-1&&px[i+1])||(y>0&&px[i-SW])||(y<SH-1&&px[i+SW])){d[i*4]=o[0];d[i*4+1]=o[1];d[i*4+2]=o[2];d[i*4+3]=235}}
  k.putImageData(im,0,0);
  const bh=p.ball!=null?T(J.A[p.ball].h):null;
  return{c:cv,ox:OX,oy:OY,hand:bh?[bh.x-OX,bh.y-OY]:null}}

const cache=new Map();
function get(team,away,skin,no,pose,mir){const key=team.id+(away?"a":"h")+skin+"|"+no+"|"+pose+(mir?"m":"");let f=cache.get(key);
  if(f===undefined){const lk={...kit(team,away),skin,glove:"#efefef",no,mir};f=build(lk,pose);cache.set(key,f)}return f}
// football: 7x5 with laces, drawn at 8 angles
const balls=[];
function ball(a){const i=((Math.round(a/(Math.PI/8))%16)+16)%16;if(balls[i]!==undefined)return balls[i];const cv=document.createElement("canvas");cv.width=11;cv.height=11;const k=cv.getContext("2d");
  if(!k||!k.getImageData){balls[i]=null;return null}k.translate(5.5,5.5);k.rotate(i*Math.PI/8);k.fillStyle="#7a3b12";k.beginPath();k.ellipse(0,0,4.2,2.6,0,0,7);k.fill();k.fillStyle="#fff";k.fillRect(-1.5,-.5,3,1);k.fillStyle="#a8582a";k.fillRect(-2.6,-1.8,1.2,1);
  const im=k.getImageData(0,0,11,11);if(!im||!im.data){balls[i]=null;return null}const d=im.data;for(let j=3;j<d.length;j+=4)d[j]=d[j]<110?0:255;k.putImageData(im,0,0);balls[i]=cv;return cv}
window.RGS={get,ball,clash,poses:P,SW,SH};
})();
