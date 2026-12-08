// 《影桥》纯逻辑引擎：网格、双灯斜影、两步凝影承重、快照照向、连通性与对照脚本。
// 该模块不依赖 React / DOM，可直接被 Node 验证脚本引用。

export const COLS = 11;
export const ROWS = 7;
export const CELL = 64;
/** 影格需要连续被遮的拍数（“实际被遮两步以上”）。 */
export const AGE_NEED = 2;
/** 换光动画时长（毫秒），与 UI 一致。 */
export const ROTATE_MS = 780;

export type Pt = { x: number; y: number };
export type LampId = 'jia' | 'yi';
export type Phase = 'playing' | 'won' | 'fallen';
export type Dir4 = 'U' | 'D' | 'L' | 'R';

export const ptKey = (p: Pt): string => `${p.x},${p.y}`;
export const samePt = (a: Pt, b: Pt): boolean => a.x === b.x && a.y === b.y;
export const inGrid = (p: Pt): boolean => p.x >= 0 && p.x < COLS && p.y >= 0 && p.y < ROWS;

export const DIR_VEC: Record<Dir4, Pt> = {
  U: { x: 0, y: -1 },
  D: { x: 0, y: 1 },
  L: { x: -1, y: 0 },
  R: { x: 1, y: 0 },
};
export const DIR_LABEL: Record<Dir4, string> = { U: '上', D: '下', L: '左', R: '右' };

/** 左岸 / 右岸真实地形。 */
export const isBank = (p: Pt): boolean => p.x <= 2 || p.x >= 8;
/** 断层（无地）区域。 */
export const isFault = (p: Pt): boolean => p.x >= 3 && p.x <= 7;

/** 桥墩（投影源，固定障碍，不可站立）。 */
export const PIER: Pt = { x: 5, y: 3 };
/** 两个真实承重点：左岸唇 / 右岸唇。 */
export const ANCHOR_L: Pt = { x: 2, y: 3 };
export const ANCHOR_R: Pt = { x: 8, y: 3 };
export const GOAL: Pt = ANCHOR_R;
/** 中格 M：两套终态投影的重叠格，也是次序失败时第一处断开的承重格。 */
export const MID: Pt = { x: 5, y: 2 };

/** 规划中的影桥通行顺序（绕桥墩上方折行）。 */
export const ROUTE: Pt[] = [
  ANCHOR_L,
  { x: 3, y: 3 }, // p1
  { x: 4, y: 3 }, // p2
  { x: 4, y: 2 }, // p3 折上
  MID, // M 中间格
  { x: 6, y: 2 }, // q3 折下
  { x: 6, y: 3 }, // q2
  { x: 7, y: 3 }, // q1
  ANCHOR_R,
];

/** 两盏灯在棋盘上的灯架位置（仅用于绘制光锥）。 */
export const LAMP_POS: Record<LampId, Pt> = {
  jia: { x: 9, y: 5 }, // 灯甲（琥珀）：右岸下侧，影投向左侧
  yi: { x: 1, y: 5 }, // 灯乙（青蓝）：左岸下侧，影投向右上
};
export const LAMP_NAME: Record<LampId, string> = { jia: '灯甲 · 琥珀斜灯', yi: '灯乙 · 青蓝斜灯' };
export const LAMP_COLOR: Record<LampId, string> = { jia: '#ffb454', yi: '#5fd4e8' };

/** 一个灯向对应的“墩体遮住地格”表（离散影格集合）。 */
export interface Pattern {
  dir: number;
  /** 面板上显示的方向名。 */
  label: string;
  /** 方向字形。 */
  glyph: string;
  /** 灯头在 SVG 中的朝向角（度，0 = 向右，顺时针为正）。 */
  head: number;
  /** 该灯向之下桥墩遮住的地格。 */
  cells: Pt[];
}

export const PATTERNS: Record<LampId, Pattern[]> = {
  jia: [
    {
      dir: 0,
      label: '甲向一 · 左桥含中',
      glyph: '↖',
      head: -132,
      // 初始照向：左半桥 + 中格 M（旧影）。
      cells: [
        { x: 3, y: 3 },
        { x: 4, y: 3 },
        { x: 4, y: 2 },
        MID,
      ],
    },
    {
      dir: 1,
      label: '甲向二 · 左下长条',
      glyph: '↙',
      head: -186,
      cells: [
        { x: 4, y: 4 },
        { x: 3, y: 4 },
        { x: 2, y: 4 },
      ],
    },
    {
      dir: 2,
      label: '甲向三 · 左桥去中',
      glyph: '←',
      head: -153,
      // 解法终态之一：左半桥，但不再罩 M。
      cells: [
        { x: 3, y: 3 },
        { x: 4, y: 3 },
        { x: 4, y: 2 },
      ],
    },
    {
      dir: 3,
      label: '甲向四 · 正北短影',
      glyph: '↑',
      head: -104,
      cells: [
        { x: 5, y: 1 },
        { x: 4, y: 1 },
        { x: 3, y: 1 },
      ],
    },
  ],
  yi: [
    {
      dir: 0,
      label: '乙向一 · 右下长条',
      glyph: '↘',
      head: -48,
      // 初始照向：与桥无关的右下影。
      cells: [
        { x: 6, y: 4 },
        { x: 7, y: 4 },
        { x: 8, y: 4 },
      ],
    },
    {
      dir: 1,
      label: '乙向二 · 右上长条',
      glyph: '↗',
      head: -2,
      cells: [
        { x: 6, y: 1 },
        { x: 7, y: 1 },
        { x: 8, y: 1 },
      ],
    },
    {
      dir: 2,
      label: '乙向三 · 右桥接中',
      glyph: '→',
      head: -27,
      // 解法终态之二：中格 M + 右半桥（接管 M）。
      cells: [
        MID,
        { x: 6, y: 2 },
        { x: 6, y: 3 },
        { x: 7, y: 3 },
      ],
    },
    {
      dir: 3,
      label: '乙向四 · 正南短影',
      glyph: '↓',
      head: -82,
      cells: [
        { x: 5, y: 5 },
        { x: 6, y: 5 },
        { x: 7, y: 5 },
      ],
    },
  ],
};

/** 两套走法共同的终态灯向。 */
export const FINAL_AIM: Record<LampId, number> = { jia: 2, yi: 2 };
/** 初始灯向。 */
export const INITIAL_AIM: Record<LampId, number> = { jia: 0, yi: 0 };

/** 一盏灯的运行时状态：aim 是已确认照向（移动期间投影仍用它），pending 是转动目标。 */
export interface LampRT {
  aim: number;
  pending: number | null;
}

export interface World {
  avatar: Pt;
  lamps: Record<LampId, LampRT>;
  /** 每格连续受影拍数（0..AGE_NEED），未列出视为 0。 */
  age: Record<string, number>;
  tick: number;
  phase: Phase;
  /** 第一处断开的承重格（失败事件后持久标记）。 */
  breakCell: Pt | null;
  breakTick: number | null;
  notice: string;
}

export type Action =
  | { t: 'move'; dir: Dir4 }
  | { t: 'turnStart'; lamp: LampId; dir: number }
  | { t: 'turnCommit'; lamp: LampId };

export type EngineEvent =
  | { kind: 'break'; cell: Pt; text: string }
  | { kind: 'win'; cell: Pt; text: string }
  | { kind: 'blocked'; cell: Pt; text: string }
  | { kind: 'note'; text: string };

export interface StepResult {
  world: World;
  event: EngineEvent | null;
}

export function initialWorld(): World {
  const lamps: Record<LampId, LampRT> = {
    jia: { aim: INITIAL_AIM.jia, pending: null },
    yi: { aim: INITIAL_AIM.yi, pending: null },
  };
  // 关卡开始时初始投影已停留足够久，直接满足“遮两步”。
  const age: Record<string, number> = {};
  (Object.keys(PATTERNS) as LampId[]).forEach((id) => {
    PATTERNS[id][INITIAL_AIM[id]].cells.forEach((c) => {
      age[ptKey(c)] = AGE_NEED;
    });
  });
  return {
    avatar: { ...ANCHOR_L },
    lamps,
    age,
    tick: 0,
    phase: 'playing',
    breakCell: null,
    breakTick: null,
    notice: '两盏斜灯停在初始照向，断层上只有两段旧影。先轮换灯向，再带分身过桥。',
  };
}

export interface Coverage {
  cells: Map<string, Pt>;
  byLamp: Record<LampId, Set<string>>;
  sources: Map<string, LampId[]>;
}

/**
 * 当前有效投影。关键规则：灯在转动中（pending != null）时，
 * 投影仍取已确认的 aim —— 即“移动中的灯仍用上一拍照向”。
 */
export function coverage(w: World): Coverage {
  const cells = new Map<string, Pt>();
  const byLamp: Record<LampId, Set<string>> = { jia: new Set(), yi: new Set() };
  const sources = new Map<string, LampId[]>();
  (['jia', 'yi'] as LampId[]).forEach((id) => {
    const aim = w.lamps[id].aim;
    for (const c of PATTERNS[id][aim].cells) {
      const k = ptKey(c);
      cells.set(k, c);
      byLamp[id].add(k);
      const arr = sources.get(k);
      if (arr) {
        if (!arr.includes(id)) arr.push(id);
      } else {
        sources.set(k, [id]);
      }
    }
  });
  return { cells, byLamp, sources };
}

/** 投影格中已连续受影满两拍、可以承重的格。 */
export function bearingKeys(w: World): Set<string> {
  const cov = coverage(w);
  const out = new Set<string>();
  for (const k of cov.cells.keys()) {
    if ((w.age[k] ?? 0) >= AGE_NEED) out.add(k);
  }
  return out;
}

/** 全部可站立格：真实岸地/承重点 + 已凝实的承重影格（桥墩格除外）。 */
export function walkableKeys(w: World): Set<string> {
  const out = new Set<string>();
  for (let x = 0; x < COLS; x++) {
    for (let y = 0; y < ROWS; y++) {
      const p = { x, y };
      if (isBank(p)) out.add(ptKey(p));
    }
  }
  bearingKeys(w).forEach((k) => out.add(k));
  return out;
}

/** A、B 两个真实承重点是否已由可走区域 4-连通。 */
export function anchorsConnected(w: World): boolean {
  const walk = walkableKeys(w);
  const start = ptKey(ANCHOR_L);
  const goal = ptKey(ANCHOR_R);
  if (!walk.has(start) || !walk.has(goal)) return false;
  const seen = new Set<string>([start]);
  const queue: Pt[] = [ANCHOR_L];
  while (queue.length) {
    const p = queue.shift()!;
    if (samePt(p, ANCHOR_R)) return true;
    for (const v of Object.values(DIR_VEC)) {
      const n = { x: p.x + v.x, y: p.y + v.y };
      const k = ptKey(n);
      if (inGrid(n) && walk.has(k) && !seen.has(k)) {
        seen.add(k);
        queue.push(n);
      }
    }
  }
  return false;
}

/** 沿规划路线找到第一处当前不可走的格（UI 指示“当前断层”）。 */
export function firstRouteGap(w: World): Pt | null {
  const walk = walkableKeys(w);
  for (const p of ROUTE) {
    if (!walk.has(ptKey(p))) return p;
  }
  return null;
}

/** 终态投影指纹（用于证明两套走法终态投影一样）。 */
export function projectionFingerprint(w: World): string {
  const cov = coverage(w);
  return [...cov.cells.keys()].sort().join('|');
}

function ageFromCoverage(prev: Record<string, number>, cov: Coverage): Record<string, number> {
  const next: Record<string, number> = {};
  for (const k of cov.cells.keys()) {
    next[k] = Math.min(AGE_NEED, (prev[k] ?? 0) + 1);
  }
  return next;
}

function cloneLamps(lamps: Record<LampId, LampRT>): Record<LampId, LampRT> {
  return {
    jia: { ...lamps.jia },
    yi: { ...lamps.yi },
  };
}

/**
 * 推进一个原子动作，返回新世界与事件。纯函数：不修改输入。
 * 每个动作 = 一个回放步（一拍）。年龄在动作后的有效投影上统一结算：
 * 新照向刚出现的影格从 1 拍开始，连续两拍才承重；失照格年龄立即归零。
 */
export function step(w: World, action: Action): StepResult {
  const prevBearing = bearingKeys(w);
  const lamps = cloneLamps(w.lamps);
  let note = w.notice;

  if (action.t === 'turnStart') {
    lamps[action.lamp] = { aim: lamps[action.lamp].aim, pending: action.dir };
    note = `${LAMP_NAME[action.lamp]} 开始轮换；转动期间投影仍沿用上一拍照向。`;
  } else if (action.t === 'turnCommit') {
    const cur = lamps[action.lamp];
    const nextAim = cur.pending ?? cur.aim;
    lamps[action.lamp] = { aim: nextAim, pending: null };
    note = `${LAMP_NAME[action.lamp]} 换光完成，墩影切换到「${PATTERNS[action.lamp][nextAim].label}」；失照格立即失去承重。`;
  }

  const cov = coverage({ ...w, lamps });
  const age = ageFromCoverage(w.age, cov);
  let w2: World = {
    ...w,
    lamps,
    age,
    tick: w.tick + 1,
    notice: note,
  };

  const newBearing = bearingKeys(w2);
  const walk = walkableKeys(w2);

  // 换光/每步后检查：哪些“此前承重”的路线格此刻失效 —— 第一处断开的承重格。
  const lostRoute = ROUTE.filter((p) => prevBearing.has(ptKey(p)) && !newBearing.has(ptKey(p)));
  const avatarKey = ptKey(w2.avatar);
  const avatarOnShadow = !isBank(w2.avatar);
  const avatarSupported = isBank(w2.avatar) || newBearing.has(avatarKey);

  let event: EngineEvent | null = null;

  if (w2.phase === 'playing') {
    if (action.t !== 'move') {
      // 灯动作后重算连通性；若分身脚下格刚失去承重，就地判定坠落（不瞬移）。
      const lostHere = lostRoute.find((p) => samePt(p, w2.avatar));
      const breakCell = lostHere ?? (lostRoute.length ? lostRoute[0] : !avatarSupported && avatarOnShadow ? w2.avatar : null);
      if (!avatarSupported && avatarOnShadow) {
        w2 = {
          ...w2,
          phase: 'fallen',
          breakCell: w2.avatar,
          breakTick: w2.tick,
          notice: `脚下承重格 (${w2.avatar.x},${w2.avatar.y}) 因换光缺照立即失效，分身停在原处坠落。`,
        };
        event = {
          kind: 'break',
          cell: w2.avatar,
          text: `第一处断开的承重格：(${w2.avatar.x},${w2.avatar.y})。换光后该格短暂缺照，承重立即取消。`,
        };
      } else if (breakCell) {
        w2 = { ...w2, breakCell, breakTick: w2.tick };
        event = {
          kind: 'break',
          cell: breakCell,
          text: `承重链在 (${breakCell.x},${breakCell.y}) 断开：该格已不在当前投影的两拍实影中。`,
        };
      }
    }

    if (action.t === 'move') {
      const v = DIR_VEC[action.dir];
      const dest: Pt = { x: w2.avatar.x + v.x, y: w2.avatar.y + v.y };
      const destKey = ptKey(dest);
      if (!inGrid(dest) || samePt(dest, PIER) || !walk.has(destKey)) {
        const reason = !inGrid(dest)
          ? '已到棋盘边缘'
          : samePt(dest, PIER)
            ? '桥墩实体不可穿过'
            : !newBearing.has(destKey) && !isBank(dest)
              ? `前方 (${dest.x},${dest.y}) 只是未满两拍的虚影/缺照格，不能承重`
              : '该格不可走';
        w2 = { ...w2, notice: `移动被挡：${reason}。` };
        event = { kind: 'blocked', cell: dest, text: reason };
      } else {
        w2 = { ...w2, avatar: dest, notice: `分身向${DIR_LABEL[action.dir]}移动到 (${dest.x},${dest.y})，每步按最新连通性更新。` };
        if (isBank(dest) && dest.x >= 8) {
          w2 = {
            ...w2,
            phase: 'won',
            notice: '分身实际踏上右岸承重点，影桥通关！',
          };
          event = { kind: 'win', cell: dest, text: `已走上对岸 (${dest.x},${dest.y})，关卡完成。` };
        }
      }
    }
  }

  return { world: w2, event };
}

// ---------------------------------------------------------------------------
// 对照回放脚本：终态灯向/投影完全相同，仅移动两盏灯的次序相反。
// ---------------------------------------------------------------------------

export interface ScriptStep {
  action: Action;
  title: string;
  detail: string;
}

export interface Frame {
  index: number;
  kind: 'init' | 'move' | 'turning' | 'committed';
  title: string;
  detail: string;
  world: World;
  event: EngineEvent | null;
}

/** 走法一（成功）：先轮换乙灯接管中格与右半，再轮换甲灯撤去旧中影。 */
export const GOOD_SCRIPT: ScriptStep[] = [
  {
    action: { t: 'turnStart', lamp: 'yi', dir: 2 },
    title: '① 先移动乙灯 · 开始轮换',
    detail: '乙灯转动中，投影仍用上一拍照向（乙向一的右下影）。',
  },
  {
    action: { t: 'turnCommit', lamp: 'yi' },
    title: '② 乙灯换光 → 乙向三',
    detail: '乙影覆盖中格 M 与右半桥；新影格从第 1 拍开始凝影。',
  },
  {
    action: { t: 'move', dir: 'R' },
    title: '③ 分身踏上 (3,3)',
    detail: '这一步同时让右半新影补足两拍，转为可承重实影。',
  },
  { action: { t: 'move', dir: 'R' }, title: '④ 走到 (4,3)', detail: '沿甲灯初始旧影前进。' },
  { action: { t: 'move', dir: 'U' }, title: '⑤ 折上 (4,2)', detail: '绕开桥墩实体。' },
  {
    action: { t: 'move', dir: 'R' },
    title: '⑥ 踏上中格 M=(5,2)',
    detail: 'M 此刻由灯甲初始照向的旧影承重，且已遮满两拍。',
  },
  {
    action: { t: 'turnStart', lamp: 'jia', dir: 2 },
    title: '⑦ 再移动甲灯 · 开始轮换',
    detail: '转动期间甲灯仍用上一拍照向，M 继续被旧影遮住，脚下不断。',
  },
  {
    action: { t: 'turnCommit', lamp: 'jia' },
    title: '⑧ 甲灯换光 → 甲向三',
    detail: '甲影离开 M，但乙灯终态影早已接管 M，承重无缝切换。',
  },
  { action: { t: 'move', dir: 'R' }, title: '⑨ 跨到 (6,2)', detail: '右半桥已全部凝实。' },
  { action: { t: 'move', dir: 'D' }, title: '⑩ 折下 (6,3)', detail: '绕过桥墩另一侧。' },
  { action: { t: 'move', dir: 'R' }, title: '⑪ 到 (7,3)', detail: '最后一段影桥。' },
  {
    action: { t: 'move', dir: 'R' },
    title: '⑫ 踏上右承重点 B=(8,3)',
    detail: '分身实际走上对岸 —— 关卡以踏上对岸为准，通关。',
  },
];

/** 走法二（失败）：先把甲灯换到终态，撤掉 M 的唯一旧影；乙灯尚未移动。 */
export const BAD_SCRIPT: ScriptStep[] = [
  { action: { t: 'move', dir: 'R' }, title: '① 分身踏上 (3,3)', detail: '甲灯初始旧影覆盖左半桥。' },
  { action: { t: 'move', dir: 'R' }, title: '② 走到 (4,3)', detail: '继续沿左半影桥前进。' },
  { action: { t: 'move', dir: 'U' }, title: '③ 折上 (4,2)', detail: '向中格 M 靠近。' },
  {
    action: { t: 'move', dir: 'R' },
    title: '④ 分身踏上中格 M=(5,2)',
    detail: 'M 由灯甲初始照向独力承重；乙灯还停在无关的初始向。',
  },
  {
    action: { t: 'turnStart', lamp: 'jia', dir: 2 },
    title: '⑤ 先移动甲灯 · 开始轮换',
    detail: '移动中的灯仍用上一拍照向，M 暂时还在旧影里。',
  },
  {
    action: { t: 'turnCommit', lamp: 'jia' },
    title: '⑥ 甲灯换光：M 短暂缺照',
    detail: '新甲向不再罩 M，乙灯又未换光 —— M 立刻失去承重，成为第一处断开的承重格。',
  },
  {
    action: { t: 'turnStart', lamp: 'yi', dir: 2 },
    title: '⑦ 断后再移乙灯 · 轮换中',
    detail: '此时分身已停在原处（不瞬移），乙灯仍沿旧照向。',
  },
  {
    action: { t: 'turnCommit', lamp: 'yi' },
    title: '⑧ 乙灯换光：终态投影与走法一相同',
    detail: '两灯终态灯向、投影格集合与走法一完全一致；但 M 是刚出现的新影，未满两拍，且分身已经坠落。',
  },
];

export function runScript(steps: ScriptStep[]): Frame[] {
  const frames: Frame[] = [
    {
      index: 0,
      kind: 'init',
      title: '初始局面',
      detail: '两灯均在初始照向；左半旧影已凝实，右半无桥。',
      world: initialWorld(),
      event: null,
    },
  ];
  let w = frames[0].world;
  steps.forEach((s, i) => {
    const res = step(w, s.action);
    const kind: Frame['kind'] =
      s.action.t === 'move' ? 'move' : s.action.t === 'turnStart' ? 'turning' : 'committed';
    frames.push({
      index: i + 1,
      kind,
      title: s.title,
      detail: s.detail,
      world: res.world,
      event: res.event,
    });
    w = res.world;
  });
  return frames;
}

export const GOOD_FRAMES = runScript(GOOD_SCRIPT);
export const BAD_FRAMES = runScript(BAD_SCRIPT);
/** 失败走法中第一处断点所在帧（BAD 第 6 个动作 → 帧索引 6）。 */
export const BAD_BREAK_FRAME = 6;
export const BAD_BREAK_CELL = MID;
