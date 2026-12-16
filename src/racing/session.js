import { createAudio } from './audio.js';
import { STEP, keysUp, makeRace, rankOf, resetKart, speedOf, stepRace, wrongWay } from './physics.js';
import { LAPS, mapPoint } from './track.js';
import { createWorld } from './world.js';

export function createSession(host, onHud) {
  let world=createWorld(host), race=makeRace(), mode='ready', resume='running', count=3, go=0, raf=0, previous=0, acc=0, clock=0, dirty=true, warned=0;
  const audio=createAudio(), keys=new Set();
  const driving=new Set(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight','ControlLeft','ControlRight','KeyR','Escape']);
  const held=(a,b)=>keys.has(a)||keys.has(b);
  let boostQueued=false;
  function boost(){ if(mode==='running')boostQueued=true; }
  function state(next){mode=next; dirty=true;}
  function begin(){
    audio.unlock(); race=makeRace(); world.reset(); keys.clear(); boostQueued=false; acc=0; warned=0; count=3; go=0; state('countdown'); audio.event('count');
  }
  function main(){ race=makeRace(); world.reset(); keys.clear(); boostQueued=false; go=0; warned=0; state('ready'); }
  function pause(){
    if(mode==='paused'){audio.unlock(); state(resume);}
    else if(mode==='running'||mode==='countdown'){resume=mode; keys.clear(); boostQueued=false; state('paused'); audio.update(0,false,false,false);}
  }
  function keydown(e){
    if(!driving.has(e.code) || mode==='ready'||mode==='finished'||e.metaKey) return;
    const control=e.code.startsWith('Control');
    if(e.ctrlKey && e.code==='KeyR') return;
    e.preventDefault();
    if(e.code==='Escape' && !e.repeat) {pause();return;}
    if(mode==='paused')return;
    keys.add(e.code);
    if(e.code==='KeyR' && !e.repeat && mode==='running'){
      resetKart(race.karts[0]); world.reset(); warned=0;
      publish();
    }
    if(control && !e.repeat)boost();
  }
  function keyup(e){keys.delete(e.code);}
  function blur(){if(mode==='running'||mode==='countdown')pause();keys.clear();}
  function visibility(){if(document.hidden)blur();}
  function publish(){
    const k=race.karts[0];
    onHud({mode, count:Math.ceil(count), go:go>0, speed:Math.round(speedOf(k)*5.15),
      lap:Math.min(LAPS,k.laps+1), rank:rankOf(race,k), time:race.time, wrong:warned>.55,
      drift:k.drift, driftMeter:Math.min(1,k.charge+k.driftGauge), boosts:k.boosts, boost:k.boost/2.45,
      airborne:!k.grounded, impact:k.impact,
      dots:race.karts.map(p=>mapPoint(p.x,p.z)),
      results:mode==='finished'?race.karts.map(p=>({id:p.id,time:p.finished,rank:rankOf(race,p)})).sort((a,b)=>a.rank-b.rank):[],
    });
  }
  function frame(t){
    const dt=previous ? Math.min(.18, Math.max(0,(t-previous)/1000)) : 1/60;
    previous=t;
    const k=race.karts[0];
    if(mode==='countdown'){
      const before=Math.ceil(count); count-=dt;
      if(count<=0){go=.82; state('running'); audio.event('go');}
      else if(Math.ceil(count)!==before){dirty=true;audio.event('count');}
    } else if(mode==='running') {
      go=Math.max(0,go-dt); acc+=dt;
      const input=keysUp();
      input.gas=held('ArrowUp','KeyW'); input.brake=held('ArrowDown','KeyS');
      // The top-down camera maps positive world steering to the left of the screen.
      input.steer=Number(held('ArrowLeft','KeyA'))-Number(held('ArrowRight','KeyD'));
      input.drift=held('ShiftLeft','ShiftRight');
      while(acc>=STEP){
        input.boost=boostQueued; boostQueued=false;
        stepRace(race,input,STEP,audio.event); acc-=STEP;
        if(k.finished){state('finished');audio.event('finish');break;}
      }
      warned=wrongWay(k)?warned+dt:Math.max(0,warned-dt*2);
    }
    const repaint=dirty || mode==='running' || mode==='countdown';
    if(dirty || (mode==='running' && t-clock>=56)){
      clock=t; dirty=false; publish();
      audio.update(speedOf(k),k.drift,k.boost>0,mode==='running'||mode==='countdown');
    }
    if(mode!=='paused' && repaint)world.draw(race,dt,mode);
    raf=requestAnimationFrame(frame);
  }
  function lost(){cancelAnimationFrame(raf);audio.update(0,false,false,false);state('error');publish();}
  function restored(){world.dispose();world=createWorld(host); main(); raf=requestAnimationFrame(frame);}
  host.addEventListener('contextlost',lost,true); host.addEventListener('contextrestored',restored,true);
  window.addEventListener('keydown',keydown);window.addEventListener('keyup',keyup);window.addEventListener('blur',blur);document.addEventListener('visibilitychange',visibility);
  raf=requestAnimationFrame(frame);
  return {begin,main,pause,boost,mute:audio.mute,dispose(){
    cancelAnimationFrame(raf); window.removeEventListener('keydown',keydown);window.removeEventListener('keyup',keyup);window.removeEventListener('blur',blur);document.removeEventListener('visibilitychange',visibility);
    host.removeEventListener('contextlost',lost,true);host.removeEventListener('contextrestored',restored,true);world.dispose();audio.dispose();
  }};
}
