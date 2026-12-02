"use client";
import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import { deleteActivity, deleteAthlete, login, saveActivity, saveAthlete, saveSplit, type FormState } from "@/app/admin/actions";
import { SEASON_END, SEASON_START, SPORTS, SPORT_LABEL, prizes, type Sport } from "@/lib/challenges";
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
      <button className="btn" disabled={pending}>Log in</button>
    </form>
  );
}

export function ActivityForm({ athletes, today, edit }: {
  athletes: { id: string; name: string }[]; today: string;
  edit?: { id: string; athleteId: string; sport: Sport; date: string; seconds: number; link: string | null };
}) {
  const { state, pending, onSubmit } = useForm(saveActivity);
  const [dirty, setDirty] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    setDirty(false);
    if (!state?.ok || !form.current) return;
    // Keep athlete, sport and date: people tend to enter several in a row.
    for (const n of ["h", "m", "s", "link"]) (form.current.elements.namedItem(n) as HTMLInputElement).value = "";
    (form.current.elements.namedItem("athlete") as HTMLSelectElement).focus();
  }, [state]);
  const s = edit?.seconds;
  return (
    <form className="form" method="post" ref={form} onSubmit={onSubmit} onChange={() => setDirty(true)}>
      {edit && <input type="hidden" name="id" value={edit.id} />}
      <label className="field">Athlete
        <select name="athlete" defaultValue={edit?.athleteId ?? ""} required>
          <option value="" disabled>Choose an athlete</option>
          {athletes.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      </label>
      <fieldset className="field"><legend>Sport</legend>
        <div className="sports">
          {SPORTS.map((sp) => <label key={sp}><input type="radio" name="sport" value={sp} defaultChecked={(edit?.sport ?? "run") === sp} />{SPORT_LABEL[sp]}</label>)}
        </div>
      </fieldset>
      <label className="field">Date<input type="date" name="date" min={SEASON_START} max={today < SEASON_END ? today : SEASON_END} defaultValue={edit?.date ?? (today < SEASON_END ? today : SEASON_END)} required /></label>
      <fieldset className="field"><legend>Activity duration</legend>
        <div className="hms">
          {([["h", "hours", s === undefined ? "" : Math.floor(s / 3600)], ["m", "minutes", s === undefined ? "" : Math.floor((s % 3600) / 60)], ["s", "seconds", s === undefined ? "" : s % 60]] as const).map(([n, label, v]) => (
            <label key={n}><input name={n} inputMode="numeric" pattern="[0-9]{1,2}" maxLength={2} placeholder="0" defaultValue={v} autoComplete="off" />{label}</label>
          ))}
        </div>
      </fieldset>
      <label className="field">Strava link<input name="link" type="url" defaultValue={edit?.link ?? ""} autoComplete="off" /><small>Optional</small></label>
      <Msg state={state} />
      {state?.duplicate && !dirty
        ? <button className="btn" name="confirm" value="1" disabled={pending}>Save it anyway</button>
        : <button className="btn" disabled={pending}>{edit ? "Save changes" : "Add activity"}</button>}
    </form>
  );
}

export function AthleteForm({ athlete }: { athlete?: { id: string; name: string; inShort: boolean; inMain: boolean; paidShort: boolean; paidMain: boolean } }) {
  const { state, pending, onSubmit } = useForm(saveAthlete);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state?.ok && !athlete) form.current?.reset(); }, [state, athlete]);
  return (
    <form className="form" method="post" ref={form} onSubmit={onSubmit}>
      {athlete && <input type="hidden" name="id" value={athlete.id} />}
      {athlete ? <input name="name" aria-label="Name" defaultValue={athlete.name} maxLength={40} required />
        : <label className="field">Name<input name="name" maxLength={40} autoComplete="off" required /></label>}
      {([["short", "paidShort", "TSW25K", "₹20", athlete?.inShort, athlete?.paidShort], ["main", "paidMain", "Mumbai Marathon", "₹101", athlete?.inMain, athlete?.paidMain]] as const).map(([n, p, label, fee, isIn, isPaid]) => (
        <span key={n} className="entryfee">
          <label className="check"><input type="checkbox" name={n} defaultChecked={isIn ?? true} />{label}</label>
          <label className="check"><input type="checkbox" name={p} defaultChecked={isPaid ?? false} aria-label={`${label} ${fee} paid`} />{fee} paid</label>
        </span>
      ))}
      <button className={athlete ? "txt" : "btn"} disabled={pending}>{athlete ? "Save" : "Add athlete"}</button>
      {(state || !athlete) && <Msg state={state} />}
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

export function SplitForm({ board, split, pool, start }: { board: "short" | "main"; split: Split; pool: number; start: Split }) {
  const { state, pending, onSubmit } = useForm(saveSplit);
  const flat = (s: Split) => (board === "main" ? [...s.shares, s.weeklyShare] : [...s.shares]).map(String);
  const [v, setV] = useState(flat(split));
  const [dirty, setDirty] = useState(false);
  useEffect(() => setDirty(false), [state]);
  const set = (next: string[]) => { setV(next); setDirty(true); };
  const problem = checkSplit(v);
  const sum = v.reduce((a, x) => a + (Number(x) || 0), 0);
  const out = problem ? null : prizes({ shares: v.slice(0, 3).map(Number), weeklyShare: Number(v[3] ?? 0) }, pool);
  const worth = (i: number) => !out ? "" : i < 3 ? `₹${out.places[i]}`
    : out.weekly.length ? `₹${out.weekly.reduce((a, b) => a + b, 0)} in all, about ₹${Math.round(out.weekly.reduce((a, b) => a + b, 0) / out.weekly.length)} a week` : "₹0";
  return (
    <form className="form splitform" method="post" onSubmit={onSubmit}>
      <input type="hidden" name="board" value={board} />
      {(["first", "second", "third", "weekly"] as const).slice(0, v.length).map((n, i) => (
        <label key={n} className="pct">
          <span>{["First place", "Second place", "Third place", "Weekly reserve, all weeks"][i]}</span>
          <span><input name={n} inputMode="numeric" maxLength={3} autoComplete="off" required value={v[i]}
            onChange={(e) => set(v.map((x, j) => (j === i ? e.target.value : x)))} />%</span>
          <small>{worth(i)}</small>
        </label>
      ))}
      <p className={`msg ${problem ? "err" : "ok"}`} role="status">{problem ?? `Total ${sum}% of ₹${pool}`}</p>
      {!dirty && <Msg state={state} />}
      <div className="photo">
        <button className="btn" disabled={pending || !!problem || !dirty}>Save split</button>
        {flat(start).join() !== v.join() && <button type="button" className="txt" onClick={() => set(flat(start))}>Use the original {flat(start).join(" / ")}</button>}
      </div>
    </form>
  );
}
