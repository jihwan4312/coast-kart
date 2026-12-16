export type Direction = -1 | 1;
export type Move = "climb" | "turn";

export const STEP_ENERGY = 9;
export const REVIVE_AT = 100;
export const REVIVE_COST = 70;
export type Coin = 0 | 1 | 5;
type Step = { direction: Direction; coin: Coin };

export function drainEnergy(energy: number, count: number, elapsedMs: number) {
  const perSecond = Math.min(34, 7 + count * .24);
  return Math.max(0, energy - perSecond * elapsedMs / 1000);
}

function shuffledDecisions(random: () => number) {
  const decisions: Move[] = Array(10).fill("climb");
  decisions[0] = decisions[1] = "turn";
  for (let i = decisions.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [decisions[i], decisions[j]] = [decisions[j], decisions[i]];
  }
  return decisions;
}

export function randomSteps(facing: Direction, random = Math.random): Direction[] {
  return shuffledDecisions(random).map(move => {
    if (move === "turn") facing = facing === 1 ? -1 : 1;
    return facing;
  });
}

export type Run = { phase: "ready" | "climbing" | "lost" | "reviving"; count: number; facing: Direction; ahead: Step[]; trail: Direction[]; usedRevival: boolean; pickup: Coin };

export const READY_RUN: Run = {
  phase: "ready", count: 0, facing: 1,
  ahead: ([1, 1, 1, -1, -1, 1] as const).map(direction => ({ direction, coin: 0 })),
  trail: [], usedRevival: false, pickup: 0,
};

function stepBatch(facing: Direction, random: () => number): Step[] {
  return randomSteps(facing, random).map(direction => {
    const roll = random();
    return { direction, coin: roll < .04 ? 5 : roll < .28 ? 1 : 0 };
  });
}

export function startRun(random = Math.random): Run {
  const first = stepBatch(1, random);
  return { ...READY_RUN, phase: "climbing", ahead: [...first, ...stepBatch(first[9].direction, random)] };
}

export function moveUp(run: Run, move: Move, random = Math.random): Run {
  if (run.phase !== "climbing") return run;
  const direction = move === "climb" ? run.facing : run.facing === 1 ? -1 : 1;
  const step = run.ahead[0];
  if (direction !== step.direction) return { ...run, phase: "lost", pickup: 0 };
  const ahead = run.ahead.slice(1);
  if (ahead.length === 10) ahead.push(...stepBatch(ahead[9].direction, random));
  return { ...run, count: run.count + 1, facing: direction, ahead, trail: [...run.trail.slice(-1), direction], pickup: step.coin };
}

export function canRevive(run: Run, balance: number) {
  return run.phase === "lost" && !run.usedRevival && run.count >= REVIVE_AT && balance >= REVIVE_COST;
}

export function reviveRun(run: Run, balance: number): Run {
  return canRevive(run, balance) ? { ...run, phase: "reviving", usedRevival: true, pickup: 0 } : run;
}

export function finishRevival(run: Run): Run {
  return run.phase === "reviving" ? { ...run, phase: "climbing" } : run;
}
