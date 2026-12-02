"use client";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { fmtDate, fmtDuration } from "@/lib/challenges";
import { RIVAL_COLORS } from "@/lib/rivals";

const STEPS = [300, 600, 900, 1800, 3600, 7200, 10800, 18000, 36000, 72000]; // seconds
const tick = (s: number) => (s === 0 ? "Level" : s % 3600 === 0 ? `${s / 3600}h` : s < 3600 ? `${s / 60}m` : `${Math.floor(s / 3600)}h ${(s % 3600) / 60}m`);

export function GapChart({ days, gap, names }: { days: string[]; gap: number[]; names: [string, string] }) {
  const box = useRef<HTMLDivElement>(null);
  const id = useId();
  const [w, setW] = useState(0);
  const [day, setDay] = useState<number | null>(null);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(box.current!);
    return () => ro.disconnect();
  }, []);
  const n = days.length, H = w >= 640 ? 340 : 290, L = 52, R = 14, T = 30, B = 52;
  const iw = Math.max(1, w - L - R), ih = H - T - B;
  const hi = Math.max(0, ...gap), lo = Math.min(0, ...gap);
  const step = STEPS.find((s) => Math.ceil(hi / s) + Math.ceil(-lo / s) <= 6) ?? 144000;
  const top = Math.max(1, Math.ceil(hi / step)) * step, bottom = -Math.max(1, Math.ceil(-lo / step)) * step;
  const x = (i: number) => L + (n === 1 ? iw / 2 : (i / (n - 1)) * iw);
  const y = (v: number) => T + ((top - v) / (top - bottom)) * ih;
  const line = gap.map((g, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(g).toFixed(1)}`).join("");
  const area = `${line}L${x(n - 1)} ${y(0)}L${x(0)} ${y(0)}Z`;
  const ticks = Array.from({ length: Math.round((top - bottom) / step) + 1 }, (_, i) => bottom + i * step);
  const every = Math.max(1, Math.ceil(n / (w >= 640 ? 8 : 4)));
  const move = (e: PointerEvent) => {
    const i = Math.round(((e.clientX - box.current!.getBoundingClientRect().left - L) / iw) * (n - 1));
    setDay(n === 1 ? 0 : Math.max(0, Math.min(n - 1, i)));
  };
  const key = (e: KeyboardEvent) => {
    const at = day ?? n - 1;
    const to = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: n - 1 }[e.key];
    if (e.key === "Escape") return setDay(null);
    if (to === undefined) return;
    e.preventDefault();
    setDay(Math.max(0, Math.min(n - 1, to)));
  };
  const side = (g: number) => (g > 0 ? 0 : 1);
  return (
    <div className="plot" ref={box} style={{ height: H }} tabIndex={0} role="group" aria-label="Gap by day. Use the arrow keys to move between days."
      onKeyDown={key} onBlur={() => setDay(null)} onPointerMove={move} onPointerDown={move} onPointerLeave={() => setDay(null)}>
      {w > 0 && (
        <svg width={w} height={H} aria-hidden="true">
          <clipPath id={`${id}a`}><rect x={0} y={0} width={w} height={y(0)} /></clipPath>
          <clipPath id={`${id}b`}><rect x={0} y={y(0)} width={w} height={H} /></clipPath>
          {ticks.map((v) => (
            <g key={v}>
              <path className={v === 0 ? "zero" : "grid"} d={`M${L} ${y(v)}H${L + iw}`} />
              <text className="tick" x={L - 8} y={y(v) + 4} textAnchor="end">{tick(Math.abs(v))}</text>
            </g>
          ))}
          <text className="end" x={L} y={16} fontWeight={650}><tspan fill={RIVAL_COLORS[0]}>■ </tspan>{names[0]} ahead</text>
          <text className="end" x={L} y={H - B + 20} fontWeight={650}><tspan fill={RIVAL_COLORS[1]}>■ </tspan>{names[1]} ahead</text>
          {days.map((d, i) => (i % every === 0 && n - 1 - i >= every / 2) || i === n - 1
            ? <text key={d} className="tick" x={x(i)} y={H - 6} textAnchor={n === 1 ? "middle" : i === 0 ? "start" : i === n - 1 ? "end" : "middle"}>{fmtDate(d)}</text> : null)}
          {["a", "b"].map((s, i) => (
            <g key={s} clipPath={`url(#${id}${s})`}>
              <path d={area} fill={RIVAL_COLORS[i]} opacity=".14" />
              <path d={line} fill="none" stroke={RIVAL_COLORS[i]} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
            </g>
          ))}
          {day !== null && <path className="cross" d={`M${x(day)} ${T}V${H - B}`} />}
          {[...new Set([n - 1, day ?? n - 1])].map((i) => (
            <circle key={i} cx={x(i)} cy={y(gap[i])} r={5} fill={gap[i] === 0 ? "#4b5560" : RIVAL_COLORS[side(gap[i])]} stroke="#fff" strokeWidth={2} />
          ))}
        </svg>
      )}
      {day !== null && (
        <div className="tip gaptip" role="status" style={w < 640 ? { left: 0, top: H, width: "100%" } : { left: Math.max(0, Math.min(w - 210, x(day) > w / 2 ? x(day) - 222 : x(day) + 12)) }}>
          <b>{fmtDate(days[day], true)}</b>
          <p>{gap[day] === 0 ? "Level" : `${names[side(gap[day])]} ahead by ${fmtDuration(Math.abs(gap[day]))}`}</p>
        </div>
      )}
    </div>
  );
}
