import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  ChevronLeft,
  ChevronRight,
  SkipBack,
  SkipForward,
  AlertTriangle,
  CheckCircle2,
  Crosshair,
} from 'lucide-react';
import { Board } from './Board';
import type { Frame } from './engine';

interface ReplayCardProps {
  frames: Frame[];
  title: string;
  subtitle: string;
  tone: 'good' | 'bad';
  startIndex?: number;
  startPlaying?: boolean;
  breakFrame?: number | null;
}

export function ReplayCard({ frames, title, subtitle, tone, startIndex = 0, startPlaying = false, breakFrame = null }: ReplayCardProps) {
  const last = frames.length - 1;
  const [idx, setIdx] = useState(Math.min(startIndex, last));
  const [playing, setPlaying] = useState(startPlaying);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    if (!playing) return;
    timer.current = window.setInterval(() => {
      setIdx((i) => {
        if (i >= last) {
          setPlaying(false);
          return i;
        }
        return i + 1;
      });
    }, 950);
    return () => {
      if (timer.current !== null) window.clearInterval(timer.current);
    };
  }, [playing, last]);

  const frame = frames[idx];
  const isBreakFrame = frame.event?.kind === 'break';
  const atBreak = breakFrame !== null && idx === breakFrame;

  const seek = (i: number) => {
    setPlaying(false);
    setIdx(Math.max(0, Math.min(last, i)));
  };
  const togglePlay = () => {
    if (playing) {
      setPlaying(false);
    } else {
      if (idx >= last) setIdx(0);
      setPlaying(true);
    }
  };

  const chips = useMemo(() => frames.map((f) => f.index), [frames]);

  return (
    <section className={`replay-card tone-${tone}`}>
      <header className="replay-head">
        <div className="replay-title-wrap">
          <h3>{title}</h3>
          <p>{subtitle}</p>
        </div>
        <span className={`outcome-badge ${tone}`}>
          {tone === 'good' ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
          {tone === 'good' ? '实际走上对岸' : '第一断点 M'}
        </span>
      </header>

      <div className="replay-board-wrap">
        <Board world={frame.world} compact />
        {isBreakFrame && (
          <div className="frame-flash bad">
            <AlertTriangle size={15} /> 第 {frame.index} 步：第一处断开的承重格
          </div>
        )}
        {frame.event?.kind === 'win' && (
          <div className="frame-flash good">
            <CheckCircle2 size={15} /> 第 {frame.index} 步：分身踏上右岸
          </div>
        )}
      </div>

      <div className={`frame-caption ${isBreakFrame ? 'is-break' : frame.event?.kind === 'win' ? 'is-win' : ''}`}>
        <div className="frame-title">
          <span className="frame-index">帧 {idx}/{last}</span>
          <strong>{frame.title}</strong>
        </div>
        <p>{frame.detail}</p>
        {frame.event && frame.event.kind !== 'note' && (
          <div className={`frame-event event-${frame.event.kind}`}>
            {frame.event.kind === 'break' && <AlertTriangle size={14} />}
            {frame.event.kind === 'win' && <CheckCircle2 size={14} />}
            {frame.event.kind === 'blocked' && <AlertTriangle size={14} />}
            <span>{frame.event.text}</span>
          </div>
        )}
      </div>

      <div className="transport">
        <button className="tbtn" onClick={() => seek(0)} title="回到开头" aria-label="回到开头">
          <SkipBack size={16} />
        </button>
        <button className="tbtn" onClick={() => seek(idx - 1)} disabled={idx === 0} title="上一步" aria-label="上一步">
          <ChevronLeft size={18} />
        </button>
        <button className="tbtn tbtn-play" onClick={togglePlay} title={playing ? '暂停' : '播放'} aria-label={playing ? '暂停' : '播放'}>
          {playing ? <Pause size={18} /> : <Play size={18} />}
        </button>
        <button className="tbtn" onClick={() => seek(idx + 1)} disabled={idx === last} title="下一步" aria-label="下一步">
          <ChevronRight size={18} />
        </button>
        <button className="tbtn" onClick={() => seek(last)} title="跳到末帧" aria-label="跳到末帧">
          <SkipForward size={16} />
        </button>
        {breakFrame !== null && (
          <button className="tbtn tbtn-break" onClick={() => seek(breakFrame)} title="定位第一断点">
            <Crosshair size={15} /> 断点
          </button>
        )}
        <input
          className="step-slider"
          type="range"
          min={0}
          max={last}
          value={idx}
          onChange={(e) => seek(Number(e.target.value))}
          aria-label="回放步进"
        />
      </div>

      <div className="frame-chips">
        {chips.map((i) => {
          const f = frames[i];
          const cls = [
            'chip',
            f.kind === 'init' ? 'chip-init' : '',
            f.kind === 'move' ? 'chip-move' : '',
            f.kind === 'turning' ? 'chip-turning' : '',
            f.kind === 'committed' ? 'chip-committed' : '',
            f.event?.kind === 'break' ? 'chip-break' : '',
            f.event?.kind === 'win' ? 'chip-win' : '',
            i === idx ? 'chip-active' : '',
          ].join(' ');
          return (
            <button key={i} className={cls} onClick={() => seek(i)} title={f.title} aria-label={`跳到帧 ${i}`}>
              {f.event?.kind === 'break' ? <AlertTriangle size={12} /> : i}
            </button>
          );
        })}
      </div>

      {atBreak && tone === 'bad' && (
        <p className="replay-hint">
          红色脉冲即「第一处断开的承重格」M=(5,2)：甲灯换光撤影、乙灯尚未接管。继续步进可看到两灯最终仍拼成与走法一相同的投影。
        </p>
      )}
    </section>
  );
}
