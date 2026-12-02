"use client";
import { useOptimistic, useState, useTransition } from "react";
import { setRepeatWins } from "@/app/admin/actions";

export function RepeatToggle({ on }: { on: boolean }) {
  const [shown, show] = useOptimistic(on);
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  return (
    <div className="switchrow">
      <button type="button" role="switch" aria-checked={shown} aria-labelledby="repeat-label" aria-describedby="repeat-note" className="switch" disabled={pending}
        onClick={() => start(async () => {
          setFailed(false);
          show(!on);
          try { await setRepeatWins(!on); } catch { setFailed(true); }
        })}><span /></button>
      <div>
        <b id="repeat-label">Same athlete can win more than one week</b>
        <p id="repeat-note">{shown
          ? "On. Whoever has the most time wins the week, even if they have won before."
          : "Off. Earlier winners stay on the weekly board without a position, and the next best wins."} Weeks you have confirmed don’t change.</p>
        {failed && <p className="msg err" role="alert">That didn’t save. Try again.</p>}
      </div>
    </div>
  );
}
