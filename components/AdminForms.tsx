"use client";
import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import { approveMember, declineMember, deleteActivity, deleteAthlete, login, removeAdmin, requestJoin, saveActivity, saveAthlete, signup, type FormState } from "@/app/admin/actions";
import { SEASON_END, SEASON_START, SPORTS, SPORT_LABEL, type Sport } from "@/lib/challenges";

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
      <label className="field">Username<input name="username" autoComplete="username" autoCapitalize="none" required /></label>
      <label className="field">Password<input name="password" type="password" autoComplete="current-password" required /></label>
      <Msg state={state} />
      <button className="btn" disabled={pending}>Log in</button>
    </form>
  );
}

export function SignupForm({ code }: { code: string }) {
  const { state, pending, onSubmit } = useForm(signup);
  return (
    <form className="form" method="post" onSubmit={onSubmit}>
      <label className="field">Invite code<input name="code" defaultValue={code} autoComplete="off" required /></label>
      <label className="field">Username<input name="username" autoComplete="username" autoCapitalize="none" required /></label>
      <label className="field">Password<input name="password" type="password" autoComplete="new-password" minLength={10} required /><small>At least 10 characters</small></label>
      <Msg state={state} />
      <button className="btn" disabled={pending}>Create admin account</button>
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

export function AthleteForm({ athlete }: { athlete?: { id: string; name: string; inShort: boolean; inMain: boolean } }) {
  const { state, pending, onSubmit } = useForm(saveAthlete);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state?.ok && !athlete) form.current?.reset(); }, [state, athlete]);
  return (
    <form className="form" method="post" ref={form} onSubmit={onSubmit}>
      {athlete && <input type="hidden" name="id" value={athlete.id} />}
      {athlete ? <input name="name" aria-label="Name" defaultValue={athlete.name} maxLength={40} required />
        : <label className="field">Name<input name="name" maxLength={40} autoComplete="off" required /></label>}
      <label className="check"><input type="checkbox" name="short" defaultChecked={athlete?.inShort ?? true} />TSW25K{!athlete && " (₹20)"}</label>
      <label className="check"><input type="checkbox" name="main" defaultChecked={athlete?.inMain ?? true} />Mumbai Marathon{!athlete && " (₹101)"}</label>
      <button className={athlete ? "txt" : "btn"} disabled={pending}>{athlete ? "Save" : "Add athlete"}</button>
      {(state || !athlete) && <Msg state={state} />}
    </form>
  );
}

const DELETES = { activity: deleteActivity, athlete: deleteAthlete, admin: removeAdmin, request: declineMember };
export function DeleteButton({ kind, id, what, label = "Delete" }: { kind: keyof typeof DELETES; id: string; what: string; label?: string }) {
  return (
    <form action={DELETES[kind]} onSubmit={(e) => { if (!confirm(`${label} ${what}?${kind === "request" ? "" : " This can't be undone."}`)) e.preventDefault(); }}>
      <input type="hidden" name="id" value={id} />
      <button className="txt del" aria-label={`${label} ${what}`}>{label}</button>
    </form>
  );
}

export function InviteLink({ code }: { code: string }) {
  const [url, setUrl] = useState(`/admin/signup?code=${code}`);
  const [copied, setCopied] = useState(false);
  useEffect(() => setUrl(`${location.origin}/admin/signup?code=${code}`), [code]);
  return (
    <>
      <code>{url}</code>
      <button type="button" className="txt" style={{ justifySelf: "start" }}
        onClick={() => navigator.clipboard.writeText(url).then(() => setCopied(true), () => {})}>{copied ? "Copied" : "Copy link"}</button>
    </>
  );
}

export function JoinForm({ name }: { name: string }) {
  const { state, pending, onSubmit } = useForm(requestJoin);
  return (
    <form className="form" method="post" onSubmit={onSubmit}>
      <label className="field">Name on the board<input name="name" defaultValue={name} maxLength={40} required /></label>
      <label className="check"><input type="checkbox" name="short" defaultChecked />TSW25K (₹20)</label>
      <label className="check"><input type="checkbox" name="main" defaultChecked />Mumbai Marathon (₹101)</label>
      <Msg state={state} />
      <button className="btn" disabled={pending}>Ask to join</button>
    </form>
  );
}

export function ApproveForm({ id, name, athletes }: { id: string; name: string; athletes: { id: string; name: string }[] }) {
  const { state, pending, onSubmit } = useForm(approveMember);
  const match = athletes.find((a) => a.name.toLowerCase() === name.toLowerCase());
  return (
    <form className="form" method="post" onSubmit={onSubmit}>
      <input type="hidden" name="id" value={id} />
      <select name="athlete" aria-label={`Link ${name} to`} defaultValue={match?.id ?? ""} style={{ width: 220 }}>
        <option value="">Add as a new athlete</option>
        {athletes.map((a) => <option key={a.id} value={a.id}>This is {a.name}</option>)}
      </select>
      <button className="btn" disabled={pending}>Approve</button>
      {state?.error && <Msg state={state} />}
    </form>
  );
}
