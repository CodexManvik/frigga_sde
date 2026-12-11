import { Link } from 'react-router-dom';
import { teamColor } from '../lib/teamColor.js';

function StationMark({ tier, color, centre = false }) {
  const size = centre ? 40 : 28;
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="strip__mark">
      {tier === 1 ? (
        <>
          <circle cx="16" cy="16" r="14" fill="var(--surface)" stroke={color} strokeWidth="3" />
          <circle cx="16" cy="16" r="7.5" fill="var(--surface)" stroke={color} strokeWidth="3" />
        </>
      ) : (
        <circle cx="16" cy="16" r="11" fill="var(--surface)" stroke={color} strokeWidth="5" />
      )}
    </svg>
  );
}

function Stop({ link, side, centreName, onRemove }) {
  // side 'left': link.slug depends on the centre; 'right': the centre depends on link.slug.
  const label =
    side === 'left'
      ? `Remove dependency: ${link.slug} on ${centreName}`
      : `Remove dependency: ${centreName} on ${link.slug}`;
  return (
    <li className={`strip__stop${link.critical ? '' : ' strip__stop--dotted'}`}>
      <span className="strip__track" aria-hidden="true" />
      <StationMark tier={link.tier} color={link.ownerTeam ? teamColor(link.ownerTeam) : 'var(--muted)'} />
      <Link to={`/services/${link.slug}`} className="strip__name">
        {link.name}
      </Link>
      <span className="strip__meta">
        {link.type}
        {link.critical ? '' : ' · non-critical'}
      </span>
      {onRemove && (
        <button type="button" className="btn btn--small" onClick={() => onRemove(link, side)} aria-label={label}>
          Remove
        </button>
      )}
    </li>
  );
}

// A horizontal line through one service: dependents are stops on the left,
// the service is the centre station, dependencies are stops on the right.
export function StripMap({ service, dependents, dependencies, onRemove }) {
  return (
    <div className="strip" role="group" aria-label={`Dependencies of ${service.name}`}>
      <div className="strip__side">
        <h3>Depended on by</h3>
        {dependents.length === 0 ? (
          <p className="muted strip__none">Nothing depends on {service.name}.</p>
        ) : (
          <ul className="strip__stops strip__stops--left">
            {dependents.map((link) => (
              <Stop key={link.id} link={link} side="left" centreName={service.slug} onRemove={onRemove} />
            ))}
          </ul>
        )}
      </div>

      <div className="strip__centre">
        <StationMark tier={service.tier} color={teamColor(service.ownerTeam)} centre />
        <strong>{service.name}</strong>
        <span className="mono muted">{service.slug}</span>
      </div>

      <div className="strip__side">
        <h3>Depends on</h3>
        {dependencies.length === 0 ? (
          <p className="muted strip__none">{service.name} depends on nothing.</p>
        ) : (
          <ul className="strip__stops strip__stops--right">
            {dependencies.map((link) => (
              <Stop key={link.id} link={link} side="right" centreName={service.slug} onRemove={onRemove} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

// A refused cycle, drawn as a loop of stations: checkout → payments → ledger → checkout.
export function CycleLoop({ cycle, namesBySlug }) {
  const stations = cycle.slice(0, -1); // the last entry repeats the first
  return (
    <div className="loop" role="group" aria-label={`Cycle: ${cycle.join(' then ')}`}>
      <ol className="loop__stops">
        {stations.map((slug, i) => (
          <li key={`${slug}-${i}`} className="loop__stop">
            <span className="loop__ring" aria-hidden="true" />
            <span className="loop__name">{namesBySlug.get(slug) ?? slug}</span>
            <span className="mono muted">{slug}</span>
            <span className="loop__arrow" aria-hidden="true">
              →
            </span>
          </li>
        ))}
        <li className="loop__stop loop__stop--back">
          <span className="loop__ring" aria-hidden="true" />
          <span className="loop__name">back to {namesBySlug.get(cycle[0]) ?? cycle[0]}</span>
        </li>
      </ol>
      <p className="mono loop__path">{cycle.join(' → ')}</p>
    </div>
  );
}
