import { useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import {
  RotateCcw,
  Lightbulb,
  Footprints,
  Keyboard,
  Trophy,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  Link2,
  Unlink,
  MapPin,
  Sparkles,
  MousePointerClick,
  GitCompareArrows,
  ShieldCheck,
  Timer,
} from 'lucide-react';
import { Board, ProjectionMini } from './Board';
import { ReplayCard } from './ReplayCard';
import {
  initialWorld,
  step,
  coverage,
  anchorsConnected,
  firstRouteGap,
  projectionFingerprint,
  GOOD_FRAMES,
  BAD_FRAMES,
  BAD_BREAK_FRAME,
  PATTERNS,
  LAMP_NAME,
  LAMP_COLOR,
  ROTATE_MS,
  DIR_VEC,
  ptKey,
  type Action,
  type Dir4,
  type LampId,
  type World,
  type Pt,
} from './engine';

interface LogLine {
  id: string;
  text: string;
  tone: 'info' | 'good' | 'bad';
}

interface AppState {
  world: World;
  log: LogLine[];
}

type AppCommand = { kind: 'action'; action: Action } | { kind: 'reset' };

function initState(): AppState {
  const w = initialWorld();
  return { world: w, log: [{ id: 't0', text: w.notice, tone: 'info' }] };
}

function reducer(state: AppState, cmd: AppCommand): AppState {
  if (cmd.kind === 'reset') return initState();
  const res = step(state.world, cmd.action);
  const tone: LogLine['tone'] =
    res.event?.kind === 'win' ? 'good' : res.event?.kind === 'break' || res.event?.kind === 'blocked' ? 'bad' : 'info';
  const line: LogLine = {
    id: `t${res.world.tick}`,
    text: res.event?.text ?? res.world.notice,
    tone,
  };
  return { world: res.world, log: [line, ...state.log].slice(0, 7) };
}

const KEY_DIR: Record<string, Dir4> = {
  ArrowUp: 'U',
  ArrowDown: 'D',
  ArrowLeft: 'L',
  ArrowRight: 'R',
  w: 'U',
  s: 'D',
  a: 'L',
  d: 'R',
  W: 'U',
  S: 'D',
  A: 'L',
  D: 'R',
};

export default function App() {
  const [state, dispatch] = useReducer(reducer, undefined, initState);
  const [clickHint, setClickHint] = useState<string | null>(null);
  const rotateTimers = useRef<Record<LampId, number | null>>({ jia: null, yi: null });
  const hintTimer = useRef<number | null>(null);
  const compareRef = useRef<HTMLDivElement | null>(null);

  const w = state.world;
  const connected = useMemo(() => anchorsConnected(w), [w]);
  const gap = useMemo(() => firstRouteGap(w), [w]);
  const cov = useMemo(() => coverage(w), [w]);

  const reachable: Pt[] = useMemo(() => {
    const out: Pt[] = [];
    const walk = new Set<string>();
    // 与 Board 一致的可走集合
    for (let x = 0; x < 11; x++) for (let y = 0; y < 7; y++) if (x <= 2 || x >= 8) walk.add(`${x},${y}`);
    // 承重影格
    cov.cells.forEach((_p, k) => {
      if ((w.age[k] ?? 0) >= 2) walk.add(k);
    });
    (Object.values(DIR_VEC) as Pt[]).forEach((v) => {
      const n = { x: w.avatar.x + v.x, y: w.avatar.y + v.y };
      if (walk.has(ptKey(n))) out.push(n);
    });
    return out;
  }, [w, cov]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'r' || e.key === 'R') {
        dispatch({ kind: 'reset' });
        return;
      }
      const dir = KEY_DIR[e.key];
      if (dir) {
        e.preventDefault();
        if (state.world.phase === 'playing') dispatch({ kind: 'action', action: { t: 'move', dir } });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state.world.phase]);

  useEffect(
    () => () => {
      (Object.keys(rotateTimers.current) as LampId[]).forEach((id) => {
        if (rotateTimers.current[id] !== null) window.clearTimeout(rotateTimers.current[id]);
      });
      if (hintTimer.current !== null) window.clearTimeout(hintTimer.current);
    },
    [],
  );

  const flashHint = (text: string) => {
    setClickHint(text);
    if (hintTimer.current !== null) window.clearTimeout(hintTimer.current);
    hintTimer.current = window.setTimeout(() => setClickHint(null), 2200);
  };

  const move = (dir: Dir4) => {
    if (w.phase !== 'playing') return;
    dispatch({ kind: 'action', action: { t: 'move', dir } });
  };

  const rotateLamp = (id: LampId, dir: number) => {
    if (w.phase !== 'playing' || w.lamps[id].pending !== null || w.lamps[id].aim === dir) return;
    dispatch({ kind: 'action', action: { t: 'turnStart', lamp: id, dir } });
    if (rotateTimers.current[id] !== null) window.clearTimeout(rotateTimers.current[id]);
    rotateTimers.current[id] = window.setTimeout(() => {
      dispatch({ kind: 'action', action: { t: 'turnCommit', lamp: id } });
      rotateTimers.current[id] = null;
    }, ROTATE_MS);
  };

  const reset = () => {
    (Object.keys(rotateTimers.current) as LampId[]).forEach((id) => {
      if (rotateTimers.current[id] !== null) window.clearTimeout(rotateTimers.current[id]);
      rotateTimers.current[id] = null;
    });
    dispatch({ kind: 'reset' });
  };

  const onCellClick = (p: Pt) => {
    if (p.x === w.avatar.x && p.y === w.avatar.y) return;
    const dx = p.x - w.avatar.x;
    const dy = p.y - w.avatar.y;
    if (Math.abs(dx) + Math.abs(dy) !== 1) {
      flashHint('分身每步只能走到上下左右相邻的地格；也可以用方向键。');
      return;
    }
    const dir: Dir4 = dx === 1 ? 'R' : dx === -1 ? 'L' : dy === 1 ? 'D' : 'U';
    move(dir);
  };

  const scrollToCompare = () => compareRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const goodLast = GOOD_FRAMES[GOOD_FRAMES.length - 1].world;
  const badLast = BAD_FRAMES[BAD_FRAMES.length - 1].world;
  const sameFinal = projectionFingerprint(goodLast) === projectionFingerprint(badLast);

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">
            <GitCompareArrows size={22} />
          </div>
          <div>
            <h1>影桥 · 双灯序换</h1>
            <p>移动两盏可轮换的斜灯，用桥墩的阴影在断层上搭出可走的影桥</p>
          </div>
        </div>
        <div className="topbar-actions">
          <button className="btn btn-primary" onClick={scrollToCompare}>
            <GitCompareArrows size={16} /> 双序对照回放
          </button>
          <button className="btn btn-ghost" onClick={reset}>
            <RotateCcw size={16} /> 重新开局
          </button>
        </div>
      </header>

      {/* 实时状态条 */}
      <div className="stat-strip">
        <Chip icon={<Timer size={14} />} label="节拍" value={`第 ${w.tick} 拍`} />
        <Chip
          icon={connected ? <Link2 size={14} /> : <Unlink size={14} />}
          label="两真实承重点"
          value={connected ? 'A ↔ B 已连通' : '尚未连通'}
          tone={connected ? 'good' : 'bad'}
        />
        <Chip
          icon={<MapPin size={14} />}
          label="当前路线首缺"
          value={gap ? `(${gap.x},${gap.y})` : '全程可走'}
          tone={gap ? 'info' : 'good'}
        />
        <Chip
          icon={<AlertTriangle size={14} />}
          label="第一断开承重格"
          value={w.breakCell ? `(${w.breakCell.x},${w.breakCell.y})` : '暂无'}
          tone={w.breakCell ? 'bad' : 'muted'}
        />
        <Chip icon={<Sparkles size={14} />} label="灯甲 / 灯乙" value={`${PATTERNS.jia[w.lamps.jia.aim].glyph} / ${PATTERNS.yi[w.lamps.yi.aim].glyph}`} />
      </div>

      <main className="main-grid">
        <section className="board-card">
          <div className="board-card-head">
            <h2><Footprints size={17} /> 实时棋局 · 分身</h2>
            <span className={`phase-pill phase-${w.phase}`}>
              {w.phase === 'won' ? <><Trophy size={13} /> 已上岸</> : w.phase === 'fallen' ? <><AlertTriangle size={13} /> 承重断裂</> : '进行中'}
            </span>
          </div>
          <div className="board-wrap">
            <Board world={w} reachable={reachable} onCellClick={onCellClick} onLampClick={(id) => rotateLamp(id, (w.lamps[id].aim + 1) % 4)} />
            {w.phase === 'won' && (
              <div className="win-overlay">
                <div className="win-card">
                  <div className="win-icon"><Trophy size={34} /></div>
                  <h3>影桥走成，分身已踏上对岸</h3>
                  <p>关卡以实际走上右岸承重点 B=(8,3) 为准。</p>
                  <div className="win-actions">
                    <button className="btn btn-primary" onClick={reset}><RotateCcw size={16} /> 再玩一次</button>
                    <button className="btn btn-ghost" onClick={scrollToCompare}><GitCompareArrows size={16} /> 看双序对照</button>
                  </div>
                </div>
              </div>
            )}
            {w.phase === 'fallen' && (
              <div className="fall-toast">
                <AlertTriangle size={18} />
                <div>
                  <strong>第一处断开的承重格 ({w.breakCell?.x},{w.breakCell?.y})</strong>
                  <span>换光后该格缺照，承重立即失效；分身留在原地，没有瞬移到对岸。</span>
                </div>
                <button className="btn btn-danger" onClick={reset}><RotateCcw size={15} /> 重试</button>
              </div>
            )}
          </div>
          <div className="board-notice">
            <span className="notice-dot" />
            <p>{clickHint ?? w.notice}</p>
          </div>
          <div className="legend-row">
            <LegendSwatch className="lg-bank" label="真实岸地 / 承重点 A·B" />
            <LegendSwatch className="lg-shadow-ready" label="满两拍 · 可承重影格" />
            <LegendSwatch className="lg-shadow-settle" label="仅 1 拍 · 虚影" />
            <LegendSwatch className="lg-break" label="第一断开格" />
            <LegendSwatch className="lg-jia" label="灯甲影源" />
            <LegendSwatch className="lg-yi" label="灯乙影源" />
          </div>
        </section>

        <aside className="side-col">
          <section className="panel">
            <h2><Keyboard size={16} /> 分身移动</h2>
            <div className="move-row">
              <div className="dpad">
                <span />
                <button className="dbtn" onClick={() => move('U')} aria-label="向上"><ArrowRight size={18} style={{ transform: 'rotate(-90deg)' }} /></button>
                <span />
                <button className="dbtn" onClick={() => move('L')} aria-label="向左"><ArrowRight size={18} style={{ transform: 'rotate(180deg)' }} /></button>
                <span className="dpad-center" aria-hidden>影</span>
                <button className="dbtn" onClick={() => move('R')} aria-label="向右"><ArrowRight size={18} /></button>
                <span />
                <button className="dbtn" onClick={() => move('D')} aria-label="向下"><ArrowRight size={18} style={{ transform: 'rotate(90deg)' }} /></button>
                <span />
              </div>
              <div className="move-help">
                <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> 或方向键逐步移动</p>
                <p><MousePointerClick size={14} /> 点击相邻亮框格也可迈步</p>
                <p><kbd>R</kbd> 重新开局</p>
                <p className="muted">每一步都按当前连通性重新判定。</p>
              </div>
            </div>
          </section>

          <section className="panel">
            <h2><Lightbulb size={16} /> 两盏可轮换斜灯</h2>
            {(['jia', 'yi'] as LampId[]).map((id) => {
              const rt = w.lamps[id];
              const activeDir = rt.pending ?? rt.aim;
              return (
                <div className="lamp-panel" key={id} style={{ ['--lamp' as string]: LAMP_COLOR[id] }}>
                  <div className="lamp-panel-head">
                    <span className="lamp-dot" style={{ background: LAMP_COLOR[id], boxShadow: `0 0 10px ${LAMP_COLOR[id]}` }} />
                    <strong>{LAMP_NAME[id]}</strong>
                    {rt.pending !== null ? (
                      <span className="lamp-state pending">转动中 · 沿用旧照向</span>
                    ) : (
                      <span className="lamp-state">当前 {PATTERNS[id][rt.aim].glyph} {PATTERNS[id][rt.aim].label.split(' · ')[0]}</span>
                    )}
                  </div>
                  <div className="dir-grid">
                    {PATTERNS[id].map((p) => {
                      const isActive = activeDir === p.dir;
                      const isAim = rt.aim === p.dir;
                      return (
                        <button
                          key={p.dir}
                          className={`dir-btn ${isActive ? 'active' : ''} ${isAim ? 'committed' : ''}`}
                          onClick={() => rotateLamp(id, p.dir)}
                          disabled={w.phase !== 'playing' || rt.pending !== null}
                          title={p.label}
                        >
                          <span className="dir-glyph">{p.glyph}</span>
                          <span className="dir-name">{p.label.split(' · ')[0]}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
            <p className="panel-tip">也可以直接点击棋盘上的灯架轮换方向。换光动画约 0.8 秒，期间投影保持上一拍照向。</p>
          </section>

          <section className="panel rules-panel">
            <h2><ShieldCheck size={16} /> 承重与通关规则</h2>
            <ol className="rules-list">
              <li><b>双锚相连：</b>可走区域必须 4-连通左岸承重点 <i>A=(2,3)</i> 与右岸承重点 <i>B=(8,3)</i>。</li>
              <li><b>遮满两步才承重：</b>影格上的两颗点表示连续受影拍数，满 2 拍（两点全亮）才是可踩的实影；只遮 1 拍的虚影会塌。</li>
              <li><b>换光即失效：</b>灯转动时仍用上一拍照向；换光提交的一瞬，中间缺照的格立刻失去承重，不必再等两拍。</li>
              <li><b>随步更新：</b>分身已在桥上时，每步/每次换光都重算连通；脚下断裂就停在原地，不会瞬移到对岸。</li>
              <li><b>实际上岸为准：</b>只有分身真正迈步踏上右岸 B，关卡才算通过；终态投影相同不代表两种次序都能过。</li>
            </ol>
          </section>

          <section className="panel log-panel">
            <h2><Footprints size={16} /> 事件记录</h2>
            <ul className="log-list">
              {state.log.map((l) => (
                <li key={l.id} className={`log-line tone-${l.tone}`}>
                  <span className="log-mark" />
                  <span>{l.text}</span>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </main>

      <section className="compare-section" id="compare" ref={compareRef}>
        <div className="compare-head">
          <div>
            <h2><GitCompareArrows size={20} /> 双序对照回放：终态投影一样，次序不同</h2>
            <p>两套回放使用完全相同的终态灯向（灯甲=向三、灯乙=向三）与相同的 7 格终态投影；区别只在移动两盏灯的先后，以及分身踏进中格 M 的时机。</p>
          </div>
          <div className={`parity-badge ${sameFinal ? 'ok' : 'no'}`}>
            {sameFinal ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
            <div>
              <strong>终态投影一致</strong>
              <span>指纹 {projectionFingerprint(goodLast).split('|').length} 格 · 灯向相同</span>
            </div>
          </div>
        </div>

        <div className="final-mini-row">
          <div className="mini-card">
            <ProjectionMini world={goodLast} />
            <div><strong>走法一终态</strong><span>先移乙灯接管 M → 再移甲灯</span></div>
          </div>
          <ArrowRight size={20} className="mini-arrow" />
          <div className="mini-card">
            <ProjectionMini world={badLast} />
            <div><strong>走法二终态</strong><span>先移甲灯撤 M → 再移乙灯补影（已断）</span></div>
          </div>
          <div className="mini-note">
            <AlertTriangle size={16} />
            <p>走法二在第 <b>{BAD_BREAK_FRAME}</b> 帧出现<b>第一处断开的承重格 M=(5,2)</b>；即使第 8 帧补齐了与走法一相同的投影，分身也已停在断点坠落 —— 请逐帧拖动回放比较。</p>
          </div>
        </div>

        <div className="replay-grid">
          <ReplayCard
            frames={GOOD_FRAMES}
            tone="good"
            title="走法一 · 先乙后甲（连通成功）"
            subtitle="乙灯先换光接管中格与右半，分身走到 M 后甲灯才撤旧影，承重无缝交接。"
            startIndex={0}
            startPlaying
          />
          <ReplayCard
            frames={BAD_FRAMES}
            tone="bad"
            title="走法二 · 先甲后乙（第 6 帧断桥）"
            subtitle="分身先踏上 M，甲灯随即换光撤掉 M 的唯一旧影，乙灯尚未移动。"
            startIndex={BAD_BREAK_FRAME}
            breakFrame={BAD_BREAK_FRAME}
          />
        </div>
      </section>

      <footer className="footer">
        <p>《影桥》交互原型 · 确定性网格引擎（两步凝影 / 旧照向快照 / 逐拍连通）· 回放脚本与实时棋局共用同一套规则</p>
      </footer>
    </div>
  );
}

function Chip({ icon, label, value, tone = 'default' }: { icon: ReactNode; label: string; value: string; tone?: string }) {
  return (
    <div className={`chip chip-${tone}`}>
      <span className="chip-icon">{icon}</span>
      <span className="chip-text">
        <small>{label}</small>
        <strong>{value}</strong>
      </span>
    </div>
  );
}

function LegendSwatch({ className, label }: { className: string; label: string }) {
  return (
    <span className="legend-item">
      <i className={`legend-swatch ${className}`} />
      {label}
    </span>
  );
}
