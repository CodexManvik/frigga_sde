// Legend chip for the map, bottom left.
export default function Legend() {
  return (
    <div className="legend" aria-label="Map legend">
      <span className="legend__item">
        <svg width="22" height="22" viewBox="0 0 32 32" aria-hidden="true">
          <circle cx="16" cy="16" r="14" fill="var(--surface)" stroke="var(--ink)" strokeWidth="3" />
          <circle cx="16" cy="16" r="7.5" fill="var(--surface)" stroke="var(--ink)" strokeWidth="3" />
        </svg>
        Interchange = tier 1
      </span>
      <span className="legend__item">
        <svg width="34" height="10" viewBox="0 0 34 10" aria-hidden="true">
          <path d="M3 5h28" stroke="var(--muted)" strokeWidth="5" strokeLinecap="round" strokeDasharray="0.1 9" />
        </svg>
        Dotted = non-critical
      </span>
      <span className="legend__item">
        <svg width="22" height="22" viewBox="0 0 32 32" aria-hidden="true">
          <circle cx="16" cy="16" r="15" fill="var(--red)" />
          <text x="16" y="16" dy="0.35em" textAnchor="middle" className="station__hop">
            2
          </text>
        </svg>
        Red disc = affected (number = hops)
      </span>
      <span className="legend__item legend__item--hint">
        <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
          <circle cx="11" cy="11" r="5" fill="var(--surface)" stroke="var(--rail)" strokeWidth="2.5" />
        </svg>
        Drag a station's side dot onto another to add a dependency
      </span>
    </div>
  );
}
