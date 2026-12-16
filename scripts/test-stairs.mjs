import assert from 'node:assert/strict';
import { canRevive, finishRevival, moveUp, reviveRun, startRun } from '../src/lib/stair-game.ts';

const correct = run => run.ahead[0].direction === run.facing ? 'climb' : 'turn';
const jump = (run, random) => moveUp(run, correct(run), random);
const miss = run => moveUp(run, correct(run) === 'climb' ? 'turn' : 'climb');

for (const [roll, payout] of [[0,5],[.039,5],[.04,1],[.279,1],[.28,0],[.9,0]]) {
  const random = () => roll;
  const start = startRun(random);
  assert.ok(start.ahead.every(step => step.coin === payout));
  const after = jump(start, random);
  assert.equal(after.pickup, payout);
  const lost = miss(after);
  assert.equal(lost.pickup, 0);
  assert.equal(lost.count, 1);
  assert.equal(lost.ahead, after.ahead);
  assert.equal(moveUp(lost, correct(lost)), lost);
}

const random = () => .13;
let run = startRun(random);
for (let i=0; i<99; i++) run = jump(run, random);
assert.equal(canRevive(miss(run), 100), false);
run = jump(run, random);
const lost = miss(run);
assert.equal(canRevive(lost, 69), false);
assert.equal(canRevive(lost, 70), true);
const reviving = reviveRun(lost, 70);
assert.equal(reviving.phase, 'reviving');
assert.equal(moveUp(reviving, correct(reviving)), reviving);
const revived = finishRevival(reviving);
assert.equal(revived.phase, 'climbing');
assert.equal(revived.usedRevival, true);
assert.equal(revived.count, 100);
assert.equal(revived.ahead, lost.ahead);
assert.equal(revived.trail, lost.trail);
const secondLoss = miss(jump(revived, random));
assert.equal(reviveRun(secondLoss, 1000), secondLoss);
assert.equal(startRun(random).usedRevival, false);
console.log('코인 값·100계단/70코인 경계·부활 중 입력 제한·도전당 한 번 확인');
