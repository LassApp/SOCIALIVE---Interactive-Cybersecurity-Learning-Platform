/** Figura stilizzata con braccio articolato; "hand" è il punto raggiunto dalla mano. */
import {limb,ball,label} from "../../utils/canvas3d.js";
export function drawPerson(px,pz,c,name,hand){const sh=[px+.28,1.55,pz];limb([px,.75,pz],[px,1.5,pz],.26,c);[-.13,.13].forEach(d=>limb([px+d,0,pz],[px+d,.7,pz],.1,"#2c3038",.2));
 ball([px,2.02,pz],.23,"#e8b894");ball([px,2.17,pz-.04],.19,"#4a3020",.02);limb([px-.28,1.55,pz],[px-.36,.95,pz],.085,c);
 const e=hand?[(sh[0]+hand[0])/2+.1,Math.min(sh[1],hand[1])-.18,(sh[2]+hand[2])/2]:[px+.38,1.15,pz],hd=hand||[px+.4,.85,pz];limb(sh,e,.085,c);limb(e,hd,.07,c);ball(hd,.09,"#e8b894",.15);label([px,2.55,pz],name)}
