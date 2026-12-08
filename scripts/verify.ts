// 引擎逻辑验证：node --experimental-strip-types scripts/verify.ts
import {
  BAD_FRAMES,
  BAD_BREAK_FRAME,
  BAD_BREAK_CELL,
  GOOD_FRAMES,
  MID,
  ANCHOR_R,
  coverage,
  bearingKeys,
  anchorsConnected,
  projectionFingerprint,
  ptKey,
  samePt,
  type Frame,
} from '../src/shadowbridge/engine.ts';

let failures = 0;
function assert(cond: boolean, msg: string) {
  if (!cond) {
    failures++;
    console.error(`✗ ${msg}`);
  } else {
    console.log(`✓ ${msg}`);
  }
}

const goodLast = GOOD_FRAMES[GOOD_FRAMES.length - 1];
const badBreak = BAD_FRAMES[BAD_BREAK_FRAME];
const badLast = BAD_FRAMES[BAD_FRAMES.length - 1];
const badBeforeBreak = BAD_FRAMES[BAD_BREAK_FRAME - 1];

// 1. 走法一成功走上对岸
assert(goodLast.world.phase === 'won', `走法一终态 phase=won（实际 ${goodLast.world.phase}）`);
assert(samePt(goodLast.world.avatar, ANCHOR_R), '走法一分身停在右承重点 B=(8,3)');
assert(goodLast.event?.kind === 'win', '走法一最后一帧产生 win 事件');
assert(!GOOD_FRAMES.some((f: Frame) => f.event?.kind === 'break'), '走法一全程无断点事件');
assert(!GOOD_FRAMES.some((f: Frame) => f.event?.kind === 'blocked'), '走法一所有移动均合法');
assert(anchorsConnected(goodLast.world), '走法一终态 A↔B 连通');

// 2. 走法二在第 6 帧（甲灯换光提交）于 M 处断开并坠落
assert(badBreak.index === 6, `断点帧索引为 6（实际 ${badBreak.index}）`);
assert(badBreak.world.phase === 'fallen', '走法二断点帧 phase=fallen');
assert(badBreak.world.breakCell !== null && samePt(badBreak.world.breakCell, BAD_BREAK_CELL),
  `第一处断开的承重格是 M=(5,2)（实际 ${badBreak.world.breakCell ? ptKey(badBreak.world.breakCell) : 'null'}）`);
assert(badBreak.event?.kind === 'break' && samePt(badBreak.event.cell, MID), '断点事件 cell=M');
assert(samePt(badBreak.world.avatar, MID), '分身没有瞬移：仍停在 M=(5,2) 原地');
assert(!bearingKeys(badBreak.world).has(ptKey(MID)), '断点帧 M 不在承重集合中（立即失重）');
assert(bearingKeys(badBeforeBreak.world).has(ptKey(MID)), '断前一帧 M 仍承重（旧照向快照保护）');
assert(!anchorsConnected(badBreak.world), '断点帧 A↔B 不连通');

// 3. 两套走法终态灯向与投影完全一致
assert(
  GOOD_FRAMES[GOOD_FRAMES.length - 1].world.lamps.jia.aim === badLast.world.lamps.jia.aim &&
    GOOD_FRAMES[GOOD_FRAMES.length - 1].world.lamps.yi.aim === badLast.world.lamps.yi.aim &&
    badLast.world.lamps.jia.aim === 2 &&
    badLast.world.lamps.yi.aim === 2,
  '两套走法终态灯向均为 甲2/乙2',
);
const fpGood = projectionFingerprint(goodLast.world);
const fpBad = projectionFingerprint(badLast.world);
assert(fpGood === fpBad, `终态投影指纹一致\n  good: ${fpGood}\n  bad : ${fpBad}`);
const goodCov = [...coverage(goodLast.world).cells.keys()].sort();
const badCov = [...coverage(badLast.world).cells.keys()].sort();
assert(JSON.stringify(goodCov) === JSON.stringify(badCov), '终态投影格集合逐项相同');
assert(
  goodCov.length === 7 && goodCov.includes(ptKey(MID)),
  `终态投影恰为 7 个桥格且含 M（实际 ${goodCov.length}）`,
);

// 4. 关键时序：BAD 断点发生在甲 commit，而 BAD 第 5 帧（turnStart）投影仍含 M
const f5 = BAD_FRAMES[5];
assert(f5.kind === 'turning' && coverage(f5.world).cells.has(ptKey(MID)),
  '甲灯转动中帧仍使用上一拍照向，M 仍被遮');
const f6 = BAD_FRAMES[6];
assert(f6.kind === 'committed' && !coverage(f6.world).cells.has(ptKey(MID)),
  '甲灯换光提交后 M 立刻不在投影中');

// 5. GOOD 中乙先接管 M：甲 commit 时 M 仍在投影（乙终态）且承重
const goodJiaCommit = GOOD_FRAMES[8]; // 第 8 个动作 = 帧 8（甲 commit）
assert(goodJiaCommit.kind === 'committed', '走法一帧 8 是甲灯换光提交');
assert(coverage(goodJiaCommit.world).cells.has(ptKey(MID)), '走法一甲换光后 M 仍被乙影覆盖');
assert(bearingKeys(goodJiaCommit.world).has(ptKey(MID)), '走法一 M 承重不断');
assert(goodJiaCommit.world.phase === 'playing', '走法一甲换光后仍可继续');

// 6. 初始局面：两锚不连通，路线第一缺口在右半 q3
const f0 = GOOD_FRAMES[0];
assert(!anchorsConnected(f0.world), '初始局面两承重点不连通');

if (failures > 0) {
  console.error(`\n${failures} 项断言失败`);
  process.exit(1);
}
console.log('\n全部引擎断言通过 ✅');
