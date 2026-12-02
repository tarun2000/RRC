export function initials(name: string) {
  const w = name.split(/\s+/);
  return ((w[0]?.[0] ?? "") + (w.length > 1 ? w[w.length - 1][0] : w[0]?.[1] ?? "")).toUpperCase();
}

/** Decorative: the name is always written beside it. */
export function Avatar({ name, photo }: { name: string; photo: string | null }) {
  return (
    <span className="avatar" aria-hidden="true">
      {/* Already 192px and ~10 KB, so the image optimizer would only add work. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {photo ? <img src={`/photo/${photo}`} alt="" width={192} height={192} /> : initials(name)}
    </span>
  );
}
