import assert from 'node:assert/strict';
import { advanceKart, driver, keysUp, makeRace, rankOf, resetKart, speedOf, STEP, stepRace, wrongWay } from '../src/racing/physics.js';
import { LENGTH, LAPS, project, sample } from '../src/racing/track.js';

const drive = (kart, seconds, input, sound) => {
  for (let t = 0; t < seconds; t += STEP) advanceKart(kart, { ...keysUp(), ...input }, STEP, sound);
};
const [kart] = makeRace().karts;
drive(kart, 1.45, { gas: true });
assert.ok(speedOf(kart) > 22);
const beforeCoast = speedOf(kart);
drive(kart, .18, {});
assert.ok(speedOf(kart) < beforeCoast && speedOf(kart) > beforeCoast * .8);
drive(kart, .85, { brake: true });
assert.ok(kart.vx < 0);
drive(kart, .8, { brake: true });
assert.ok(wrongWay(kart));
resetKart(kart);
assert.equal(speedOf(kart), 0);
assert.ok(Math.abs(project(kart.x, kart.z, kart.s).side) < .01);

// A start-line shortcut must not register a lap without the ordered checkpoints.
const shortcut = makeRace();
const place = (s, k = shortcut.karts[0], heading = 1) => {
  const p = sample(s);
  Object.assign(k, { s:p.s, x:p.x, z:p.z, y:p.y, gs:0, launch:0, grounded:true,
    h:Math.atan2(p.fx,p.fz), vx:heading*p.fx*23, vz:heading*p.fz*23, vy:0 });
};
place(-.6);
for(let i=0;i<8;i++) stepRace(shortcut,{...keysUp(),gas:true});
assert.equal(shortcut.karts[0].gate,1);
assert.equal(shortcut.karts[0].laps,0);
place(.6,shortcut.karts[0],-1);
for(let i=0;i<8;i++) stepRace(shortcut,{...keysUp(),brake:true});
assert.equal(shortcut.karts[0].laps,0);
place(-.6);
for(let i=0;i<8;i++) stepRace(shortcut,{...keysUp(),gas:true});
assert.equal(shortcut.karts[0].laps,0);

const race = makeRace(), me = race.karts[0], events = [];
let max = 0, drift = false, airborne = false, wasOutside = false, finishProgress;
for(let i=0; i<150/STEP && race.order.length<6; i++) {
  const priorSpeed = speedOf(me), priorBoost = me.boost;
  let instantBoost = false;
  stepRace(race,driver(me,race.time,true),STEP, event=>{
    if(!me.finished)events.push(event);
    if(event==='boost' && !me.finished) instantBoost=true;
  });
  if(me.finished) finishProgress ??= me.progress;
  if (!me.finished) {
    const speed = speedOf(me);
    max = Math.max(max, speed);
    if (me.drift && Math.abs(me.slip) > .18 && me.driftGauge > .05) drift = true;
    if (!me.grounded) airborne = true;
    if (instantBoost && priorBoost<=STEP) assert.ok(speed>priorSpeed+2);
  }
  if (race.karts.some(k=>{const p=project(k.x,k.z,k.s);return Math.abs(p.side)>p.w+1.35;})) wasOutside=true;
}
assert.ok(!wasOutside, 'karts stayed within the barriers');
assert.ok(drift && airborne);
assert.ok(events.includes('boost') && events.includes('land') && events.includes('hit'));
assert.ok(max>51);
assert.equal(race.order.length,6);
assert.ok(finishProgress >= LENGTH*LAPS && finishProgress < LENGTH*LAPS+1);
assert.equal(me.laps, LAPS);
assert.deepEqual(race.order.map(id=>rankOf(race,race.karts[id])),[1,2,3,4,5,6]);
assert.ok(race.karts.every(k=>k.laps===LAPS && k.finished>0));
console.log(`6대 3랩 완주, 플레이어 ${me.finished.toFixed(2)}초 / 최고 ${max.toFixed(1)} / 역주행·드리프트·부스터·충돌·착지 확인`);
