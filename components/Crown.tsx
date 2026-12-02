export function Crown({ label = "Winner" }: { label?: string }) {
  return (
    <svg className="crown" viewBox="0 0 24 18" role="img" aria-label={label}>
      <path d="M1.5 3.5 7 8.5 12 .8l5 7.7 5.5-5L20.4 13H3.6zM3.6 14.8h16.8V18H3.6z" />
    </svg>
  );
}
