/**
 * ictRenderer.js — type "ict": due percorsi indipendenti su canvas 3D.
 * Lo stato di un passaggio è funzione del suo numero: stato iniziale + tutte le
 * fasi precedenti, poi l'animazione della fase corrente.
 * Firma richiesta dall'engine: (container, scenario) => Promise<destroy|undefined>.
 */
import * as animClock from "../../utils/animationClock.js";
import {createElement as h} from "../../utils/dom.js";
import {create as createButton} from "../../components/Button.js";
import {create as createStepFlow} from "../../components/StepFlow.js";
import {createMotion} from "../../utils/animationTimeline.js";
import {buildFallbackMessage} from "../../utils/fallbackMessage.js";
import {createLocalJsonResource} from "../../repositories/localJsonRepository.js";
import {ean13,ean13Bits} from "../../utils/ean13.js";
import * as c3 from "../../utils/canvas3d.js";
import {drawShop} from "../ict/shopScene.js";
import {drawChat} from "../ict/chatScene.js";

const SCENES=[drawShop,drawChat];
/* Valori applicati subito a inizio fase (presenze e interruttori), non interpolati. */
const SWITCHES=["h1","h2","v1","v2","zm","mon","ring","dig","info","m","f","tm","tf","tx","conn","send","def"];
const TAGS=[["ti","Information"],["tc","Communication"],["tt","Technology"]];

function drawFrame(canvas,draw,state,clock,labels,product){
 const ratio=window.devicePixelRatio||1,w=canvas.clientWidth,hh=Math.round(w*(w<600?.95:.6));
 if(!w)return;
 if(canvas.width!==Math.round(w*ratio)){canvas.width=Math.round(w*ratio);canvas.height=Math.round(hh*ratio)}
 const ctx=canvas.getContext("2d");ctx.setTransform(ratio,0,0,ratio,0,0);
 const sky=ctx.createLinearGradient(0,0,0,hh);sky.addColorStop(0,c3.css("bg-surface"));sky.addColorStop(1,c3.css("bg-canvas"));ctx.fillStyle=sky;ctx.fillRect(0,0,w,hh);
 c3.begin(ctx,w,hh,state.cam);
 for(let i=-7;i<=7;i++)[[[i,0,-7],[i,0,5]],[[-7,0,i*.8],[7,0,i*.8]]].forEach(([a,b])=>{if(c3.view(state.cam,a)[2]>.5&&c3.view(state.cam,b)[2]>.5)c3.line(a,b,"#7a819030",1,[],0,100)});
 draw(state,clock,labels,product);c3.flush();
 const tags=TAGS.filter(([k])=>state[k]);ctx.font="bold 14px sans-serif";ctx.fillStyle=c3.css("text-primary");tags.forEach(([,t],i)=>ctx.fillText(t,w*(i+.5)/tags.length,20));
}

function createPath(path,draw,content,product,reduced){
 let speed=1,state={...path.initial},clock=0,last=0,frame=0,current=0,started=false;
 const motion=createMotion({getSpeed:()=>speed,isReduced:()=>reduced.matches});
 const flow=createStepFlow({steps:path.steps.map((s,i)=>({id:String(i),title:s.title})),labels:content.ui,speeds:[.5,1,2].map(v=>({value:v,label:`${v}x`})),defaultSpeed:1});
 const canvas=h("canvas",{attrs:{role:"img"}});
 const caption=h("p",{classNames:"sl-ict__caption",attrs:{role:"status"}});
 const definition=h("p",{classNames:"sl-ict__definition",text:content.definition});
 const title=h("h2"),text=h("p");
 const element=h("section",{classNames:["sl-ict__panel","sl-disk-compare"],attrs:{"aria-label":path.label}},[flow.element,flow.settings,canvas,caption,definition,flow.actions,title,text]);
 const apply=(beat)=>Object.assign(state,beat.set,{cam:beat.camera});

 async function play(n){
  current=n;started=true;
  const run=motion.begin(),step=path.steps[n];
  flow.begin(n);title.textContent=`${n+1}. ${step.title}`;text.textContent=step.text;
  state={...path.initial};path.steps.slice(0,n).forEach(s=>s.beats.forEach(apply));definition.hidden=!state.def;
  for(const beat of step.beats){
   caption.textContent=beat.caption;canvas.setAttribute("aria-label",beat.caption);
   const from={...state},camera=state.cam;
   SWITCHES.forEach(k=>{if(k in beat.set)state[k]=beat.set[k]});definition.hidden=!state.def;
   const done=await run.frames(1600,q=>{const e=q*q*(3-2*q);
    Object.entries(beat.set).forEach(([k,v])=>{if(!SWITCHES.includes(k))state[k]=from[k]+(v-from[k])*e});
    state.cam=c3.mix(camera,beat.camera,e)});
   if(!done)return;
   apply(beat);
   if(!await run.wait(1500+beat.caption.length*12))return;
  }
  flow.complete(n);
 }
 function tick(now){
  frame=animClock.frame(tick);
  const dt=Math.min(.05,(now-last)/1000);last=now;
  if(element.hidden)return;
  if(!reduced.matches){clock+=dt*speed;if(state.run)state.belt+=dt*speed*.5*state.run}
  drawFrame(canvas,draw,state,clock,content.labels,product);
 }
 const onStep=(e)=>play(e.detail.index);
 ["select","proceed","replay"].forEach(n=>flow.element.addEventListener(`sl:step-${n}`,onStep));
 flow.element.addEventListener("sl:step-restart",()=>{motion.cancel();flow.reset();play(0)});
 flow.element.addEventListener("sl:speed-change",e=>{speed=e.detail.speed});
 frame=animClock.frame(tick);
 return{element,
  enter(){element.hidden=false;play(started?current:0)},
  leave(){element.hidden=true;motion.cancel();flow.interrupt()},
  destroy(){animClock.cancelFrame(frame);motion.cancel();element.remove()}};
}

export async function renderIct(container,scenario){
 let content;
 try{content=await createLocalJsonResource({url:scenario.dataRefs.content}).get();
  if(content.paths?.length!==SCENES.length)throw new Error("percorsi mancanti")}
 catch(error){console.error("[ictRenderer]",error);container.appendChild(buildFallbackMessage("Questo scenario non è disponibile al momento."));return undefined}
 const reduced=window.matchMedia("(prefers-reduced-motion: reduce)");
 const code=ean13(content.product.codeBody),product={code,bits:ean13Bits(code)};
 const paths=content.paths.map((p,i)=>createPath(p,SCENES[i],content,product,reduced));
 let active=-1;
 const buttons=content.paths.map((p,i)=>{const b=createButton({label:p.label,variant:"secondary",pressed:false});b.element.addEventListener("sl:click",()=>show(i));return b});
 function show(i){
  if(i===active)return;
  if(active>=0)paths[active].leave();
  active=i;
  buttons.forEach((b,j)=>b.update({pressed:i===j,variant:i===j?"primary":"secondary"}));
  paths[i].enter();
 }
 paths.forEach(p=>{p.element.hidden=true});
 const root=h("div",{classNames:"sl-ict"},[h("h1",{text:scenario.title}),h("div",{classNames:"sl-ict__paths",attrs:{role:"group","aria-label":content.ui.paths}},buttons.map(b=>b.element)),...paths.map(p=>p.element)]);
 container.appendChild(root);show(0);
 return function destroy(){paths.forEach(p=>p.destroy());root.remove()};
}
