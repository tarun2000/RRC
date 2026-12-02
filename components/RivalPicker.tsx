"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

export function RivalPicker({ board, a, b, athletes }: { board: string; a: string; b: string; athletes: { id: string; name: string }[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const go = (na: string, nb: string) => start(() => router.push(`/rivals?board=${board}&a=${na}&b=${nb}`, { scroll: false }));
  const select = (label: string, value: string, other: string, on: (v: string) => void) => (
    <select key={label} aria-label={label} value={value} onChange={(e) => on(e.target.value)}>
      {athletes.map((x) => <option key={x.id} value={x.id} disabled={x.id === other}>{x.name}</option>)}
    </select>
  );
  return (
    <div className="picker" aria-busy={pending}>
      {select("First athlete", a, b, (v) => go(v, b))}
      <span>against</span>
      {select("Second athlete", b, a, (v) => go(a, v))}
    </div>
  );
}
