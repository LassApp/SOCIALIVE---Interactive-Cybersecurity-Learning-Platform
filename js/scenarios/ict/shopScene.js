/** Scena 3D "Il bip alla cassa": stato S + tempo t -> fotogramma. Testi in T (content.json). */
import {x,W,C,P,css,add,box,limb,ball,line,label,along} from "../../utils/canvas3d.js";
import {projectTesseract,TESSERACT_EDGES,CANONICAL_POSE} from "../../utils/tesseract.js";
import {drawPerson} from "./person.js";
const barcode=(CODE,BITS)=>()=>{x.fillStyle="#fff";x.fillRect(10,22,80,56);x.fillStyle="#000";[...BITS].forEach((b,i)=>+b&&x.fillRect(14+i*.76,27,.78,40));x.font="8px monospace";x.textAlign="center";x.fillText(CODE,50,76)};
function tess(p,t){const q=P(p),v=projectTesseract({...CANONICAL_POSE,a1:t,a2:t*.7},{center:{x:q[0],y:q[1]},hyperDistance:3,radius:1,focal:W*.11,cameraZ:5}).points;add(-9,()=>{x.strokeStyle="#4f6bff";x.lineWidth=2;TESSERACT_EDGES.forEach(e=>{x.beginPath();x.moveTo(v[e.a].x,v[e.a].y);x.lineTo(v[e.b].x,v[e.b].y);x.stroke()})})}
/* scena 1: la cassa */
export function drawShop(S,t,T,product){
 const {code:CODE,bits:BITS}=product;
 box(-1,.45,0,5.6,.9,1.3,"#8a90a0",{z:3});box(-1.2,.95,0,4,.1,.9,"#2c3038",{z:1.5});
 for(let i=0;i<12;i++){const X=-3.1+((i*.33+S.belt)%3.8);line([X,1.01,-.42],[X,1.01,.42],"#7a8190",2,[],0,-.02)}
 drawPerson(.5,-1.25,"#0f6b44",T.cashier,[S.hx,S.hy,S.hz]);drawPerson(-2.6,1.55,"#3951e0",T.teacher);
 [.6,-.6].forEach(z=>box(0,1.14,z,.16,.34,.14,"#d9900f",{glow:S.sense}));label([0,1.55,-.6],T.sensor);
 const item=(px,held,c,show,code)=>{if(!show)return;const p=held?[S.hx-.02,S.hy,S.hz]:[px,1.25,0];box(p[0],p[1],p[2],.36,.5,.32,c,{z:-.1,face:code?barcode(CODE,BITS):null})};
 item(S.p1,S.h1,"#e8a800",S.v1,S.zm);item(S.p2,S.h2,"#c9372e",S.v2,0);
 if(S.beam>.1)[1.1,1.25].forEach(y=>{const blocked=[[S.p1,S.v1&&!S.h1],[S.p2,S.v2&&!S.h2]].some(([p,o])=>o&&Math.abs(p)<.2);line([0,y,.53],[0,y,blocked?.17:-.53],"#ff4438",2.5*S.beam,[7,4],-t*25,-.3);if(!blocked)ball([0,y,-.52],.035,"#ff4438",-.4)});
 box(-.25,.4,.72,.6,.35,.12,"#2c3eb8",{glow:S.sig>.5});box(-2.6,.4,.72,.5,.35,.12,"#5b6272",{glow:S.mot>.5});label([-.25,.1,.8],T.control,S.sig>.5);label([-2.6,.1,.8],T.motor,S.mot>.5);
 if(S.sig>.1)line([0,.95,.65],[-.25,.55,.75],css("primary-500"),3,[6,5],-t*30,-1);if(S.mot>.1)line([-.55,.4,.8],[-2.35,.4,.8],css("primary-500"),3,[6,5],t*30,-1);
 box(.95,1.02,0,.36,.2,.46,"#1a1c21",{glow:S.hl==2});box(.95,1.13,0,.24,.02,.3,"#e1483d");
 if(S.scan>.1){const y=1.55+Math.sin(t*4)*.2;line([.62,y,.45],[1.28,y,.45],"#ff4438",3,[],0,-2)}
 if(C[0]<.8){box(1.6,1.2,-.3,.08,.5,.08,"#434957");box(1.6,1.75,-.3,1.1,.72,.08,"#2c3038",{glow:S.hl==3,face:()=>{x.fillStyle="#0b1620";x.fillRect(5,7,90,86);x.fillStyle="#fff";x.textAlign="center";if(S.mon){x.font="10px sans-serif";x.fillText(T.product,50,40);x.font="bold 24px sans-serif";x.fillText(T.price,50,70)}else{x.font="12px sans-serif";x.fillText(T.ready,50,52)}}});}
 if(S.ring){label([.95,1.9+Math.sin(t*9)*.04,0],T.beep,1)}
 if(S.net>.1){const n=[[1.6,2.1,-.4],[2.4,3.1,-1.6],[3.6,2.7,-2.4],[4.2,1.6,-2.4]],alt=[n[0],[3.3,2,-.8],n[3]];[n,alt].forEach((r,j)=>r.slice(1).forEach((p,i)=>line(r[i],p,j?"#7a8190":"#4f6bff",2,[6,5],-t*18)));[n[1],n[2],alt[1]].forEach(p=>ball(p,.11,"#4f6bff"));
  [0,1,2,3].forEach(i=>box(4.2,.35+i*.36,-2.4,.8,.3,.6,"#434957",{glow:S.hl==4}));label([4.2,1.9,-2.4],T.server);label([2.4,3.45,-1.6],T.network);
  if(S.pk>.01&&S.pk<1.99)tess(along([n[0],n[1],n[2],n[3]],(S.pk>1?2-S.pk:S.pk)*3),t)}
 const HL=[0,[[0,1.9,-.6],T.hlSensor],[[.95,1.6,0],T.hlReader],[[1.6,2.35,-.3],T.hlComputer],[[3,3.2,-2],T.hlNetwork]][Math.round(S.hl)];if(HL)label(HL[0],HL[1],1);
 if(S.dig)label([.2,2.45,.4],T.data+" "+CODE,1);if(S.info)label([1.6,2.5,-.3],T.info,1)}
