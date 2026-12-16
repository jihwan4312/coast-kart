import { memo, useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import type { Direction, Run } from "../lib/stair-game";
import StairSky, { clamp01 } from "./StairSky";

const WIDTH = 48;
const HEIGHT = 32;
const X = 230;
const Y = 236;

const FALL_MS = 2000;
const REVIVAL_MS = 850;
const TRAIL_MS = 170;
type Pose = { x: number; y: number; stride: number; facing: Direction };
type Ghost = Pose & { time: number };
type Frame = { scene: Run; x: number; goalX: number; level: number; fall: number; fallDir: Direction; still: boolean; revive: number | null; clock: number; ghosts: Ghost[] };
type TimedMotion = { start: number; done: () => void };
const atStart = (scene: Run): Frame => ({ scene, x: 0, goalX: 0, level: scene.count, fall: 0, fallDir: 1, still: false, revive: null, clock: 0, ghosts: [] });
export type StairwayHandle = { move: (to: Run) => void; drop: (direction: Direction, done: () => void) => void; revive: (to: Run, done: () => void) => void; reset: (scene: Run) => void };

function pose(frame: Frame): Pose {
  const stride = Math.sin(Math.PI * frame.level);
  return {
    x: X + Math.max(-1, Math.min(1, frame.x - frame.goalX)) * WIDTH,
    y: Y + clamp01(frame.scene.count - frame.level) * HEIGHT - Math.abs(stride) * 17,
    facing: frame.scene.facing,
    stride,
  };
}

function ReviveGlow({ progress }: { progress: number }) {
  const energy = Math.sin(Math.PI * progress);
  const burst = clamp01((progress - .53) / .47);
  return <g data-revive-glow opacity={Math.max(0, energy * .97)} transform={`translate(${X} ${Y - 1})`}>
    <ellipse rx={19 + progress * 16} ry={4 + progress * 8} fill="#b4ffcc" opacity=".22" />
    <ellipse rx={14 + progress * 25} ry={4 + progress * 10} fill="none" stroke="#deffd7" strokeWidth="1.8" />
    <ellipse cy={-23 - energy * 9} rx={13 + burst * 36} ry={18 + burst * 23} fill="none" stroke="#ffdc89" strokeWidth="2" opacity={1 - burst} />
    <path d="M-11 -3-23-62 0-51 22-62 11-3Z" fill="#baffc6" opacity={energy * .16} />
    {Array.from({ length: 8 }, (_, i) => {
      const angle = i * Math.PI / 4 + progress * 2.4;
      const radius = 15 + 26 * progress + (i % 2) * 7;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius * .53 - progress * 49 - 11;
      return <path key={i} d="M0 -4 2 0 0 4-2 0Z" fill={i % 2 ? "#ffdf8b" : "#edffcc"} transform={`translate(${x} ${y})`} />;
    })}
  </g>;
}

function Climber({ stride, x, y, facing }: { stride: number; x: number; y: number; facing: number }) {
  const front = Math.max(0, stride);
  const back = Math.max(0, -stride);
  return (
    <g data-climber transform={`translate(${x} ${y}) scale(${facing * 1.1} 1.28)`} strokeLinecap="round" strokeLinejoin="round">
      <path d={`M-3 -19 L${-7 - stride * 5} ${-10 - back * 4} L${-7 - stride * 9} ${-4 - back * 7}`} fill="none" stroke="#102f32" strokeWidth="6" />
      <path d={`M-1 -19 L${4 + stride * 9} ${-10 - front * 7} L${3 + stride * 11} ${-3 - front * 8}`} fill="none" stroke="#375d5f" strokeWidth="6" />
      <path d={`M${-8 - stride * 9} ${-2 - back * 7}h6 M${2 + stride * 11} ${-2 - front * 8}h6`} stroke="#fbf2d6" strokeWidth="4" />
      <path d={`M2 -32 L${12 - stride * 6} ${-28 + stride * 3} L${14 - stride * 10} ${-34 + stride * 6}`} fill="none" stroke="#b96d42" strokeWidth="5" />
      <rect x="-11" y="-34" width="9" height="15" rx="4" fill="#295f52" />
      <path d="M-6-34Q0-39 6-34L7-19Q1-16-7-19Z" fill="#ffb76a" />
      <path d={`M-1 -32 L${4 + stride * 7} ${-24 - stride * 4} L${11 + stride * 8} ${-27 - stride * 6}`} fill="none" stroke="#ffcb83" strokeWidth="5.5" />
      <circle cx="2" cy="-42" r="8" fill="#f8c6a0" />
      <path d="M-6-42c-1-7 4-11 10-10 4 1 6 3 6 6h5v3H-6Z" fill="#f2a056" />
      <path d="M6-41h.5" stroke="#40291e" strokeWidth="2" />
    </g>
  );
}

const Steps = memo(function Steps({ scene }: { scene: Run }) {
  let x = X;
  const ahead = scene.ahead.slice(0, 8).map(({ direction, coin }, i) => ({ x: x += direction * WIDTH, y: Y - (i + 1) * HEIGHT, i, coin }));
  x = X;
  const behind = [...scene.trail].reverse().map((direction, i) => ({ x: x -= direction * WIDTH, y: Y + (i + 1) * HEIGHT, i: -2 - i, coin: 0 }));

  return <g>
    {[...behind, { x: X, y: Y, i: -1, coin: 0 }, ...ahead].map(({ x, y, i, coin }) => {
      const edge = x - WIDTH / 2;
      return <g key={scene.count + i + 1} opacity={i < -1 ? .65 : i > 4 ? .58 : 1}>
        <rect data-stair-block x={edge} y={y} width={WIDTH} height={HEIGHT} fill={i === -1 ? "#406f78" : "#2b4c67"} />
        <path d={`M${edge + 4} ${y + 7}h40v21h-40z`} fill="#000" opacity=".13" />
        <path d={`M${edge} ${y}h${WIDTH}v3h-${WIDTH}z`} fill="#a8dfd7" />
        {i === 0 && <rect x={edge} y={y} width={WIDTH} height={4} fill="#fff0aa" />}
        {coin > 0 && <g data-step-coin={coin} transform={`translate(${x} ${y - (coin === 5 ? 17 : 11)})`}>
          <ellipse cy={coin === 5 ? 17 : 11} rx={coin === 5 ? 11 : 7} ry="2" fill="#102f32" opacity=".3" />
          <circle r={coin === 5 ? 13 : 8} fill={coin === 5 ? "#ffba62" : "#ffe38a"} stroke="#713923" strokeWidth="1.3" />
          <circle r={coin === 5 ? 10 : 5.5} fill="none" stroke={coin === 5 ? "#fff1b3" : "#bf7635"} />
          {coin === 5 ? <text y="4" textAnchor="middle" fill="#542c21" fontSize="11" fontWeight="900">5</text> : <path d="M0-3.5 2.5 0 0 3.5-2.5 0Z" fill="#8c4a23" />}
        </g>}
      </g>;
    })}
  </g>;
});

export default function Stairway({ initial, ref }: { initial: Run; ref: Ref<StairwayHandle> }) {
  const [frame, setFrame] = useState<Frame>(() => atStart(initial));
  const motion = useRef(frame);
  const request = useRef(0);
  const drop = useRef<TimedMotion | null>(null);
  const revival = useRef<TimedMotion | null>(null);
  const last = useRef(0);

  useImperativeHandle(ref, () => {
    const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    function show(next: Frame) {
      motion.current = next;
      setFrame(next);
    }

    function reset(scene: Run) {
      cancelAnimationFrame(request.current);
      request.current = 0;
      drop.current = null;
      revival.current = null;
      show(atStart(scene));
    }

    function wake() {
      if (request.current) return;
      last.current = performance.now();
      request.current = requestAnimationFrame(tick);
    }

    function tick(now: number) {
      const current = motion.current;
      const delta = Math.max(0, Math.min(now - last.current, 64));
      last.current = now;
      const weight = 1 - Math.exp(-delta / 24);
      const approach = (value: number, target: number) => Math.abs(value - target) < .012 ? target : value + (target - value) * weight;
      const x = approach(current.x, current.goalX);
      const level = approach(current.level, current.scene.count);
      const activeDrop = drop.current;
      const activeRevival = revival.current;
      const fall = activeDrop ? clamp01((now - activeDrop.start) / FALL_MS) : current.fall;
      const progress = activeRevival ? clamp01((now - activeRevival.start) / REVIVAL_MS) : null;
      const ghosts = current.ghosts.filter(ghost => now - ghost.time < TRAIL_MS);
      if (!activeDrop && !activeRevival && (x !== current.goalX || level !== current.scene.count)) {
        const previous = pose(current);
        const latest = ghosts.at(-1);
        if (!latest || (now - latest.time >= 27 && Math.hypot(latest.x - previous.x, latest.y - previous.y) >= 5)) ghosts.push({ ...previous, time: now });
      }
      show({ ...current, x, level, fall, revive: progress === 1 ? null : progress, clock: now, ghosts: ghosts.slice(-4) });
      if (activeDrop && fall === 1) {
        drop.current = null;
        activeDrop.done();
      }
      if (activeRevival && progress === 1) {
        revival.current = null;
        activeRevival.done();
      }
      request.current = drop.current || revival.current || ghosts.length > 0 || x !== current.goalX || level !== current.scene.count ? requestAnimationFrame(tick) : 0;
    }

    return {
      reset,
      move(to) {
        const current = motion.current;
        const goalX = current.goalX + to.facing;
        if (reduced()) show({ ...current, scene: to, goalX, x: goalX, level: to.count, ghosts: [] });
        else {
          // Aim for the newest step starting from the current pose, without queuing motions.
          const now = performance.now();
          const rebase = <T extends Pose>(sample: T): T => ({ ...sample, x: sample.x - to.facing * WIDTH, y: sample.y + HEIGHT });
          const ghosts = current.ghosts.map(rebase);
          ghosts.push({ ...rebase(pose(current)), time: now });
          show({ ...current, scene: to, goalX, clock: now, ghosts: ghosts.slice(-4) });
          wake();
        }
      },
      drop(direction, done) {
        drop.current = { start: performance.now(), done };
        show({ ...motion.current, fallDir: direction, still: reduced(), fall: .0001, ghosts: [] });
        wake();
      },
      revive(to, done) {
        reset(to);
        if (reduced()) { done(); return; }
        revival.current = { start: performance.now(), done };
        show({ ...atStart(to), revive: 0 });
        wake();
      },
    };
  }, []);

  useEffect(() => () => cancelAnimationFrame(request.current), []);

  const { scene, level, fall, fallDir, still, revive } = frame;
  const character = pose(frame);
  const dropX = fallDir * (110 * fall - 20 * fall * fall);
  const dropY = 122 * fall * fall - Math.sin(Math.PI * fall) * 16;

  return <>
    <StairSky height={level} />
    <svg aria-hidden="true" viewBox="0 0 460 312" data-stair-visual={scene.count} data-stair-height={level.toFixed(3)} className="pointer-events-none absolute inset-0 mx-auto h-full w-full max-w-[38rem]">
      <Steps scene={scene} />
      {frame.ghosts.map((ghost, i) => <g key={`${ghost.time}-${i}`} data-stair-afterimage opacity={.38 * (1 - clamp01((frame.clock - ghost.time) / TRAIL_MS))}>
        <Climber {...ghost} />
      </g>)}
      {revive !== null && <ReviveGlow progress={revive} />}
      <g data-stair-fall={fall.toFixed(3)} data-stair-revive={revive?.toFixed(3)} opacity={revive !== null ? clamp01(revive * 3) : still && fall > 0 ? 0 : 1 - clamp01((fall - .85) / .15)} transform={`translate(${dropX} ${dropY + (revive === null ? 0 : 91 * (1 - revive) ** 3 - 14 * Math.sin(revive * Math.PI))}) rotate(${fallDir * fall * 255} ${character.x} ${character.y - 30})`}>
        <Climber {...character} stride={fall > 0 ? Math.sin(fall * Math.PI * 4) : character.stride} facing={fall > 0 ? fallDir : scene.facing} />
      </g>
    </svg>
  </>;
}
