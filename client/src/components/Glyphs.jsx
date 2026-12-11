import { teamColor } from '../lib/teamColor.js';

// Small shared marks. Each pairs its colour or shape with text, so colour is
// never the only signal.

export function TeamChip({ team }) {
  return (
    <span className="team-chip">
      <span className="team-chip__line" style={{ background: teamColor(team) }} aria-hidden="true" />
      {team}
    </span>
  );
}

// Tier as a station glyph: tier 1 is an interchange (double ring).
export function TierGlyph({ tier, showLabel = true }) {
  return (
    <span className="tier-glyph">
      <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
        {tier === 1 && <circle cx="11" cy="11" r="9.5" fill="none" stroke="var(--ink)" strokeWidth="2" />}
        <circle
          cx="11"
          cy="11"
          r={tier === 3 ? 4 : 6}
          fill="var(--surface)"
          stroke="var(--ink)"
          strokeWidth={tier === 3 ? 2 : 3}
        />
      </svg>
      {showLabel ? <span>Tier {tier}</span> : <span className="visually-hidden">Tier {tier}</span>}
    </span>
  );
}

const LIFECYCLE_MARK = { production: '●', experimental: '◐', deprecated: '○' };

export function Lifecycle({ value }) {
  return (
    <span className={`lifecycle lifecycle--${value}`}>
      <span aria-hidden="true">{LIFECYCLE_MARK[value] ?? '●'}</span> {value}
    </span>
  );
}

// The ServiceMap roundel mark for the rail.
export function Roundel() {
  return (
    <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true">
      <circle cx="18" cy="18" r="13" fill="none" stroke="var(--surface)" strokeWidth="5" />
      <rect x="2" y="14.5" width="32" height="7" rx="1.5" fill="var(--link)" />
    </svg>
  );
}
