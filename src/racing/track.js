export const TAU = Math.PI * 2;
export const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
export const lerp = (a, b, t) => a + (b - a) * t;
export const wrap = (value, length) => ((value % length) + length) % length;
export const angleDelta = (a, b) => wrap(a - b + Math.PI, TAU) - Math.PI;

// X, Z, elevation and road half-width. The loop is sampled by distance, not spline time.
const shape = [
  [0,-120,3,11], [105,-120,3,11], [152,-89,4,10], [166,-43,5,9],
  [141,0,7,8], [111,30,8,8], [123,63,10,8], [166,80,11,9],
  [188,119,11,10], [153,153,10,10], [86,158,8,10], [38,135,7,8],
  [-9,156,5,8], [-75,163,4,10], [-126,126,3,11], [-146,71,2,10],
  [-121,37,2,8], [-142,0,3,8], [-176,-37,4,9], [-152,-87,5,10], [-104,-119,4,10],
];
const catmull = (a, b, c, d, t) => .5 * ((2*b) + (-a+c)*t + (2*a-5*b+4*c-d)*t*t + (-a+3*b-3*c+d)*t*t*t);
const subdivisions = 28;
const raw = [];
let total = 0;
for (let i = 0; i <= shape.length * subdivisions; i++) {
  const k = Math.floor(i / subdivisions), t = (i % subdivisions) / subdivisions;
  const [a,b,c,d] = [-1,0,1,2].map(offset => shape[wrap(k + offset, shape.length)]);
  const values = b.map((_, j) => catmull(a[j], b[j], c[j], d[j], t));
  const [x,z,y,w] = values;
  const prior = raw.at(-1);
  if (prior) total += Math.hypot(x - prior.x, z - prior.z);
  raw.push({x,z,y,w,s:total});
}
export const LENGTH = total;
const resolution = Math.ceil(LENGTH / 2);
export const SPACING = LENGTH / resolution;
export const LAPS = 3;
export const RAMPS = [58, 376, 722].filter(s => s < LENGTH - 65);

function rampHeight(s) {
  let y = 0;
  for (const start of RAMPS) {
    const d = s - start;
    if (d >= 0 && d <= 15) y += 2.65 * (d / 15) ** 2;
    if (d > 15 && d < 25) y += 2.65 * (1 - (d - 15) / 10);
  }
  return y;
}

let cursor = 0;
export const TRACK = Array.from({length:resolution}, (_, i) => {
  const s = i * SPACING;
  while (raw[cursor + 1].s < s) cursor++;
  const a = raw[cursor], b = raw[cursor + 1], t = (s - a.s) / (b.s - a.s);
  return {s, x:lerp(a.x,b.x,t), z:lerp(a.z,b.z,t), y:lerp(a.y,b.y,t)+rampHeight(s), w:lerp(a.w,b.w,t)};
});

export function sample(s) {
  const u = wrap(s,LENGTH) / SPACING, i = Math.floor(u), t = u - i;
  const a = TRACK[i], b = TRACK[(i + 1) % resolution];
  const prev = TRACK[wrap(i-1,resolution)], next = TRACK[(i+2)%resolution];
  const dx = lerp(b.x-prev.x,next.x-a.x,t), dz = lerp(b.z-prev.z,next.z-a.z,t), n = Math.hypot(dx,dz);
  return {x:lerp(a.x,b.x,t), z:lerp(a.z,b.z,t), y:lerp(a.y,b.y,t), w:lerp(a.w,b.w,t), fx:dx/n, fz:dz/n, rx:dz/n, rz:-dx/n, s:wrap(s,LENGTH)};
}

export function project(x, z, around) {
  const index = Math.round(wrap(around, LENGTH) / SPACING);
  let min = Infinity, best = around;
  for (let offset = -20; offset <= 20; offset++) {
    const a = TRACK[wrap(index + offset, resolution)], b = TRACK[wrap(index + offset + 1, resolution)];
    const dx = b.x - a.x, dz = b.z - a.z;
    const t = clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz),0,1);
    const d = (x-a.x-dx*t)**2 + (z-a.z-dz*t)**2;
    if (d < min) {min=d; best=(index+offset+t)*SPACING;}
  }
  const p = sample(best);
  return {...p, side:(x-p.x)*p.rx+(z-p.z)*p.rz};
}

const xs = TRACK.map(p => p.x), zs = TRACK.map(p => p.z);
const left = Math.min(...xs), top = Math.min(...zs), width = Math.max(...xs)-left, height = Math.max(...zs)-top;
const scale = Math.min(111/width, 94/height);
export const mapPoint = (x,z) => [+(64+(x-left-width/2)*scale).toFixed(2), +(54+(z-top-height/2)*scale).toFixed(2)];
export const MAP_PATH = TRACK.filter((_,i) => i % 4 === 0).map(p => mapPoint(p.x,p.z).join(',')).join(' ');
