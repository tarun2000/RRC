/** Santa hat at Christmas, party hat at New Year, nothing the rest of the time (see season.css). */
export function Hat(p: { x?: number; y?: number; width?: number; height?: number }) {
  return (
    <svg className="hat" viewBox="0 0 30 24" aria-hidden="true" {...p}>
      <g className="hat-santa">
        <path d="M4 18C4 9 9 2.5 16 3c4.5.3 7.5 3.5 9.5 8.5l-3.5.8c-.8-1.6-1.6-2.6-2.6-3 1.6 3 2.4 5.8 2.6 8.7z" fill="#e4262f" />
        <rect x="1.5" y="16.5" width="23" height="6" rx="3" fill="#fff" />
        <circle cx="25.5" cy="13" r="3.2" fill="#fff" />
      </g>
      <g className="hat-party">
        <path d="M13 3l9 19.5H4z" fill="#ff4f8b" />
        <path d="M9.9 9.7l7.3 2.4 1.7 3.7-11.2-1.3zM6.2 17.7l14.5 2 1.3 2.8H4z" fill="#ffd43b" />
        <circle cx="13" cy="3.3" r="2.8" fill="#6fe3ff" />
      </g>
    </svg>
  );
}

/** A string of lights hung along the top of the page. */
export function Lights() {
  return (
    <div className="lights" aria-hidden="true">
      {Array.from({ length: 48 }, (_, i) => (
        <svg key={i} width="64" height="38" viewBox="0 0 64 38">
          <path d="M0 0Q32 24 64 0" fill="none" stroke="#0a1f18" strokeWidth="2" />
          <g className={`bulb k${i % 5}`}><rect x="29.5" y="10" width="5" height="5" rx="1" fill="#0a1f18" /><path d="M32 14c4 3 5 7 5 9.5a5 5 0 0 1-10 0c0-2.5 1-6.5 5-9.5z" /></g>
        </svg>
      ))}
    </div>
  );
}
