import {angleDelta, clamp, LENGTH, LAPS, lerp, project, sample, wrap} from './track.js';

export const COLORS = [0xff6635,0x35c5f2,0xf9ca50,0xc882ff,0x54dda5,0xff819e];
export const NAMES = ['나','스카이','레몬','바이올렛','민트','코랄'];
export const STEP = 1 / 120;
const NORMAL_MAX = 45;
const BOOST_MAX = 60;
const GATES = [0,.23,.49,.74].map(x => x * LENGTH);
const gripRate = (rate, dt) => 1 - Math.exp(-rate * dt);
export const speedOf = kart => Math.hypot(kart.vx,kart.vz);
export const keysUp = () => ({ gas:false, brake:false, steer:0, drift:false, boost:false });

function spawn(i) {
  const s = -7 - Math.floor(i/2)*5.2;
  const p = sample(s);
  const lane = i % 2 === 0 ? 3 : -3;
  return {id:i, lane, x:p.x+p.rx*lane, z:p.z+p.rz*lane, y:p.y, h:Math.atan2(p.fx,p.fz), vx:0,vz:0,vy:0, grounded:true, launch:0, gs:0,
    s:p.s, progress:s, gate:0, laps:0, finished:null, rank:0, drift:false, driftTime:0, driftSign:0, steer:0, slip:0, driftGauge:0, charge:0, boosts:0, boost:0, impact:0, land:0, wheel:0};
}

export function makeRace() { return {karts:COLORS.map((_,i)=>spawn(i)), time:0, order:[]}; }

function finishDrift(k) {
  k.drift = false;
  if (k.driftTime >= .16) {
    k.charge += k.driftGauge;
    while(k.charge >= 1 && k.boosts < 2) {k.charge -= 1; k.boosts++;}
    if (k.boosts === 2) k.charge = Math.min(.999,k.charge);
  }
  k.driftGauge = 0; k.driftTime = 0;
}

export function resetKart(k) {
  const p = sample(k.s);
  k.x=p.x; k.z=p.z; k.y=p.y; k.h=Math.atan2(p.fx,p.fz);
  k.vx=k.vz=k.vy=k.gs=k.launch=0; k.grounded=true; k.boost=0; k.impact=0; k.slip=0;
  k.drift=false; k.driftTime=k.driftGauge=0;
}

export function driver(k, time, ideal = false) {
  const speed = speedOf(k), here = sample(k.s);
  const look = 7 + speed * .39;
  const turnAt = s => {const p=sample(s); return Math.atan2(p.fx,p.fz);};
  const h0=turnAt(k.s);
  const bend = angleDelta(turnAt(k.s + 25 + speed*.37),h0);
  const tight = Math.max(Math.abs(bend), Math.abs(angleDelta(turnAt(k.s+look*.65),h0)));
  const side = (k.x-here.x)*here.rx + (k.z-here.z)*here.rz;
  const lane = ideal ? 0 : Math.sin(time*.36+k.id*1.1)*1.7 + (k.lane*.38);
  const aim = sample(k.s+look);
  const desired = Math.atan2(aim.x + aim.rx*lane-k.x, aim.z+aim.rz*lane-k.z);
  const slipComp = k.drift ? .12 * Math.sign(bend) : 0;
  const steer = clamp(angleDelta(desired + slipComp,k.h)*2.4,-1,1);
  const target = clamp((ideal ? 43 : 42 - (k.id % 4)*.85) - tight*22, 18, 43);
  return { gas:speed < target+1.0 || k.boost>0, brake:k.boost<=0 && speed > target+4.8,
    steer, drift:k.grounded && speed>24 && Math.abs(bend)>.46 && Math.abs(steer)>.28 && Math.abs(side)<here.w*.58,
    boost:tight<.17 && Math.abs(side)<3.8 && speed>29 };
}

export function advanceKart(k, input, dt, effects = null) {
  const speed = speedOf(k), groundBefore=sample(k.s).y;
  k.impact=Math.max(0,k.impact-dt*3.5); k.land=Math.max(0,k.land-dt*3);
  k.boost=Math.max(0,k.boost-dt);
  if (input.boost && k.boost <= 0 && k.boosts > 0) {
    k.boosts--; k.boost=2.45;
    const gain = clamp(52-speed,4,16);
    k.vx+=Math.sin(k.h)*gain; k.vz+=Math.cos(k.h)*gain;
    effects?.('boost');
  }
  k.steer=lerp(k.steer,input.steer,gripRate(16,dt));
  const canDrift = k.grounded && input.drift && speed > (k.drift ? 13 : 17);
  if (k.drift && (!canDrift || (Math.abs(input.steer)>.55 && Math.sign(input.steer)!==k.driftSign && k.driftTime>.21))) finishDrift(k);
  if (!k.drift && canDrift && Math.abs(input.steer)>.28) {
    k.drift=true; k.driftSign=Math.sign(input.steer);
  }

  const oldForward = Math.sin(k.h)*k.vx+Math.cos(k.h)*k.vz;
  const steered = Math.abs(oldForward)>1.1 ? Math.sign(oldForward) : input.brake && !input.gas ? -1 : 1;
  const yaw = clamp(speed/6,0,1) * (k.drift ? 2.35 : lerp(1.96,1.48,clamp(speed/50,0,1)));
  k.h=angleDelta(k.h + k.steer*yaw*steered*(k.grounded?1:.24)*dt,0);
  const fx=Math.sin(k.h), fz=Math.cos(k.h), rx=fz, rz=-fx;
  let f=k.vx*fx+k.vz*fz, side=k.vx*rx+k.vz*rz;
  const top = k.boost > 0 ? BOOST_MAX : NORMAL_MAX;
  if (input.brake && !input.gas) {
    f=f>1.25 ? Math.max(0,f-39*dt) : Math.max(-11.5,f-13*dt);
  } else if(input.gas || k.boost > 0) {
    const force = k.boost>0 ? 26 : (22-10*clamp(f/top,0,1));
    f += Math.max(0,Math.min(force*dt,top-f));
  } else f *= Math.exp(-.65*dt);
  if (k.boost<=0 && f>NORMAL_MAX) f=Math.max(NORMAL_MAX,f-8.4*dt);
  if (k.drift) {
    k.driftTime+=dt;
    const loss=1.4+Math.max(0,k.driftTime-.95)*4.8;
    f=Math.max(0,f-loss*dt);
  }
  side*=Math.exp(-(k.grounded ? (k.drift ? 1.65 : 10.8) : .34)*dt);
  k.vx=fx*f+rx*side; k.vz=fz*f+rz*side;
  const v= Math.hypot(k.vx,k.vz);
  const maxV=k.boost>0 ? BOOST_MAX : Math.max(NORMAL_MAX,speed-8.4*dt);
  if(v>maxV) {k.vx*=maxV/v;k.vz*=maxV/v;}
  k.slip=angleDelta(Math.atan2(k.vx,k.vz),k.h);
  if(k.drift && v>15) {
    const usable=clamp((Math.abs(k.slip)-.08)/.39,0,1);
    k.driftGauge=Math.min(1.35,k.driftGauge+(usable*(.59+v/65))*dt);
  }

  k.x+=k.vx*dt; k.z+=k.vz*dt;
  let p=project(k.x,k.z,k.s);
  if(Math.abs(p.side)>p.w*.91) {
    k.vx*=Math.exp(-1.25*dt); k.vz*=Math.exp(-1.25*dt);
    if(Math.abs(p.side)>p.w+.38) {
      const sign=Math.sign(p.side), outward=(k.vx*p.rx+k.vz*p.rz)*sign;
      k.x=p.x+p.rx*sign*(p.w+.35); k.z=p.z+p.rz*sign*(p.w+.35);
      if(outward>1.05) {
        k.vx=(k.vx-p.rx*sign*outward*1.55)*.60;
        k.vz=(k.vz-p.rz*sign*outward*1.55)*.60;
        k.h=angleDelta(k.h-.14*sign,0);
        if(k.impact<.1 && outward>3) effects?.('hit');
        k.impact=clamp(outward/18,.14,1);
      }
      p=project(k.x,k.z,k.s);
    }
  }
  const ds=wrap(p.s-k.s+LENGTH*.5,LENGTH)-LENGTH*.5;
  k.s=p.s;
  k.progress+=ds;
  const slope=(p.y-groundBefore)/dt;
  if (k.grounded && k.gs>2.3 && slope<k.gs-2.5 && speed>18) {
    k.grounded=false; k.vy=clamp(k.gs,2,9); k.launch=.15;
  }
  k.launch=Math.max(0,k.launch-dt);
  if(k.grounded) {k.y=p.y; k.vy=0;}
  else {
    k.vy-=17*dt; k.y+=k.vy*dt;
    if(k.y<=p.y && k.launch<=0) {
      if(k.vy< -2) {k.land=clamp(-k.vy/10,0,1); effects?.('land');}
      k.y=p.y;k.vy=0;k.grounded=true;
    } else k.y=Math.max(k.y,p.y);
  }
  k.gs=slope;
  k.wheel+=f*dt/.36;
  return ds;
}

function checkpoint(k, ds, race) {
  if (k.finished || ds<=0 || ds>4.5) return;
  const target = GATES[k.gate];
  const previous=wrap(k.s-ds,LENGTH);
  const crossing=wrap(target-previous,LENGTH);
  if (!(crossing>0 && crossing<=ds+1e-6)) return;
  if (k.gate===0) {
    if(k.progress < (k.laps + (k.started ? .5 : -.5))*LENGTH) return;
    if(k.started) k.laps++;
    k.started = true;
    if(k.laps===LAPS) {
      k.finished=race.time; k.rank=race.order.length+1; race.order.push(k.id);
    }
  }
  k.gate=(k.gate+1)%GATES.length;
}

function collide(a,b, sound) {
  if(Math.abs(a.y-b.y)>.95) return;
  const dx=b.x-a.x,dz=b.z-a.z, d=Math.hypot(dx,dz);
  if(d>=1.86 || d<.0001) return;
  const nx=dx/d,nz=dz/d, pressure=(1.86-d)*.48;
  a.x-=nx*pressure;a.z-=nz*pressure;b.x+=nx*pressure;b.z+=nz*pressure;
  const force=((a.vx-b.vx)*nx+(a.vz-b.vz)*nz)*.60;
  if(force>0) {
    a.vx-=nx*force;a.vz-=nz*force;b.vx+=nx*force;b.vz+=nz*force;
    if(force>2) {
      if((a.id===0 || b.id===0) && Math.max(a.impact,b.impact)<.12) sound?.('hit');
      a.impact=b.impact=clamp(force/16,.16,1);
    }
  }
}

export function stepRace(race,input,dt=STEP,sound=null) {
  race.time+=dt;
  for(const k of race.karts) {
    const controls = k.id===0 ? input : driver(k,race.time);
    const ds = advanceKart(k,controls,dt,k.id===0?sound:null);
    checkpoint(k,ds,race);
  }
  for(let i=0;i<race.karts.length;i++) for(let j=i+1;j<race.karts.length;j++) collide(race.karts[i],race.karts[j],sound);
}

export function rankOf(race, kart) {
  return kart.finished ? kart.rank : 1+race.karts.filter(other=>other!==kart && (other.finished || other.progress>kart.progress || (other.progress===kart.progress && other.id<kart.id))).length;
}
export function wrongWay(k) {
  const p=sample(k.s);
  return speedOf(k)>8 && k.vx*p.fx+k.vz*p.fz < -7;
}
