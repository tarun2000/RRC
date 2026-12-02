"use client";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { fmtDate, fmtDuration } from "@/lib/challenges";
import { COLORS, type Series } from "@/lib/trends";

const GREY = "#b4bac2";
const INK = "#15181c";
const colorOf = (s: { color: number | null }) => (s.color === null ? GREY : COLORS[s.color]);

function niceStep(maxHours: number) {
  return [0.25, 0.5, 1, 2, 3, 5, 10, 20, 25, 50].find((s) => maxHours / s <= 5) ?? 100;
}

export function TrendCharts({ days, series }: { days: string[]; series: Series[] }) {
  const [day, setDay] = useState<number | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const moved = series.filter((s) => s.cum.at(-1)! > 0);
  const toggle = (id: string) => setPicked(picked === id ? null : id);
  const shared = { days, series: moved, day, setDay, picked };
  return (
    <div className="charts">
      <div className="legend" role="group" aria-label="Highlight an athlete">
        {moved.map((s) => (
          <button key={s.id} type="button" aria-pressed={picked === s.id} onClick={() => toggle(s.id)}>
            <i style={{ background: picked === s.id && s.color === null ? INK : colorOf(s) }} />{s.name}
          </button>
        ))}
      </div>
      <figure>
        <figcaption><h2>Counted time</h2><p>Running total at the end of each day, in hours.</p></figcaption>
        <Plot {...shared} kind="time" />
      </figure>
      <figure>
        <figcaption><h2>Position</h2><p>Place on the board at the end of each day. First is at the top.</p></figcaption>
        <Plot {...shared} kind="place" />
      </figure>
    </div>
  );
}

function Plot({ days, series, day, setDay, picked, kind }: {
  days: string[]; series: Series[]; day: number | null; setDay: (d: number | null) => void; picked: string | null; kind: "time" | "place";
}) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  const [focused, setFocused] = useState(false);
  const [hovered, setHovered] = useState(false);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(box.current!);
    return () => ro.disconnect();
  }, []);

  const wide = w >= 640;
  const n = days.length;
  const L = kind === "time" ? 40 : 28, R = wide ? 190 : 14, T = 14, B = 30;
  const maxPlace = Math.max(2, series.length);
  const H = kind === "time" ? (wide ? 380 : 300) : T + B + (maxPlace - 1) * (wide ? 34 : 28) + 12;
  const iw = Math.max(1, w - L - R), ih = H - T - B;
  const maxH = Math.max(0.5, ...series.map((s) => s.cum.at(-1)! / 3600));
  const step = niceStep(maxH);
  const top = Math.ceil(maxH / step) * step;
  const x = (i: number) => L + (n === 1 ? iw / 2 : (i / (n - 1)) * iw);
  const y = (s: Series, i: number) =>
    kind === "time" ? T + ih - (s.cum[i] / 3600 / top) * ih : T + 6 + ((Math.min(s.place[i], maxPlace) - 1) / (maxPlace - 1)) * (ih - 12);

  // A place only means something once the person has logged time.
  const firstDay = (s: Series) => (kind === "time" ? 0 : s.cum.findIndex((c) => c > 0));
  const line = (s: Series) => {
    let d = "";
    for (let i = firstDay(s); i < n; i++) d += `${d ? "L" : "M"}${x(i).toFixed(1)} ${y(s, i).toFixed(1)}`;
    return d;
  };
  const strong = (s: Series) => (picked ? s.id === picked : s.color !== null);
  const stroke = (s: Series) => (picked ? (s.id === picked ? (s.color === null ? INK : colorOf(s)) : GREY) : colorOf(s));
  const order = [...series].sort((a, b) => Number(strong(a)) - Number(strong(b)));

  // End labels, pushed apart where lines finish close together and tied back with a thin leader.
  const labels = series.filter((s) => kind === "place" || strong(s)).map((s) => ({ s, at: y(s, n - 1), to: y(s, n - 1) }));
  labels.sort((a, b) => a.at - b.at);
  labels.forEach((l, i) => { if (i) l.to = Math.max(l.to, labels[i - 1].to + 18); });
  const over = labels.length ? labels.at(-1)!.to - (H - B + 4) : 0;
  if (over > 0) for (let i = labels.length - 1, lim = H - B + 4; i >= 0; i--, lim -= 18) labels[i].to = Math.min(labels[i].to, lim);

  const pick = (e: PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    const i = Math.round(((e.clientX - r.left - L) / iw) * (n - 1));
    setHovered(true);
    setDay(Math.max(0, Math.min(n - 1, n === 1 ? 0 : i)));
  };
  const key = (e: KeyboardEvent) => {
    const at = day ?? n - 1;
    const to = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: n - 1 }[e.key];
    if (e.key === "Escape") return setDay(null);
    if (to === undefined) return;
    e.preventDefault();
    setDay(Math.max(0, Math.min(n - 1, to)));
  };
  const every = Math.max(1, Math.ceil(n / (wide ? 8 : 4)));
  const shown = day === null ? [] : [...series].filter((s) => s.cum[day] > 0).sort((a, b) => b.cum[day] - a.cum[day]);
  const showTip = day !== null && (hovered || focused);
  const tipLeft = day === null ? 0 : x(day) > w / 2 ? x(day) - 252 : x(day) + 12;

  return (
    <div className="plot" ref={box} style={{ height: H }} tabIndex={0} role="group"
      aria-label={`${kind === "time" ? "Counted time" : "Position"} by day. Use the arrow keys to move between days.`}
      onKeyDown={key} onFocus={() => setFocused(true)} onBlur={() => { setFocused(false); setDay(null); }}
      onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => { setHovered(false); if (!focused) setDay(null); }}>
      {w > 0 && (
        <svg width={w} height={H} aria-hidden="true">
          {kind === "time"
            ? Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step).map((v) => {
                const yy = T + ih - (v / top) * ih;
                return <g key={v}><path className="grid" d={`M${L} ${yy}H${L + iw}`} /><text className="tick" x={L - 8} y={yy + 4} textAnchor="end">{v}h</text></g>;
              })
            : Array.from({ length: maxPlace }, (_, i) => {
                const yy = T + 6 + (i / (maxPlace - 1)) * (ih - 12);
                return <g key={i}><path className="grid" d={`M${L} ${yy}H${L + iw}`} /><text className="tick" x={L - 10} y={yy + 4} textAnchor="end">{i + 1}</text></g>;
              })}
          {days.map((d, i) => (i % every === 0 && (n - 1 - i >= every / 2 || i === n - 1)) || i === n - 1
            ? <text key={d} className="tick" x={x(i)} y={H - 8} textAnchor={n === 1 ? "middle" : i === 0 ? "start" : i === n - 1 ? "end" : "middle"}>{fmtDate(d)}</text> : null)}
          {day !== null && <path className="cross" d={`M${x(day)} ${T}V${H - B}`} />}
          {order.map((s) => (
            <g key={s.id}>
              <path d={line(s)} fill="none" stroke={stroke(s)} strokeWidth={strong(s) ? 2.5 : 1.5} strokeLinejoin="round" strokeLinecap="round" />
              {(strong(s) || kind === "place") && <circle cx={x(n - 1)} cy={y(s, n - 1)} r={4.5} fill={stroke(s)} stroke="#fff" strokeWidth={2} />}
              {day !== null && day >= firstDay(s) && strong(s) && <circle cx={x(day)} cy={y(s, day)} r={4.5} fill={stroke(s)} stroke="#fff" strokeWidth={2} />}
            </g>
          ))}
          {wide && labels.map(({ s, at, to }) => (
            <g key={s.id}>
              {Math.abs(to - at) > 2 && <path className="leader" d={`M${x(n - 1) + 7} ${at}L${x(n - 1) + 18} ${to}`} />}
              <text className="end" x={x(n - 1) + 22} y={to + 4} fontWeight={strong(s) ? 650 : 400}>{s.name}</text>
            </g>
          ))}
        </svg>
      )}
      {showTip && (
        <div className="tip" role="status" style={wide ? { left: Math.max(0, Math.min(tipLeft, w - 240)) } : { left: 0, top: H, width: "100%" /* below the chart, so it never covers the lines */ }}>
          <b>{fmtDate(days[day], true)}</b>
          {shown.length === 0 && <span>Nothing logged yet</span>}
          {shown.map((s) => (
            <span key={s.id} className={s.id === picked ? "on" : undefined}>
              <i style={{ background: stroke(s) }} /><em>{s.place[day]}</em><span>{s.name}</span><b>{fmtDuration(s.cum[day])}</b>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
