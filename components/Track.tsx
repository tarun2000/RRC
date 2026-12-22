"use client";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Avatar, initials } from "./Avatar";
import { Hat } from "./Festive";
import { Crown } from "./Crown";
import { fmtDuration, ordinal } from "@/lib/challenges";
import type { Season } from "@/lib/season";
import type { BoardRow } from "@/lib/data";

const LANES = 8;
const ROW = 66;
const START_X = 488;
const useIsoLayout = typeof window === "undefined" ? useEffect : useLayoutEffect;

export function Track({ rows, winners, crown, chase, season, children }: { season: Season | null; rows: BoardRow[]; chase: boolean; winners: string[]; crown: string; children: ReactNode }) {
  const stage = useRef<HTMLDivElement>(null);
  const hero = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; top: number } | null>(null);
  const [t, setT] = useState(0);
  const [hover, setHover] = useState<string | null>(null);

  useIsoLayout(() => {
    const measure = () =>
      stage.current && hero.current && setSize({ w: stage.current.clientWidth, top: hero.current.offsetHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(stage.current!);
    ro.observe(hero.current!);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return setT(1);
    let id = 0;
    const t0 = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - t0) / 1500));
      setT(1 - (1 - p) ** 4);
      if (p < 1) id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, []);

  const longest = rows[0]?.seconds ?? 0; // may belong to someone unpaid
  const label = (r: BoardRow) => (winners.includes(r.id) ? crown : undefined);
  const onTrack = rows.slice(0, LANES);
  const pack = rows.slice(LANES);
  const pics = !!season || rows.some((r) => r.photo) || undefined; // no column at all until someone has a picture
  const wide = !!size && size.w >= 900;

  return (
    <>
      <div className="stage" data-pics={pics} ref={stage}>
        {size && wide && (
          <Oval {...size} rows={onTrack} lead={longest} t={t} hover={hover} season={season} />
        )}
        <div className="hero" ref={hero}>{children}</div>
        <ol className="lanes">
          {Array.from({ length: LANES }, (_, i) => {
            const r = onTrack[i];
            if (!r) return <li key={i} className="lane empty" aria-hidden="true"><span className="lane-no">{i + 1}</span></li>;
            return (
              <li key={r.id} className="lane" data-lead={r.rank === 1 && r.seconds > 0 || undefined} data-unpaid={!r.paid || undefined}
                onMouseEnter={() => setHover(r.id)} onMouseLeave={() => setHover(null)}>
                <Row r={r} gap={gapText(rows, r, chase)} crown={label(r)} />
                <span className="strip" aria-hidden="true">
                  <span style={{ width: `${longest ? (r.seconds / longest) * 100 * t : 0}%` }} />
                </span>
              </li>
            );
          })}
        </ol>
      </div>
      {(pack.length > 0 || season) && (
        <section className="pack" data-pics={pics}>
          <h2>Off the track</h2>
          <ol>{pack.map((r) => <li key={r.id} data-unpaid={!r.paid || undefined}><Row r={r} gap={gapText(rows, r, chase)} crown={label(r)} /></li>)}{season && <Guest season={season} />}</ol>
        </section>
      )}
    </>
  );
}

/** Behind the next position up when `chase`, otherwise behind the leader. Only paid athletes are measured against. */
function gapText(rows: BoardRow[], r: BoardRow, chase: boolean) {
  const lead = Math.max(0, ...rows.filter((x) => x.paid).map((x) => x.seconds));
  if (!r.seconds && !lead) return "";
  if (r.seconds === lead) return r.paid ? "Leading" : "Level with the leader";
  if (r.seconds > lead) return `${fmtDuration(r.seconds - lead)} ahead`;
  const above = chase ? rows.slice(0, rows.indexOf(r)).filter((x) => x.paid).at(-1)?.seconds ?? lead : lead;
  if (above === r.seconds) return r.seconds ? "Level" : "";
  return `${fmtDuration(above - r.seconds)} behind`;
}

function Row({ r, gap, crown }: { r: BoardRow; gap: string; crown?: string }) {
  return (
    <Link href={`/athlete/${r.id}`} className="row">
      <span className="lane-no">{r.rank}</span>
      <span className="hatted"><Avatar name={r.name} photo={r.photo} /><Hat /></span>
      <span className="who">
        <b><span>{r.name}</span>{crown && <Crown label={crown} />}</b>
        <small>{r.wonWeek ? `Won week ${r.wonWeek}${r.seconds ? `, would be ${ordinal(r.wouldBe)}` : ""}` : !r.paid ? `${r.entered ? "Fee pending" : "Not entered"}${r.seconds ? `, would be ${ordinal(r.wouldBe)}` : ""}` : r.count ? `${r.count} ${r.count === 1 ? "activity" : "activities"}` : "Nothing logged"}</small>
      </span>
      <span className="time">
        <b>{fmtDuration(r.seconds)}</b>
        <small>{gap}</small>
      </span>
    </Link>
  );
}

/** Not in the database and not in the running. */
function Guest({ season }: { season: Season }) {
  const [name, note, time, gap] = season === "christmas"
    ? ["Santa Claus", "Sleigh rides aren’t a sport here", "24:00:00", "One night only"]
    : ["Your resolution", "Says it starts on Monday", "0:00:00", "Still stretching"];
  return (
    <li className="guest" data-unpaid>
      <div className="row">
        <span className="lane-no" />
        <span className="hatted"><Avatar name={name} photo={null} /><Hat /></span>
        <span className="who"><b><span>{name}</span></b><small>{note}</small></span>
        <span className="time"><b>{time}</b><small>{gap}</small></span>
      </div>
    </li>
  );
}

function Oval({ w, top, rows, lead, t, hover, season }: {
  season: Season | null;
  w: number; top: number; rows: BoardRow[]; lead: number; t: number; hover: string | null;
}) {
  const r0 = 110;
  const cx = Math.max(START_X + 60, w - r0 - LANES * ROW - 56);
  const cy = top - r0;
  const line = (r: number, from = 0) => `M${from} ${cy + r}H${cx}A${r} ${r} 0 0 0 ${cx + r} ${cy}V-20`;
  const outer = r0 + LANES * ROW;
  /** Fairy lights along a lane line, about every 58px. */
  const bulbs = (r: number) => {
    const straight = cx - START_X, bend = (Math.PI / 2) * r, out: [number, number][] = [];
    for (let m = 30; m < straight + bend + cy; m += 58) {
      if (m <= straight) out.push([START_X + m, cy + r]);
      else if (m <= straight + bend) out.push([cx + r * Math.sin((m - straight) / r), cy + r * Math.cos((m - straight) / r)]);
      else out.push([cx + r, cy - (m - straight - bend)]);
    }
    return out;
  };
  // Everyone is measured on the same scale: the leader nearly fills the inside lane.
  const reach = (cx - START_X + (Math.PI / 2) * (r0 + ROW / 2) + cy) * 0.84;

  return (
    <svg className="oval" width={w} height={top + LANES * ROW} aria-hidden="true">
      <path className="surface" d={`${line(r0)}H${cx + outer}V${cy}A${outer} ${outer} 0 0 1 ${cx} ${cy + outer}H0Z`} />
      <path className="start" d={`M${START_X} ${top}v${LANES * ROW}`} />
      {rows.map((row, i) => {
        const r = r0 + (i + 0.5) * ROW;
        const d = (lead ? row.seconds / lead : 0) * reach * t;
        const straight = cx - START_X;
        const bend = (Math.PI / 2) * r;
        const m = Math.max(d, 28); // keep the marker clear of the times
        let x, y;
        if (m <= straight) [x, y] = [START_X + m, cy + r];
        else if (m <= straight + bend) {
          const a = (m - straight) / r;
          [x, y] = [cx + r * Math.sin(a), cy + r * Math.cos(a)];
        } else [x, y] = [cx + r, cy - (m - straight - bend)];
        const first = row.rank === 1 && row.seconds > 0;
        return (
          <g key={row.id} className={`runner${first ? " first" : ""}${row.paid ? "" : " unpaid"}${hover === row.id ? " on" : ""}`}>
            <path className="trail" d={line(r, START_X)} strokeWidth={ROW} strokeDasharray={`${d} 99999`} />
            <circle cx={x} cy={y} r={19} />
            {row.photo
              ? <image href={`/photo/${row.photo}`} x={x - 17} y={y - 17} width={34} height={34} preserveAspectRatio="xMidYMid slice" />
              : <text x={x} y={y} dy=".36em">{initials(row.name)}</text>}
            {season && <Hat x={x - 5} y={y - 32} width={27} height={22} />}
          </g>
        );
      })}
      {Array.from({ length: LANES + 1 }, (_, i) => <path key={i} className="line" d={line(r0 + i * ROW)} />)}
      {season && [r0, outer].map((r) => bulbs(r).map(([x, y], i) => <circle key={`${r}-${i}`} className={`lanelight k${i % 5}`} cx={x} cy={y} r={5} />))}
    </svg>
  );
}
