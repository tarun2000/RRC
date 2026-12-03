import type { Sport } from "@/lib/challenges";
const D: Record<Sport, string> = {
  run: "M12.6 4a2 2 0 1 0 4 0a2 2 0 1 0-4 0M5 11.5l2.5-3.5 5-.5 2.2 4 4.3.8M12.2 7.8L10 13l4 3-1 5.5M9.6 14.5L8 17.5H3.5",
  swim: "M15.5 8a2 2 0 1 0 4 0a2 2 0 1 0-4 0M4 13.5L9 8l5.5 5.5M2 18c1.7 0 1.7 1.5 3.4 1.5S7 18 8.7 18s1.7 1.5 3.3 1.5S13.7 18 15.3 18s1.7 1.5 3.3 1.5S20.3 18 22 18",
  ride: "M2 16a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0M15 16a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0M5.5 16L9 8.5h6.5l3 7.5M9 8.5l3 7.5H5.5M12 16l3.5-7.5-1-3H17M7.5 8.5h3",
  football: "M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 8l3.8 2.8-1.4 4.4H9.6L8.2 10.8zM12 8V3M15.8 10.8l4.7-1.7M14.4 15.2l3 4M9.6 15.2l-3 4M8.2 10.8L3.5 9.1",
};
export function SportIcon({ sport }: { sport: Sport }) {
  return (
    <svg className="sporticon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={D[sport]} />
    </svg>
  );
}
