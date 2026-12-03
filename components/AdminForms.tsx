"use client";
import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import { deleteActivity, deleteAthlete, login, saveActivity, saveAthlete, saveSplit, type FormState } from "@/app/admin/actions";
import { SEASON_END, SEASON_START, SPORTS, SPORT_LABEL, WEIGHT, addDays, counted, fmtDuration, prizes, type Sport } from "@/lib/challenges";
import { Avatar } from "./Avatar";
import { SportIcon } from "./SportIcon";
import { checkSplit, type Split } from "@/lib/winnings";

type Action = (s: FormState, f: FormData) => Promise<FormState>;
/** Submits without React's automatic reset, so a validation error never wipes what was typed. */
function useForm(action: Action) {
  const [state, run, pending] = useActionState(action, null);
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const data = new FormData(e.currentTarget);
    if (submitter?.name) data.set(submitter.name, submitter.value);
    startTransition(() => run(data));
  };
  return { state, pending, onSubmit };
}
function Msg({ state }: { state: FormState }) {
  return <p className={`msg ${state?.error ? "err" : "ok"}`} role="status">{state?.error ?? state?.ok}</p>;
}

export function LoginForm() {
  const { state, pending, onSubmit } = useForm(login);
  return (
    <form className="form" method="post" onSubmit={onSubmit}>
      <label className="field">Email<input name="email" type="email" autoComplete="username" autoCapitalize="none" required /></label>
      <label className="field">Password<input name="password" type="password" autoComplete="current-password" required /></label>
      <Msg state={state} />
      <button className="btn" disabled={pending}>{pending ? "Checking" : "Log in"}</button>
    </form>
  );
}

/** What the typed time is worth on the boards, or null until it makes sense. */
function worth(f: HTMLFormElement | null) {
  if (!f) return null;
  const d = new FormData(f);
  const [h, m, s] = ["h", "m", "s"].map((k) => Number(d.get(k) || 0));
  const total = h * 3600 + m * 60 + s;
  const sport = d.get("sport") as Sport;
  return total > 0 && m < 60 && s < 60 && SPORTS.includes(sport) ? { sport, total: Math.round(counted(sport, total)) } : null;
}

export function ActivityForm({ athletes, today, edit }: {
  athletes: { id: string; name: string; photo: string | null }[]; today: string;
  edit?: { id: string; athleteId: string; sport: Sport; date: string; seconds: number; link: string | null };
}) {
  const { state, pending, onSubmit } = useForm(saveActivity);
  const [dirty, setDirty] = useState(false);
  const last = today < SEASON_END ? today : SEASON_END;
  const [date, setDate] = useState(edit?.date ?? last);
  const [counts, setCounts] = useState<ReturnType<typeof worth>>(null);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    setDirty(false);
    const f = form.current;
    if (f && state?.ok) {
      // Keep athlete, sport and date: people tend to enter several in a row.
      for (const n of ["h", "m", "s", "link"]) (f.elements.namedItem(n) as HTMLInputElement).value = "";
      f.querySelector<HTMLInputElement>("[name=athlete]:checked")?.focus();
    }
    setCounts(worth(f));
  }, [state]);
  const s = edit?.seconds;
  const jump = (d: string) => { setDate(d); setDirty(true); };
  return (
    <form className="form" method="post" ref={form} onSubmit={onSubmit} onChange={() => { setDirty(true); setCounts(worth(form.current)); }}>
      {edit && <input type="hidden" name="id" value={edit.id} />}
      <fieldset className="field"><legend>Who moved?</legend>
        <div className="faces">
          {athletes.map((a) => (
            <label key={a.id}><input type="radio" name="athlete" value={a.id} defaultChecked={edit?.athleteId === a.id} required />
              <Avatar name={a.name} photo={a.photo} /><span>{a.name}</span></label>
          ))}
        </div>
      </fieldset>
      <fieldset className="field"><legend>Sport</legend>
        <div className="sports">
          {SPORTS.map((sp) => (
            <label key={sp}><input type="radio" name="sport" value={sp} defaultChecked={(edit?.sport ?? "run") === sp} />
              <SportIcon sport={sp} /><span>{SPORT_LABEL[sp]}<small>counts {WEIGHT[sp]}%</small></span></label>
          ))}
        </div>
      </fieldset>
      <fieldset className="field"><legend>Activity duration</legend>
        <div className="clock">
          {([["h", "hours", s === undefined ? "" : Math.floor(s / 3600)], ["m", "minutes", s === undefined ? "" : Math.floor((s % 3600) / 60)], ["s", "seconds", s === undefined ? "" : s % 60]] as const).map(([n, label, v]) => (
            <label key={n}><input name={n} inputMode="numeric" pattern="[0-9]{1,2}" maxLength={2} placeholder="00" defaultValue={v} autoComplete="off" onFocus={(e) => e.target.select()} />{label}</label>
          ))}
          <p className="worth">{counts ? <>Adds <b>{fmtDuration(counts.total)}</b> to the boards</> : "Type the time from the activity"}</p>
        </div>
      </fieldset>
      <div className="field"><label htmlFor="act-date">Date</label>
        <div className="dates">
          <input id="act-date" type="date" name="date" min={SEASON_START} max={last} value={date} onChange={(e) => setDate(e.target.value)} required />
          {([[last, "Today"], [addDays(last, -1), "Yesterday"]] as const).filter(([d]) => today <= SEASON_END && d >= SEASON_START).map(([d, label]) => (
            <button key={d} type="button" className="quick" aria-pressed={date === d} onClick={() => jump(d)}>{label}</button>
          ))}
        </div>
      </div>
      <label className="field"><span>Strava link <small>optional</small></span><input name="link" type="url" defaultValue={edit?.link ?? ""} placeholder="https://www.strava.com/activities/" autoComplete="off" /></label>
      <Msg state={state} />
      {state?.duplicate && !dirty
        ? <button className="btn" name="confirm" value="1" disabled={pending}>Save it anyway</button>
        : <button className="btn" disabled={pending}>{pending ? "Saving" : edit ? "Save changes" : "Put it on the board"}</button>}
    </form>
  );
}

export function AthleteForm({ athlete }: { athlete?: { id: string; name: string; inShort: boolean; inMain: boolean; paidShort: boolean; paidMain: boolean } }) {
  const { state, pending, onSubmit } = useForm(saveAthlete);
  const [dirty, setDirty] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!state?.ok) return;
    setDirty(false);
    if (!athlete) form.current?.reset();
    // Only when a save comes back; a refreshed athlete prop alone must not clear the form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  return (
    <form className="form bibform" method="post" ref={form} onSubmit={onSubmit} onChange={() => setDirty(true)}>
      {athlete && <input type="hidden" name="id" value={athlete.id} />}
      {athlete ? <input className="bibname" name="name" aria-label="Name" defaultValue={athlete.name} maxLength={40} required />
        : <label className="field">Name<input name="name" maxLength={40} autoComplete="off" required /></label>}
      <div className="tickets">
        {([["short", "paidShort", "TSW25K", "₹20", athlete?.inShort, athlete?.paidShort], ["main", "paidMain", "Mumbai Marathon", "₹101", athlete?.inMain, athlete?.paidMain]] as const).map(([n, p, label, fee, isIn, isPaid]) => (
          <div key={n} className="ticket" data-board={n}>
            <label className="check"><input type="checkbox" name={n} defaultChecked={isIn ?? true} />{label}</label>
            <label className="check fee"><input type="checkbox" name={p} defaultChecked={isPaid ?? false} aria-label={`${label} ${fee} paid`} />{fee} paid</label>
          </div>
        ))}
      </div>
      <div className="saverow">
        {(!athlete || dirty || pending) && <button className="btn" disabled={pending}>{pending ? "Saving" : athlete ? "Save changes" : "Add athlete"}</button>}
        {state && (!dirty || state.error) && <Msg state={state} />}
      </div>
    </form>
  );
}

const DELETES = { activity: deleteActivity, athlete: deleteAthlete };
export function DeleteButton({ kind, id, what, label = "Delete" }: { kind: keyof typeof DELETES; id: string; what: string; label?: string }) {
  return (
    <form action={DELETES[kind]} onSubmit={(e) => { if (!confirm(`${label} ${what}? This can't be undone.`)) e.preventDefault(); }}>
      <input type="hidden" name="id" value={id} />
      <button className="txt del" aria-label={`${label} ${what}`}>{label}</button>
    </form>
  );
}

const PLACES = ["first", "second", "third", "weekly"] as const;
const PLACE_LABEL = ["First place", "Second place", "Third place", "Weekly reserve, all weeks"];

export function SplitForm({ board, split, pool, start }: { board: "short" | "main"; split: Split; pool: number; start: Split }) {
  const { state, pending, onSubmit } = useForm(saveSplit);
  const flat = (s: Split) => (board === "main" ? [...s.shares, s.weeklyShare] : [...s.shares]).map(String);
  const [v, setV] = useState(flat(split));
  const [dirty, setDirty] = useState(false);
  useEffect(() => setDirty(false), [state]);
  const set = (next: string[]) => { setV(next); setDirty(true); };
  const put = (i: number, to: string) => set(v.map((x, j) => (j === i ? to : x)));
  const step = (i: number, by: number) => put(i, String(Math.min(100, Math.max(0, (Number(v[i]) || 0) + by))));
  const problem = checkSplit(v);
  const sum = v.reduce((a, x) => a + (Number(x) || 0), 0);
  const out = problem ? null : prizes({ shares: v.slice(0, 3).map(Number), weeklyShare: Number(v[3] ?? 0) }, pool);
  const reserve = out ? out.weekly.reduce((a, b) => a + b, 0) : 0;
  const money = (i: number) => (!out ? "" : `₹${i < 3 ? out.places[i] : reserve}`);
  const tallest = Math.max(1, ...v.map((x) => Math.min(100, Number(x) || 0)));
  const order = board === "main" ? [1, 0, 2, 3] : [1, 0, 2];
  return (
    <form className="form splitform" method="post" onSubmit={onSubmit}>
      <input type="hidden" name="board" value={board} />
      <div className="podium" aria-hidden="true">
        {order.map((i) => (
          <div key={i} className={`block b${i}`}>
            <b>{money(i)}</b>
            <span style={{ height: `${Math.max(8, (Math.min(100, Number(v[i]) || 0) / tallest) * 130)}px` }}>{["1", "2", "3", ""][i]}</span>
            <small>{i === 3 ? (out?.weekly.length ? `about ₹${Math.round(reserve / out.weekly.length)} a week` : "weekly") : ["first", "second", "third"][i]}</small>
          </div>
        ))}
      </div>
      {PLACES.slice(0, v.length).map((n, i) => (
        <div key={n} className="pct">
          <label htmlFor={`${board}-${n}`}>{PLACE_LABEL[i]}</label>
          <button type="button" className="step" aria-label={`Lower ${PLACE_LABEL[i].toLowerCase()}`} onClick={() => step(i, -1)}>−</button>
          <span className="pctin"><input id={`${board}-${n}`} name={n} inputMode="numeric" maxLength={3} autoComplete="off" required value={v[i]}
            onChange={(e) => put(i, e.target.value)} />%</span>
          <button type="button" className="step" aria-label={`Raise ${PLACE_LABEL[i].toLowerCase()}`} onClick={() => step(i, 1)}>+</button>
        </div>
      ))}
      <p className={`msg ${problem ? "err" : "ok"}`} role="status">{problem ?? `Total ${sum}% of ₹${pool}`}</p>
      {!dirty && <Msg state={state} />}
      <div className="saverow">
        <button className="btn" disabled={pending || !!problem || !dirty}>Save split</button>
        {flat(start).join() !== v.join() && <button type="button" className="txt" onClick={() => set(flat(start))}>Use the original {flat(start).join(" / ")}</button>}
      </div>
    </form>
  );
}
