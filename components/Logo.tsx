import { Hat } from "./Festive";

// Three-lane lettering: each letter is one stroke painted three times, like lane lines.
const D = "M9 91V9H40a22 22 0 0 1 0 44H9M34 53L62 91 M84 91V9h31a22 22 0 0 1 0 44H84M109 53l28 38 M212 22A41 41 0 1 0 212 78";
export function Logo() {
  return (
    <svg className="logo" viewBox="0 0 224 100" role="img" aria-label="RRC">
      <g fill="none" strokeLinejoin="round">
        <path d={D} stroke="currentColor" strokeWidth="18" />
        <path d={D} stroke="var(--infield)" strokeWidth="11" />
        <path d={D} stroke="currentColor" strokeWidth="4.5" />
      </g>
      <g className="logohat" transform="rotate(-14 20 0)"><Hat x={-14} y={-34} width={62} height={50} /></g>
    </svg>
  );
}
