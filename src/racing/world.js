import { COLORS, speedOf } from './physics.js';
import { LENGTH, RAMPS, SPACING, TRACK, angleDelta, sample } from './track.js';

const palette = COLORS.map(c => `#${c.toString(16).padStart(6,'0')}`);
const hash = n => {const v=Math.sin(n*127.1+13.7)*43758.5453;return v-Math.floor(v);};
const edge = (p, side) => [p.x + p.rx * side, p.z + p.rz * side];
const heading = p => Math.PI - Math.atan2(p.fx,p.fz);
const road = [...TRACK.map((_,i)=>sample(i*SPACING)),sample(0)];
const sea = '#168682';

function box(ctx,x,y,w,h,fill) {ctx.fillStyle=fill;ctx.fillRect(x,y,w,h);}
function shape(ctx,points,fill) {
  ctx.beginPath(); ctx.moveTo(...points[0]);
  for(let i=1;i<points.length;i++) ctx.lineTo(...points[i]);
  ctx.closePath();ctx.fillStyle=fill;ctx.fill();
}
function disk(ctx,x,y,rx,ry,fill) {
  ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();
}
function rounded(ctx,x,y,w,h,r,fill) {
  ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=fill;ctx.fill();
}
function ribbon(ctx,from,to,fill) {
  shape(ctx,[...road.map(p=>edge(p,from(p))),...road.slice().reverse().map(p=>edge(p,to(p)))],fill);
}
function along(ctx,s,side,length,width,fill) {
  const a=sample(s),b=sample(s+length);
  shape(ctx,[edge(a,side(a)),edge(b,side(b)),edge(b,side(b)+width),edge(a,side(a)+width)],fill);
}
function local(ctx,p,side,draw) {
  ctx.save();ctx.translate(...edge(p,side));ctx.rotate(heading(p));draw();ctx.restore();
}

function bakeTrack() {
  const left=-221, top=-156, width=457, height=361, density=6;
  const board=document.createElement('canvas');board.width=width*density;board.height=height*density;
  const ctx=board.getContext('2d');ctx.setTransform(density,0,0,density,-left*density,-top*density);
  const shore = p => 8+Math.sin(p.s*.035)*2.2+Math.sin(p.s*.084)*.7;
  ribbon(ctx,p=>-p.w-shore(p)-6,p=>p.w+shore(p)+6,'#2aa39a');
  ribbon(ctx,p=>-p.w-shore(p)-1.9,p=>p.w+shore(p)+1.9,'#8cdaca');
  ribbon(ctx,p=>-p.w-shore(p)-.45,p=>p.w+shore(p)+.45,'#efebbd');
  ribbon(ctx,p=>-p.w-shore(p),p=>p.w+shore(p),'#efcb86');
  for(let i=0;i<road.length;i+=2) {
    const p=road[i];
    for(const sign of [-1,1]){
      const [x,y]=edge(p,sign*(p.w+3+hash(i+sign)*(shore(p)-3)));
      disk(ctx,x,y,.45+hash(i+4)*1.3,.26+hash(i+9)*.52,i%5===0?'#e2b975':'#f7d996');
    }
  }
  ribbon(ctx,p=>-p.w-1.9,p=>p.w+1.9,'#5f9280');
  ribbon(ctx,p=>-p.w-1.31,p=>p.w+1.31,'#203942');
  ribbon(ctx,p=>-p.w,p=>p.w,'#394b5b');
  for(const sign of [-1,1]){
    ribbon(ctx,p=>sign*(p.w-.10),p=>sign*(p.w-.27),'#edf2d9');
    ribbon(ctx,p=>sign*(p.w-.52),p=>sign*(p.w-.63),'#748e93');
  }
  for(let s=0,i=0;s<LENGTH;s+=3.1,i++){
    for(const sign of [-1,1]){
      along(ctx,s,p=>sign*(p.w+.19),3.1,sign*.79,(i%4===0 || i%4===1)?'#f4f0cf':'#ed755a');
      if(i%2===0)along(ctx,s,p=>sign*(p.w+.99),.44,sign*.23,'#101f30');
    }
    if(i%3===0 && s>11 && s<LENGTH-10) along(ctx,s,()=>-.085,3.35,.17,'#a1b3b9');
    if(i%3===1 && s>45){
      const p=sample(s);
      local(ctx,p,(i%2===0?1:-1)*(p.w-2.2),()=>box(ctx,-.14,-.45,.28,.9,'#627982'));
    }
  }
  for(const s of RAMPS){
    for(let i=0;i<4;i++){
      const p=sample(s+7+i*2.2);
      local(ctx,p,0,()=>shape(ctx,[[-5.2,.8],[0,-.9],[5.2,.8],[5.2,1.35],[0,-.27],[-5.2,1.35]],i===3?'#ffd490':'#899d9b'));
    }
  }
  for(const side of [-1,1]){
    const p=sample(-6);local(ctx,p,side*(p.w+3.5),()=>{
      rounded(ctx,-1.9,-7,4.2,13.7,.6,'#a08e63');
      rounded(ctx,-2.05,-7.5,3.8,13.7,.6,side===1?'#267f79':'#385f72');
      for(let j=0;j<7;j++)box(ctx,-1.62,-6.85+j*1.7,2.94,1.07,j%2?'#8ee3c5':'#ebe8b7');
    });
  }
  for(let i=0;i<road.length;i+=5){
    const p=road[i];if(p.s<5 || p.s>LENGTH-20)continue;
    for(const side of [-1,1]){
      const [x,y]=edge(p,side*(p.w+2.6+hash(i+side+11)*Math.max(1,shore(p)-4)));
      if(hash(i+side*7)>.61){
        const r=.55+hash(i+side)*.76;
        disk(ctx,x+.34,y+.39,r*1.05,r*.8,'#bb9f6f');
        shape(ctx,[[x-r,y],[x-r*.52,y-r*.65],[x+r*.34,y-r*.7],[x+r,y+r*.12],[x+r*.4,y+r*.62],[x-r*.62,y+r*.48]],'#7da99a');
        disk(ctx,x-.3,y-.22,r*.47,r*.23,'#a5c1a6');
      }else{
        const r=1.6+hash(i+side+7)*1.4;
        disk(ctx,x+.76,y+.88,r*.86,r*.68,'#b5a06c');
        disk(ctx,x,y,.47,.47,'#805a48');
        for(let j=0;j<6;j++){
          ctx.save();ctx.translate(x,y);ctx.rotate(j*Math.PI/3+hash(i)*6);
          ctx.beginPath();ctx.moveTo(-.14,0);ctx.quadraticCurveTo(-r*.6,-r*.48,0,-r);ctx.quadraticCurveTo(r*.49,-r*.61,.14,0);ctx.fillStyle=j%2?'#25775c':'#56994f';ctx.fill();ctx.restore();
        }
        disk(ctx,x,y,.28,.28,'#dbd77c');
      }
    }
  }
  for(let r=0;r<2;r++)for(let c=0;c<16;c++){
    const p=sample(r*.81-.81);along(ctx,r*.81-.81,()=> (c-8)*p.w/8,.813,p.w/8+.008,(r+c)%2?'#f3f1d8':'#172738');
  }
  for(let i=0;i<6;i++)local(ctx,sample(-7-Math.floor(i/2)*5.2),i%2?-3:3,()=>{
    for(const x of [-1.27,1.16])box(ctx,x,-1.5,.11,2.9,'#b1d2cc');
    box(ctx,-1.27,1.37,2.54,.12,'#b1d2cc');
  });
  local(ctx,sample(11),0,()=>{
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#c4dbd3';ctx.font='900 1.42px system-ui';ctx.fillText('SUNSET COAST',0,0);
    ctx.fillStyle='#9bbab3';ctx.font='750 .64px system-ui';ctx.fillText('COAST KART',0,1.36);
  });
  return {board,left,top,width,height};
}

function drawKart(ctx,k,shake) {
  const air=Math.max(0,k.y-sample(k.s).y), tint=palette[k.id];
  ctx.save();ctx.translate(k.x,k.z);ctx.rotate(Math.PI-k.h);
  disk(ctx,.18+air*.19,.26+air*.19,1.31,1.62,'#14293865');
  ctx.translate(0,-air*.29);ctx.scale(1+air*.045,1+air*.045-k.land*.06);
  if(k.boost>0){
    const flicker=1.85+Math.sin(k.boost*51)*.35;
    shape(ctx,[[-.61,1],[-.54,1.72],[0,1.18+flicker],[.54,1.72],[.61,1]],'#32e9db');
    shape(ctx,[[-.27,1],[0,1.03+flicker*.73],[.27,1]],'#ffffca');
  }
  rounded(ctx,-.89,-1.17,1.78,2.43,.22,'#192b39');
  for(const x of [-.84,.84])for(const y of [-.82,.81]){
    ctx.save();ctx.translate(x,y);ctx.rotate(y<0 ? -k.steer*.29:0);
    rounded(ctx,-.26,-.38,.52,.76,.11,'#122335');
    box(ctx,-.18,-.25,.36,.12,'#354b54');box(ctx,-.15,.16,.3,.1,'#354b54');ctx.restore();
  }
  rounded(ctx,-.70,-1.18,1.4,2.3,.31,tint);
  rounded(ctx,-.53,-1.31,1.06,.57,.18,tint);
  rounded(ctx,-.10,-1.28,.20,.78,.05,'#fff2d5');
  rounded(ctx,-.54,-.54,1.08,1.13,.2,'#1d4456');
  disk(ctx,0,-.1,.34,.38,'#f4f0dc');disk(ctx,0,-.25,.29,.17,'#285471');
  box(ctx,-.054,.02,.108,.24,tint);
  rounded(ctx,-.92,.83,1.84,.30,.09,tint);
  box(ctx,-.34,.86,.68,.107,'#fff2d5');
  for(const s of [-1,1])rounded(ctx,s*.43-.11,1.13,.22,.085,.02,'#ff9a64');
  if(k.impact>.45 && shake){
    for(let i=0;i<5;i++){
      const a=i*1.256+k.impact*4;
      disk(ctx,Math.cos(a)*(2-k.impact),Math.sin(a)*(2-k.impact),.11,.1,'#ffec91');
    }
  }
  ctx.restore();
}

export function createWorld(host) {
  const canvas=document.createElement('canvas');canvas.setAttribute('aria-hidden','true');canvas.dataset.renderer='2d';
  const ctx=canvas.getContext('2d',{alpha:false});if(!ctx)throw new Error('Canvas 2D unavailable');
  host.append(canvas);
  const {board,left,top,width:mapW,height:mapH}=bakeTrack();
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let w=0,h=0,dpr=1,cameraX=0,cameraY=0,yaw=0,zoom=1,first=true,lastMode='',lastRace,emit=0,fx=[];
  function size(){
    w=host.clientWidth;h=host.clientHeight;dpr=Math.min(devicePixelRatio||1,2);
    if(!w||!h)return;
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    if(lastRace)draw(lastRace,0,lastMode);
  }
  function draw(race,dt,mode){
    lastRace=race;
    if(!w||!h)return;
    const me=race.karts[0],ready=mode==='ready',moving=mode==='running',speed=speedOf(me),motion=!reduce.matches;
    const nextAngle=me.h+(ready?.38:0)+(motion&&me.drift?me.slip*.27:0);
    const blend=1-Math.exp(-dt*8.5),baseZoom=Math.max(9,Math.min(19,Math.min(w*.019,h*.024)));
    const nextZoom=baseZoom*(ready?.88:1-(motion?.0029*speed+(me.boost>0?.06:0):0));
    if(first||ready){cameraX=me.x;cameraY=me.z;yaw=nextAngle;zoom=nextZoom;first=false;}
    else {cameraX+=(me.x-cameraX)*blend;cameraY+=(me.z-cameraY)*blend;yaw+=angleDelta(nextAngle,yaw)*blend;zoom+=(nextZoom-zoom)*blend;}
    lastMode=mode;
    const compact=w<630;
    const centerX=ready&&!compact?w*.59:w*.5, centerY=h*(ready?(compact?.47:.57):.64);
    const shake=motion?Math.sin(race.time*84)*me.impact*4:0;
    ctx.setTransform(dpr,0,0,dpr,0,0);box(ctx,0,0,w,h,sea);
    ctx.save();ctx.translate(centerX+shake,centerY);ctx.scale(zoom,zoom);ctx.rotate(Math.PI+yaw);ctx.translate(-cameraX,-cameraY);
    const radius=Math.hypot(w,h)/zoom*.73;
    ctx.strokeStyle='#79d4c58c';ctx.lineWidth=.105;ctx.lineCap='round';ctx.beginPath();
    for(let row=Math.floor((cameraY-radius)/8);row<=(cameraY+radius)/8;row++){
      for(let col=Math.floor((cameraX-radius)/11);col<=(cameraX+radius)/11;col++){
        const seed=col*639+row*13,x=col*11+hash(seed)*6,y=row*8+hash(seed+1)*5,l=1.7+hash(seed+2)*3.9;
        ctx.moveTo(x,y);ctx.quadraticCurveTo(x+l*.54,y-.6,x+l,y-.12);
        ctx.moveTo(x+l*.3,y+.52);ctx.lineTo(x+l*.7,y+.51);
      }
    }
    ctx.stroke();ctx.drawImage(board,left,top,mapW,mapH);
    emit+=moving?dt:0;
    if(emit>.046){
      emit=0;
      for(const k of race.karts)if(k.drift && k.grounded && speedOf(k)>13){
        const sx=Math.sin(k.h),cz=Math.cos(k.h);
        for(const side of [-1,1])fx.push({x:k.x-sx*.8+cz*side*.79,y:k.z-cz*.8-sx*side*.79,life:0,h:Math.atan2(k.vx,k.vz)});
      }
    }
    for(const p of fx){
      if(moving)p.life+=dt;
      ctx.save();ctx.translate(p.x,p.y);ctx.rotate(Math.PI-p.h);ctx.globalAlpha=Math.max(0,.46*(1-p.life/2.3));box(ctx,-.09,-.64,.18,1.28,'#172637');ctx.restore();
      if(p.life<.44){ctx.globalAlpha=Math.max(0,.37*(1-p.life/.44));disk(ctx,p.x,p.y+p.life*.68,.28+p.life,.27+p.life*.67,'#e4f4ed');ctx.globalAlpha=1;}
    }
    fx=fx.filter(p=>p.life<2.3);
    for(const k of race.karts.slice(1))drawKart(ctx,k,motion);
    drawKart(ctx,me,motion);
    if(ready){
      ctx.save();ctx.translate(me.x,me.z);ctx.rotate(Math.PI-me.h);
      shape(ctx,[[-.42,-2.43],[0,-1.82],[.42,-2.43],[0,-2.24]],'#b4ffdb');ctx.restore();
    }
    ctx.restore();
  }
  const observer=new ResizeObserver(size);observer.observe(host);size();
  return {draw,reset(){first=true;fx=[];emit=0;},dispose(){observer.disconnect();canvas.remove();}};
}
