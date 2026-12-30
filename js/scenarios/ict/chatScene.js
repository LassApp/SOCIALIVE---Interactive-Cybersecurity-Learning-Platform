/** Scena 3D dell'app di messaggistica: telefoni, reti, Internet, server del servizio. */
import {x,css,path,box,limb,ball,line,label,along} from "../../utils/canvas3d.js";
import {drawPerson} from "./person.js";
/* scena 2: l'app di messaggistica */
function screen(T,msg,foto,title,send,big){return()=>{x.fillStyle=css("bg-canvas");x.fillRect(4,3,92,94);x.fillStyle=css("text-primary");x.textAlign="left";x.font="bold 6px sans-serif";x.fillText(title,8,10);
 if(msg){x.fillStyle=css("bg-surface");x.fillRect(7,14,86,34);x.fillStyle=css("text-primary");x.font="5.6px sans-serif";let l="",y=21;(T.message+" ").split(" ").forEach(w=>{if(x.measureText(l+w).width>80){x.fillText(l,10,y);l="";y+=6.5}l+=w+" "});x.fillText(l,10,y)}
 if(foto){x.save();x.translate(50,68);x.scale(1+big*.12,1+big*.12);x.fillStyle="#dce3ff";x.fillRect(-42,-17,84,34);x.fillStyle="#3951e0";path([[-30,7],[-30,0],[-17,-2],[-8,-11],[12,-11],[23,-1],[32,1],[32,7]]);x.fill();x.fillStyle="#1a1c21";[-17,19].forEach(a=>{x.beginPath();x.arc(a,8,5,0,7);x.fill()});x.restore()}
 x.fillStyle=send?"#3951e0":"#5b6272";x.fillRect(66,88,27,8);x.fillStyle="#fff";x.font="5px sans-serif";x.fillText(T.send,71,94)}}
export function drawChat(S,t,T){
 if(S.tx){box(-2,1.5,0,1.3,2.3,.12,"#2c3038",{face:screen(T,S.tm,S.tf,T.txTitle,S.send,0)});label([-2,2.95,0],T.mechanic)}
 box(2,1.5,0,1.3,2.3,.12,"#2c3038",{face:screen(T,S.m,S.f,T.mechanic,0,S.big)});label([2,2.95,0],T.rxTitle);drawPerson(3.5,.5,"#3951e0",T.teacher);
 const A=[-2,1.6,-.2],B=[2,1.6,-.2],rt=[-2.6,.6,-2.6],an=[2.8,2.2,-2.8],net=[[-1,2.6,-3.6],[0,3.3,-4],[1.1,2.7,-3.5],[.1,2,-3.2]],sv=[0,.6,-4.4];
 if(S.conn){label([-2,.1,.3],T.wifi,1);label([2,.1,.3],T.mobile,1)}
 if(S.inf>.1){box(rt[0],rt[1],rt[2],.9,.3,.5,"#5b6272");[-.3,.3].forEach(d=>limb([rt[0]+d,.75,rt[2]],[rt[0]+d*1.4,1.35,rt[2]],.035,"#2c3038"));label([rt[0],1.65,rt[2]],T.router);
  limb([an[0],0,an[2]],[an[0],2.2,an[2]],.08,"#7a8190");ball(an,.17,"#e1483d");label([an[0],2.6,an[2]],T.antenna);
  net.forEach((p,i)=>{ball(p,.14,"#4f6bff");net.slice(i+1).forEach(q=>line(p,q,"#4f6bff",1.5))});label([0,3.75,-4],T.internet,S.hn);
  [0,1,2].forEach(i=>box(0,.2+i*.34,-4.4,.9,.28,.5,"#434957",{glow:S.lk}));label([0,0,-3.9],T.service);
  const route=[A,rt,net[0],sv,net[2],an,B];route.slice(1).forEach((p,i)=>line(route[i],p,S.lk?css("primary-500"):"#7a8190",S.lk?3:1.5,[6,5],-t*25));if(S.lk)ball(along(route,(t*1.6)%6),.11,css("primary-500"),-.5)}}
