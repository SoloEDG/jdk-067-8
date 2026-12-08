import { useId, useRef, type MouseEvent as ReactMouseEvent } from 'react';
import {
  CELL,
  COLS,
  ROWS,
  PIER,
  ANCHOR_L,
  ANCHOR_R,
  ROUTE,
  LAMP_POS,
  LAMP_COLOR,
  PATTERNS,
  coverage,
  bearingKeys,
  walkableKeys,
  ptKey,
  type World,
  type Pt,
  type LampId,
} from './engine';

const W = COLS * CELL;
const H = ROWS * CELL;
const cx = (p: Pt) => p.x * CELL + CELL / 2;
const cy = (p: Pt) => p.y * CELL + CELL / 2;

export interface BoardProps {
  world: World;
  marker?: Pt | null;
  reachable?: Pt[];
  onCellClick?: (p: Pt) => void;
  onLampClick?: (id: LampId) => void;
  compact?: boolean;
  className?: string;
}

/** 终态投影迷你图（用于“终态投影一样”对照）。 */
export function ProjectionMini({ world, cell = 12, label }: { world: World; cell?: number; label?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const cov = coverage(world);
  const bear = bearingKeys(world);
  const w = COLS * cell;
  const h = ROWS * cell;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} className="sb-mini" role="img" aria-label={label ?? '投影迷你图'}>
      <rect width={w} height={h} rx={6} fill="#0d0a1c" />
      <rect x={0} y={0} width={2 * cell} height={h} fill="#34304d" />
      <rect x={8 * cell} y={0} width={3 * cell} height={h} fill="#34304d" />
      <rect x={PIER.x * cell + 1} y={PIER.y * cell + 1} width={cell - 2} height={cell - 2} rx={2} fill="#6f6890" />
      {[...cov.cells.values()].map((p) => {
        const k = ptKey(p);
        const ready = bear.has(k);
        return (
          <rect
            key={k}
            x={p.x * cell + 1.5}
            y={p.y * cell + 1.5}
            width={cell - 3}
            height={cell - 3}
            rx={2.5}
            fill={ready ? '#8b7cf6' : '#4c4470'}
            stroke={p.x === 5 && p.y === 2 ? '#ff5d73' : 'none'}
            strokeWidth={1.4}
          />
        );
      })}
      <circle cx={ANCHOR_L.x * cell + cell / 2} cy={ANCHOR_L.y * cell + cell / 2} r={2.6} fill="#7ef0c8" />
      <circle cx={ANCHOR_R.x * cell + cell / 2} cy={ANCHOR_R.y * cell + cell / 2} r={2.6} fill="#ffd479" />
      <circle cx={5 * cell + cell / 2} cy={2 * cell + cell / 2} r={cell * 0.42} fill="none" stroke="#ff5d73" strokeWidth={1.2} strokeDasharray="2 2" />
    </svg>
  );
}

export function Board({ world, marker, reachable, onCellClick, onLampClick, compact, className }: BoardProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const svgRef = useRef<SVGSVGElement | null>(null);
  const cov = coverage(world);
  const bear = bearingKeys(world);
  const walk = walkableKeys(world);
  const breakCell = marker ?? world.breakCell ?? null;
  const fallen = world.phase === 'fallen';

  const handleSvgClick = (e: ReactMouseEvent<SVGSVGElement>) => {
    if (!onCellClick || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * W;
    const y = ((e.clientY - rect.top) / rect.height) * H;
    const p = { x: Math.floor(x / CELL), y: Math.floor(y / CELL) };
    if (p.x >= 0 && p.x < COLS && p.y >= 0 && p.y < ROWS) onCellClick(p);
  };

  // 路线连通边
  const edges = ROUTE.slice(0, -1).map((a, i) => ({ a, b: ROUTE[i + 1], ok: walk.has(ptKey(a)) && walk.has(ptKey(ROUTE[i + 1])) }));

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${W} ${H}`}
      className={`sb-board ${className ?? ''}`}
      role="img"
      aria-label="影桥棋盘"
      preserveAspectRatio="xMidYMid meet"
      onClick={onCellClick ? handleSvgClick : undefined}
    >
      <defs>
        <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#120e26" />
          <stop offset="100%" stopColor="#0a0816" />
        </linearGradient>
        <linearGradient id={`${uid}-bank`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#453f63" />
          <stop offset="100%" stopColor="#2c2745" />
        </linearGradient>
        <linearGradient id={`${uid}-chasm`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#080611" />
          <stop offset="55%" stopColor="#100c22" />
          <stop offset="100%" stopColor="#070510" />
        </linearGradient>
        <linearGradient id={`${uid}-pier`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#575073" />
          <stop offset="45%" stopColor="#8b84ab" />
          <stop offset="100%" stopColor="#4a4466" />
        </linearGradient>
        <radialGradient id={`${uid}-shadow`} cx="50%" cy="42%" r="75%">
          <stop offset="0%" stopColor="#9d8cff" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#5b4bb0" stopOpacity="0.5" />
        </radialGradient>
        <radialGradient id={`${uid}-avatar`} cx="50%" cy="35%" r="80%">
          <stop offset="0%" stopColor="#f2fbff" />
          <stop offset="100%" stopColor="#8fd6ef" />
        </radialGradient>
        <radialGradient id={`${uid}-glow-jia`}>
          <stop offset="0%" stopColor="#ffd9a0" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#ffb454" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${uid}-glow-yi`}>
          <stop offset="0%" stopColor="#c9f6ff" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#5fd4e8" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* 底与断层 */}
      <rect x={0} y={0} width={W} height={H} fill={`url(#${uid}-bg)`} rx={14} />
      <rect x={3 * CELL} y={0} width={5 * CELL} height={H} fill={`url(#${uid}-chasm)`} />
      {/* 断层雾带 */}
      {[70, 190, 330, 400].map((y, i) => (
        <ellipse key={y} cx={W / 2} cy={y} rx={150 + (i % 2) * 40} ry={16} fill="#6d5fc0" opacity={0.05 + (i % 2) * 0.02} />
      ))}
      {/* 断层锯齿边缘 */}
      <path d={`M ${3 * CELL} 0 L ${3 * CELL - 6} 28 L ${3 * CELL + 4} 56 L ${3 * CELL - 6} 92 L ${3 * CELL + 4} 128 L ${3 * CELL - 6} 168 L ${3 * CELL + 4} 204 L ${3 * CELL - 6} 244 L ${3 * CELL + 4} 280 L ${3 * CELL - 6} 320 L ${3 * CELL + 4} 356 L ${3 * CELL - 6} 396 L ${3 * CELL + 4} 448 L ${3 * CELL} 448 Z`} fill="#211c38" />
      <path d={`M ${8 * CELL} 0 L ${8 * CELL + 6} 28 L ${8 * CELL - 4} 56 L ${8 * CELL + 6} 92 L ${8 * CELL - 4} 128 L ${8 * CELL + 6} 168 L ${8 * CELL - 4} 204 L ${8 * CELL + 6} 244 L ${8 * CELL - 4} 280 L ${8 * CELL + 6} 320 L ${8 * CELL - 4} 356 L ${8 * CELL + 6} 396 L ${8 * CELL - 4} 448 L ${8 * CELL} 448 Z`} fill="#211c38" />

      {/* 两岸 */}
      <rect x={0} y={0} width={2 * CELL + 2} height={H} fill={`url(#${uid}-bank)`} />
      <rect x={8 * CELL - 2} y={0} width={3 * CELL + 2} height={H} fill={`url(#${uid}-bank)`} />
      {[0, 1, 2].map((i) => (
        <line key={`vl${i}`} x1={(i + 1) * CELL} y1={0} x2={(i + 1) * CELL} y2={H} stroke="#ffffff" strokeOpacity={0.05} />
      ))}
      {[8, 9, 10].map((i) => (
        <line key={`vr${i}`} x1={i * CELL} y1={0} x2={i * CELL} y2={H} stroke="#ffffff" strokeOpacity={0.05} />
      ))}
      {Array.from({ length: ROWS + 1 }, (_, y) => (
        <line key={`h${y}`} x1={0} y1={y * CELL} x2={W} y2={y * CELL} stroke="#ffffff" strokeOpacity={0.045} />
      ))}
      {/* 岸石点缀 */}
      {[
        { x: 0.6, y: 1.2, r: 7 },
        { x: 1.5, y: 6.2, r: 9 },
        { x: 0.7, y: 4.6, r: 5 },
        { x: 9.4, y: 0.8, r: 8 },
        { x: 10.3, y: 4.2, r: 6 },
        { x: 9.2, y: 6.3, r: 9 },
      ].map((s, i) => (
        <ellipse key={`rock${i}`} cx={s.x * CELL} cy={s.y * CELL} rx={s.r} ry={s.r * 0.7} fill="#241f3c" stroke="#56507a" strokeOpacity={0.5} />
      ))}

      {/* 规划路线虚线 */}
      <polyline
        points={ROUTE.map((p) => `${cx(p)},${cy(p)}`).join(' ')}
        fill="none"
        stroke="#cfc6ff"
        strokeOpacity={0.22}
        strokeWidth={2}
        strokeDasharray="3 7"
        strokeLinecap="round"
      />

      {/* 连通边（影桥骨架） */}
      {edges.map((e, i) =>
        e.ok ? (
          <line
            key={`edge${i}`}
            x1={cx(e.a)}
            y1={cy(e.a)}
            x2={cx(e.b)}
            y2={cy(e.b)}
            stroke="#8ef0d2"
            strokeWidth={5}
            strokeOpacity={0.5}
            strokeLinecap="round"
            className="sb-edge-glow"
          />
        ) : null,
      )}

      {/* 桥墩 */}
      <g>
        <ellipse cx={cx(PIER)} cy={cy(PIER) + 30} rx={26} ry={8} fill="#000" opacity={0.4} />
        <rect x={cx(PIER) - 22} y={cy(PIER) + 22} width={44} height={10} rx={4} fill="#4a4466" stroke="#7d75a0" strokeWidth={1.5} />
        <rect x={cx(PIER) - 15} y={cy(PIER) - 26} width={30} height={52} rx={6} fill={`url(#${uid}-pier)`} stroke="#9a93bd" strokeWidth={1.5} />
        <rect x={cx(PIER) - 21} y={cy(PIER) - 34} width={42} height={12} rx={4} fill="#77709a" stroke="#a79fc9" strokeWidth={1.5} />
        <path d={`M ${cx(PIER) - 6} ${cy(PIER) - 18} l 5 14 l -4 10`} fill="none" stroke="#3c3658" strokeWidth={1.6} opacity={0.8} />
        {!compact && (
          <text x={cx(PIER)} y={cy(PIER) + 4} textAnchor="middle" fontSize={15} fontWeight={700} fill="#e6e0ff" opacity={0.85}>
            墩
          </text>
        )}
      </g>

      {/* 影格 */}
      {[...cov.cells.values()].map((p) => {
        const k = ptKey(p);
        const ready = bear.has(k);
        const age = world.age[k] ?? 0;
        const isBreak = breakCell && samePtLocal(p, breakCell);
        return (
          <g key={`shadow-${k}`}>
            <rect
              x={p.x * CELL + 4}
              y={p.y * CELL + 4}
              width={CELL - 8}
              height={CELL - 8}
              rx={13}
              fill={ready ? `url(#${uid}-shadow)` : 'rgba(124,108,220,0.16)'}
              stroke={isBreak ? '#ff5d73' : ready ? '#b3a6ff' : 'rgba(179,166,255,0.5)'}
              strokeWidth={isBreak ? 3 : ready ? 2 : 1.4}
              strokeDasharray={ready ? undefined : '5 4'}
              className={ready ? 'sb-shadow-ready' : 'sb-shadow-settling'}
            />
            {/* 光源归属点 */}
            {(cov.sources.get(k) ?? []).map((id) => (
              <circle key={id} cx={p.x * CELL + 13} cy={p.y * CELL + 13} r={4} fill={LAMP_COLOR[id]} stroke="#141026" strokeWidth={1.4} />
            ))}
            {(cov.sources.get(k) ?? []).length > 1 && (
              <circle cx={p.x * CELL + CELL - 13} cy={p.y * CELL + 13} r={4} fill={LAMP_COLOR[(cov.sources.get(k) ?? [])[1]]} stroke="#141026" strokeWidth={1.4} />
            )}
            {/* 凝影拍数两点 */}
            <circle cx={p.x * CELL + CELL / 2 - 7} cy={p.y * CELL + CELL - 12} r={3.2} fill={age >= 1 ? '#efeaff' : 'rgba(255,255,255,0.16)'} />
            <circle cx={p.x * CELL + CELL / 2 + 7} cy={p.y * CELL + CELL - 12} r={3.2} fill={age >= 2 ? '#efeaff' : 'rgba(255,255,255,0.16)'} />
          </g>
        );
      })}

      {/* 可点击目标提示 */}
      {(reachable ?? []).map((p) => (
        <rect
          key={`reach-${ptKey(p)}`}
          x={p.x * CELL + 6}
          y={p.y * CELL + 6}
          width={CELL - 12}
          height={CELL - 12}
          rx={12}
          fill="rgba(142,240,210,0.10)"
          stroke="#8ef0d2"
          strokeWidth={2}
          strokeDasharray="6 5"
          className="sb-reach"
        />
      ))}

      {/* 真实承重点 */}
      {[
        { p: ANCHOR_L, color: '#7ef0c8', letter: 'A', name: '左承重点' },
        { p: ANCHOR_R, color: '#ffd479', letter: 'B', name: '右承重点' },
      ].map((a) => (
        <g key={a.letter}>
          <circle cx={cx(a.p)} cy={cy(a.p)} r={22} fill="none" stroke={a.color} strokeWidth={2} opacity={0.85} className="sb-anchor-ring" />
          <circle cx={cx(a.p)} cy={cy(a.p)} r={15} fill="#1d1936" stroke={a.color} strokeWidth={2.2} />
          <text x={cx(a.p)} y={cy(a.p) + 5.5} textAnchor="middle" fontSize={15} fontWeight={800} fill={a.color}>
            {a.letter}
          </text>
          {!compact && (
            <text x={cx(a.p)} y={cy(a.p) + 34} textAnchor="middle" fontSize={11} fontWeight={600} fill={a.color} opacity={0.95}>
              {a.name}
            </text>
          )}
        </g>
      ))}

      {/* 第一处断开的承重格标记 */}
      {breakCell && (
        <g pointerEvents="none">
          <rect
            x={breakCell.x * CELL + 3}
            y={breakCell.y * CELL + 3}
            width={CELL - 6}
            height={CELL - 6}
            rx={14}
            fill="rgba(255,93,115,0.12)"
            stroke="#ff5d73"
            strokeWidth={3}
            className="sb-break-tile"
          />
          <circle cx={cx(breakCell)} cy={cy(breakCell)} r={21} fill="rgba(255,93,115,0.16)" stroke="#ff5d73" strokeWidth={2.5} className="sb-break-ring" />
          <path d={`M ${cx(breakCell)} ${cy(breakCell) - 12} L ${cx(breakCell) + 12} ${cy(breakCell) + 10} L ${cx(breakCell) - 12} ${cy(breakCell) + 10} Z`} fill="#ff5d73" stroke="#3a0d18" strokeWidth={1.2} />
          <text x={cx(breakCell)} y={cy(breakCell) + 7} textAnchor="middle" fontSize={15} fontWeight={900} fill="#2a0710">
            !
          </text>
          {!compact && (
            <g>
              <line
                x1={cx(breakCell)}
                y1={cy(breakCell) - 22}
                x2={cx(breakCell)}
                y2={cy(breakCell) - 40}
                stroke="#ff5d73"
                strokeWidth={1.6}
                strokeDasharray="3 3"
              />
              <rect x={cx(breakCell) - 92} y={cy(breakCell) - 66} width={184} height={26} rx={13} fill="#3a0d18" stroke="#ff5d73" strokeWidth={1.4} />
              <text x={cx(breakCell)} y={cy(breakCell) - 48.5} textAnchor="middle" fontSize={12.5} fontWeight={700} fill="#ffd7de">
                第一处断开的承重格
              </text>
            </g>
          )}
        </g>
      )}

      {/* 两盏斜灯 + 光锥 */}
      {(['jia', 'yi'] as LampId[]).map((id) => {
        const pos = LAMP_POS[id];
        const lx = cx(pos);
        const ly = cy(pos);
        const color = LAMP_COLOR[id];
        const rt = world.lamps[id];
        const shownDir = rt.pending ?? rt.aim;
        const angle = PATTERNS[id][shownDir].head;
        const hx = lx;
        const hy = ly - 12;
        const tx = cx(PIER);
        const ty = cy(PIER) - 12;
        const dx = tx - hx;
        const dy = ty - hy;
        const len = Math.hypot(dx, dy) || 1;
        const px = -dy / len;
        const py = dx / len;
        return (
          <g key={`lamp-${id}`}>
            <polygon
              points={`${hx},${hy} ${tx + px * 26},${ty + py * 26} ${tx - px * 26},${ty - py * 26}`}
              fill={color}
              opacity={0.08}
            />
            <polygon
              points={`${hx},${hy} ${tx + px * 11},${ty + py * 11} ${tx - px * 11},${ty - py * 11}`}
              fill={color}
              opacity={0.13}
            />
            <line x1={hx} y1={hy} x2={tx} y2={ty} stroke={color} strokeOpacity={0.22} strokeWidth={1.2} />
            <ellipse cx={lx} cy={ly + 26} rx={17} ry={6} fill="#19152e" stroke="#4c456e" strokeWidth={1.2} />
            <line x1={lx} y1={ly + 24} x2={lx} y2={hy + 6} stroke="#6f6890" strokeWidth={5} strokeLinecap="round" />
            <circle cx={hx} cy={hy} r={22} fill={`url(#${uid}-glow-${id})`} className="sb-lamp-glow" />
            <rect x={hx - 9} y={hy - 10} width={18} height={20} rx={6} fill="#17132b" stroke={color} strokeWidth={2} />
            <circle cx={hx} cy={hy} r={4.6} fill={color} className="sb-lamp-flame" />
            <g
              style={{
                transform: `rotate(${angle}deg)`,
                transformOrigin: `${hx}px ${hy}px`,
                transformBox: 'view-box',
                transition: 'transform 760ms cubic-bezier(.45,0,.2,1)',
              }}
            >
              <line x1={hx} y1={hy} x2={hx + 21} y2={hy} stroke={color} strokeWidth={3.2} strokeLinecap="round" />
              <path d={`M ${hx + 21} ${hy} l -8 -4.5 v 9 z`} fill={color} />
            </g>
            {rt.pending !== null && !compact && (
              <g>
                <text x={lx} y={ly - 32} textAnchor="middle" fontSize={10.5} fontWeight={700} fill="#ffe3b3">
                  转动中 · 沿用旧照向
                </text>
                <circle cx={lx - 52} cy={ly - 36} r={5} fill="none" stroke="#ffe3b3" strokeWidth={1.6} strokeDasharray="3 3" className="sb-spin" />
              </g>
            )}
            {onLampClick && (
              <circle
                cx={hx}
                cy={hy}
                r={30}
                fill="transparent"
                style={{ cursor: 'pointer' }}
                onClick={(e) => {
                  e.stopPropagation();
                  onLampClick(id);
                }}
              >
                <title>{`轮换${id === 'jia' ? '灯甲' : '灯乙'}方向`}</title>
              </circle>
            )}
          </g>
        );
      })}

      {/* 分身 */}
      <g
        className={`sb-avatar ${fallen ? 'is-fallen' : ''}`}
        style={{
          transform: `translate(${cx(world.avatar)}px, ${cy(world.avatar)}px)`,
          transition: 'transform 240ms cubic-bezier(.3,.9,.3,1)',
        }}
      >
        <ellipse cx={0} cy={15} rx={13} ry={4.5} fill="rgba(0,0,0,0.45)" />
        <circle cx={0} cy={-4} r={20} fill="#8ff0ff" opacity={0.16} className="sb-avatar-halo" />
        <path
          d="M0,-17 C9,-17 13,-9 12,2 L15,15 L-15,15 L-12,2 C-13,-9 -9,-17 0,-17 Z"
          fill={`url(#${uid}-avatar)`}
          stroke="#d6f6ff"
          strokeWidth={1.5}
        />
        <circle cx={0} cy={-9} r={7.6} fill="#10182e" stroke="#bfefff" strokeWidth={1.4} />
        <circle cx={-2.6} cy={-9.4} r={1.3} fill="#bdf3ff" />
        <circle cx={2.6} cy={-9.4} r={1.3} fill="#bdf3ff" />
      </g>

      {/* 点击由 <svg> 统一按坐标换算到地格；灯架热区已 stopPropagation */}
    </svg>
  );
}

function samePtLocal(a: Pt, b: Pt): boolean {
  return a.x === b.x && a.y === b.y;
}
