"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { PRESENTS, type Season } from "@/lib/season";
import { Lights } from "./Festive";

type Bit = { x: number; y: number; vx: number; vy: number; r: number; life: number; fade: number; color: string; falls: boolean; sway: number };
const SPARKS = ["#ffd43b", "#ff4f8b", "#6fe3ff", "#b7ff8a", "#ffffff"];
const store = {
  get: (s: "localStorage" | "sessionStorage", k: string) => { try { return window[s].getItem(k); } catch { return null; } },
  set: (s: "localStorage" | "sessionStorage", k: string, v: string) => { try { window[s].setItem(k, v); } catch { /* private window */ } },
};

export function FestiveLayer({ season }: { season: Season }) {
  const admin = usePathname().startsWith("/admin");
  // The admin pages are for work: they get the lights and hats, nothing that moves across a form.
  return <><Lights />{!admin && <Party season={season} />}</>;
}

function Party({ season }: { season: Season }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [still, setStill] = useState(true); // until we know what this visitor prefers
  const [run, setRun] = useState(0);
  const [open, setOpen] = useState(false);
  const [n, setN] = useState(-1);
  const lines = PRESENTS[season];

  useEffect(() => {
    const saved = store.get("localStorage", "rrc-still");
    const calm = saved ? saved === "1" : matchMedia("(prefers-reduced-motion: reduce)").matches;
    setStill(calm);
    if (calm || store.get("sessionStorage", "rrc-ran")) return;
    const id = setTimeout(() => { store.set("sessionStorage", "rrc-ran", "1"); setRun(1); }, 1800);
    return () => clearTimeout(id);
  }, []);

  useEffect(() => { document.documentElement.toggleAttribute("data-still", still); }, [still]);

  // Leave the tab and the track notices.
  useEffect(() => {
    let title = "";
    const away = season === "christmas" ? "Come back, it’s cold out here" : "Psst, 2027 is gaining on you";
    const on = () => {
      if (document.hidden) { title = document.title; document.title = away; }
      else if (title && document.title === away) document.title = title;
    };
    document.addEventListener("visibilitychange", on);
    return () => { document.removeEventListener("visibilitychange", on); if (title && document.title === away) document.title = title; };
  }, [season]);

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx || still) return;
    let w = 0, h = 0, id = 0, last = performance.now(), next = last + 1500, taps = 0;
    let bits: Bit[] = [];
    const size = () => {
      const d = Math.min(2, devicePixelRatio || 1);
      w = innerWidth; h = innerHeight;
      el.width = w * d; el.height = h * d;
      ctx.setTransform(d, 0, 0, d, 0, 0);
    };
    const flake = (y: number): Bit => ({ x: Math.random() * w, y, vx: 0, vy: 22 + Math.random() * 34, r: 1 + Math.random() * 2.2, life: 1, fade: 0, color: "#fff", falls: true, sway: Math.random() * 6 });
    const burst = (x: number, y: number, small = false) => {
      if (bits.length > 700) return;
      const count = small ? 34 : 54;
      const hue = SPARKS[Math.floor(Math.random() * SPARKS.length)];
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2, v = (season === "christmas" ? 40 + Math.random() * 150 : 90 + Math.random() * 90) * (small ? .8 : 1);
        bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 1.4 + Math.random() * 1.8, life: 1, fade: .7 + Math.random() * .4,
          color: season === "christmas" ? "#fff" : i % 3 ? hue : "#fff", falls: false, sway: 0 });
      }
    };
    size();
    if (season === "christmas") for (let i = 0; i < Math.min(90, w / 9); i++) bits.push(flake(Math.random() * h));
    const frame = (now: number) => {
      const dt = Math.min(.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, w, h);
      if (season === "newyear" && now > next) {
        next = now + 2600 + Math.random() * 2600;
        burst(w * (.1 + Math.random() * .8), h * (.08 + Math.random() * .3), true);
      }
      bits = bits.filter((b) => b.life > 0);
      for (const b of bits) {
        if (b.falls) {
          b.y += b.vy * dt; b.x += Math.sin(now / 1400 + b.sway) * 14 * dt;
          if (b.y > h + 4) Object.assign(b, flake(-4));
        } else {
          b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= 1 - 1.3 * dt; b.vy = b.vy * (1 - 1.3 * dt) + 70 * dt; b.life -= b.fade * dt;
        }
        ctx.globalAlpha = b.falls ? .75 : Math.max(0, b.life);
        ctx.fillStyle = b.color;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.fill();
      }
      id = requestAnimationFrame(frame);
    };
    id = requestAnimationFrame(frame);
    const tap = (e: MouseEvent) => {
      if ((e.target as Element).closest?.("a, button, input, select, label, summary, .sheet, .giftcard")) return;
      burst(e.clientX, e.clientY);
      if (++taps % 7 === 0) setRun((r) => r + 1);
    };
    addEventListener("resize", size);
    addEventListener("click", tap);
    return () => { cancelAnimationFrame(id); removeEventListener("resize", size); removeEventListener("click", tap); ctx.clearRect(0, 0, w, h); };
  }, [season, still]);

  const unwrap = () => {
    setOpen(true);
    setN((i) => (i + 1) % lines.length);
    if (!still && n % 3 === 1) setRun((r) => r + 1);
  };
  const toggle = () => { store.set("localStorage", "rrc-still", still ? "0" : "1"); setStill(!still); setRun(0); };

  return (
    <>
      <canvas ref={canvas} className="fall" aria-hidden="true" />
      {run > 0 && !still && (season === "christmas" ? <Santa key={run} done={() => setRun(0)} /> : <Years key={run} done={() => setRun(0)} />)}
      <div className="giftbox">
        {open && (
          <div className="giftcard">
            <p role="status">{lines[n]}</p>
            <p>
              <button type="button" onClick={unwrap}>Another one</button>
              <button type="button" onClick={toggle}>{still ? "Start" : "Stop"} the {season === "christmas" ? "snow" : "fireworks"}</button>
              <button type="button" onClick={() => setOpen(false)}>Close</button>
            </p>
          </div>
        )}
        <button type="button" className="gift" onClick={open ? () => setOpen(false) : unwrap} aria-expanded={open} aria-label={open ? "Close the present" : "Open a present"}>
          <svg viewBox="0 0 48 48" aria-hidden="true">
            <path d="M7 22h34v20a3 3 0 0 1-3 3H10a3 3 0 0 1-3-3z" fill="var(--wrap)" />
            <g className="lid"><rect x="4" y="14" width="40" height="10" rx="2.5" fill="var(--wrap2)" /><path d="M20.5 14h7v10h-7z" fill="#ffd43b" />
              <path d="M24 14c-9 0-13-4-11-8s9-1 11 8c2-9 9-12 11-8s-2 8-11 8z" fill="none" stroke="#ffd43b" strokeWidth="3.5" strokeLinejoin="round" /></g>
            <path d="M20.5 24h7v21h-7z" fill="#ffd43b" />
          </svg>
        </button>
      </div>
    </>
  );
}

/** Late, and on foot. */
function Santa({ done }: { done: () => void }) {
  return (
    <div className="dash santa" aria-hidden="true" onAnimationEnd={(e) => e.target === e.currentTarget && done()}>
      <span className="shout">Sleigh broke down. Is running still 100%?</span>
      <svg width="116" height="132" viewBox="0 0 116 132">
        <g fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="13">
          <g className="leg back"><path d="M54 88v17l-3 14" stroke="#a3151d" /><path d="M51 121h9" stroke="#15181c" strokeWidth="11" /></g>
          <g className="leg"><path d="M62 88v17l-3 14" stroke="#e4262f" /><path d="M59 121h9" stroke="#15181c" strokeWidth="11" /></g>
        </g>
        <path d="M40 42C22 30 4 44 6 64s22 26 36 18z" fill="#8a5a2b" /><path d="M40 42l6 8" stroke="#5f3c1a" strokeWidth="5" strokeLinecap="round" />
        <path d="M58 38c18 0 27 16 27 34 0 14-10 23-27 23S33 86 33 72c0-18 8-34 25-34z" fill="#e4262f" />
        <path d="M33.5 76h51" stroke="#15181c" strokeWidth="7" /><rect x="54" y="71.5" width="11" height="9" rx="1.5" fill="none" stroke="#ffd43b" strokeWidth="2.5" />
        <rect x="47" y="50" width="26" height="17" rx="2" fill="#fff" /><text x="60" y="63" textAnchor="middle" fontSize="13" fontWeight="800" fill="#15181c">25</text>
        <g className="arm"><path d="M44 50L30 64l12 9" fill="none" stroke="#c31c25" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" /><circle cx="43" cy="74" r="6" fill="#fff" /></g>
        <circle cx="68" cy="27" r="14" fill="#f2c39c" />
        <path d="M55 27c0 16 7 23 17 23 9 0 13-8 12-17-4 3-9 2-12-1-5 3-12 1-17-5z" fill="#fff" />
        <circle cx="76" cy="24" r="1.9" fill="#15181c" /><circle cx="82.5" cy="29" r="3" fill="#e58f77" />
        <path d="M54 20C50 8 58 0 68 1c9 1 13 8 14 17z" fill="#e4262f" /><path d="M62 2C48-2 40 6 37 15" fill="none" stroke="#e4262f" strokeWidth="8" strokeLinecap="round" /><circle cx="36" cy="18" r="6" fill="#fff" />
        <path d="M54 20l29-2" stroke="#fff" strokeWidth="8" strokeLinecap="round" />
      </svg>
    </div>
  );
}

/** 2027 comes from behind and takes the lead. */
function Years({ done }: { done: () => void }) {
  const year = (n: string, className: string) => (
    <div className={`dash ${className}`} onAnimationEnd={(e) => e.target === e.currentTarget && className === "y26" && done()}>
      <span className="shout">{n === "2026" ? "Wait, I’m not done" : "On your left!"}</span>
      <svg width="132" height="96" viewBox="0 0 132 96">
        <g fill="none" stroke="currentColor" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round">
          <g className="leg back"><path d="M52 58v14l-2 14h9" /></g><g className="leg"><path d="M80 58v14l-2 14h9" /></g>
        </g>
        <text x="66" y="60" textAnchor="middle" fontSize="54" fontWeight="800" fill="currentColor">{n}</text>
      </svg>
    </div>
  );
  return <div aria-hidden="true">{year("2026", "y26")}{year("2027", "y27")}</div>;
}
