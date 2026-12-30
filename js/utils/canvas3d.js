/**
 * canvas3d.js — motore 3D minimo su canvas 2D (prospettiva, facce ombreggiate,
 * arti, sfere, linee, etichette). Nessuna libreria. Camera: [yaw, pitch, distanza, x, y, z].
 * Stato di modulo: un solo disegno per fotogramma, aperto con begin() e chiuso con flush().
 */
export const css=n=>getComputedStyle(document.documentElement).getPropertyValue("--sl-color-"+n).trim();
export let x,W,H,C;
let F=[],LB=[];
/* proiezione prospettica: camera [rotazione, inclinazione, distanza, x, y, z] */
export const view=([a,b,d,tx,ty,tz],p)=>{const X=p[0]-tx,Y=p[1]-ty,Z=p[2]-tz,x1=X*Math.cos(a)-Z*Math.sin(a),z1=X*Math.sin(a)+Z*Math.cos(a),y2=Y*Math.cos(b)-z1*Math.sin(b),z2=Y*Math.sin(b)+z1*Math.cos(b);return[x1,y2,d-z2]};
export const P=p=>{const v=view(C,p),f=W*1.25/Math.max(v[2],.3);return[W/2+v[0]*f,H/2-v[1]*f,v[2],f]};
export const add=(z,draw)=>F.push([z,draw]);
export const shade=(c,k)=>"#"+[1,3,5].map(i=>Math.min(255,parseInt(c.substr(i,2),16)*k|0).toString(16).padStart(2,"0")).join("");
export const path=q=>{x.beginPath();q.forEach((p,i)=>i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]));x.closePath()};
export function box(cx,cy,cz,w,hh,d,c,o={}){const v=[0,1,2,3,4,5,6,7].map(i=>[cx+(i&1?w:-w)/2,cy+(i&2?hh:-hh)/2,cz+(i&4?d:-d)/2]);
 [[[4,5,7,6],[0,0,1],.95],[[1,0,2,3],[0,0,-1],.7],[[5,1,3,7],[1,0,0],.75],[[0,4,6,2],[-1,0,0],.6],[[6,7,3,2],[0,1,0],1.18]].forEach(([id,n,k])=>{const q=id.map(i=>P(v[i])),m=id.reduce((s,i)=>s.map((t,j)=>t+v[i][j]/4),[0,0,0]);
  const e=view(C,m),e2=view(C,m.map((t,j)=>t+n[j]));if((e2[0]-e[0])*e[0]+(e2[1]-e[1])*e[1]+(e2[2]-e[2])*e[2]>0)return;
  add(e[2]+(o.z||0),()=>{path(q);x.fillStyle=shade(c,k);x.fill();x.strokeStyle=o.glow?css("primary-500"):"#00000030";x.lineWidth=o.glow?2.5:1;x.stroke();
   if(o.face&&n[o.side||2]==1){const s=o.side==1?[6,7,2]:[6,7,4];const[a,b,cc]=s.map(i=>P(v[i]));x.save();x.transform((b[0]-a[0])/100,(b[1]-a[1])/100,(cc[0]-a[0])/100,(cc[1]-a[1])/100,a[0],a[1]);o.face();x.restore()}})})}
export const limb=(a,b,r,c,z=0)=>{const p=P(a),q=P(b);add((p[2]+q[2])/2+z,()=>{x.lineCap="round";[[1,.65],[.55,1],[.18,1.3]].forEach(([w,k])=>{x.strokeStyle=shade(c,k);x.lineWidth=r*2*w*p[3];x.beginPath();x.moveTo(p[0],p[1]);x.lineTo(q[0],q[1]);x.stroke()})})};
export const ball=(p,r,c,z=0)=>{const q=P(p),R=r*q[3];add(q[2]+z,()=>{const g=x.createRadialGradient(q[0]-R/3,q[1]-R/3,R/9,q[0],q[1],R);g.addColorStop(0,shade(c,1.35));g.addColorStop(1,shade(c,.65));x.fillStyle=g;x.beginPath();x.arc(q[0],q[1],R,0,7);x.fill()})};
export const line=(a,b,c,w=2,dash=[],off=0,z=0)=>{const p=P(a),q=P(b);add((p[2]+q[2])/2+z,()=>{x.strokeStyle=c;x.lineWidth=w;x.setLineDash(dash);x.lineDashOffset=off;x.beginPath();x.moveTo(p[0],p[1]);x.lineTo(q[0],q[1]);x.stroke();x.setLineDash([])})};
export const label=(p,t,on)=>{const q=P(p);LB.push([q[0],q[1],t,on])};
export const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
export const along=(pts,u)=>{const i=Math.min(pts.length-2,u|0);return mix(pts[i],pts[i+1],Math.min(1,u-i))};
/** Apre un fotogramma: contesto, dimensioni CSS e camera. */
export function begin(ctx,w,h,cam){x=ctx;W=w;H=h;C=cam;F=[];LB=[]}
/** Disegna le facce dalla più lontana (algoritmo del pittore), poi le etichette. */
export function flush(){F.sort((a,b)=>b[0]-a[0]).forEach(f=>f[1]());x.textAlign="center";x.font="600 11px sans-serif";
 LB.forEach(([X,Y,t,on])=>{const w=x.measureText(t).width+12;X=Math.max(w/2,Math.min(W-w/2,X));Y=Math.max(42,Y);x.fillStyle=css(on?"primary-600":"bg-surface");x.beginPath();x.roundRect(X-w/2,Y-10,w,19,9);x.fill();x.fillStyle=css(on?"text-inverse":"text-primary");x.fillText(t,X,Y+3)})}
