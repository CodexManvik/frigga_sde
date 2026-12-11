import { useState } from 'react';
import { Link } from 'react-router-dom';
import ConnectDialog from './ConnectDialog.jsx';

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

function Track({ from, to, namesBySlug, dashed }) {
  return (
    <span className="drift-track">
      <span className="drift-track__name">{namesBySlug.get(from) ?? from}</span>
      <svg className="drift-track__line" width="44" height="10" viewBox="0 0 44 10" aria-hidden="true">
        <path
          d="M2 5h34"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={dashed ? '0.1 8' : undefined}
        />
        <path d="M34 1l6 4-6 4" fill="none" stroke="currentColor" strokeWidth="2" />
      </svg>
      <span className="visually-hidden"> depends on </span>
      <span className="drift-track__name">{namesBySlug.get(to) ?? to}</span>
    </span>
  );
}

// The declared map against observed traffic (POST /api/traces).
// drift: GET /api/drift. onChanged reloads after a call is added to the map.
export default function DriftPanel({ drift, namesBySlug, onChanged }) {
  const [pending, setPending] = useState(null);
  if (!drift) return null;

  if (!drift.observing) {
    return (
      <section className="drift card" aria-labelledby="drift-title">
        <h2 id="drift-title">Map against traffic</h2>
        <p className="muted">
          No traffic in the last {plural(drift.windowDays, 'day', 'days')}. Send spans to{' '}
          <code className="mono">POST /api/traces</code> and this compares what services actually call with what the
          map says.
        </p>
      </section>
    );
  }

  const clean = drift.undeclared.length === 0 && drift.stale.length === 0;

  return (
    <section className="drift card" aria-labelledby="drift-title">
      <div className="drift__head">
        <h2 id="drift-title">Map against traffic</h2>
        <p className="muted">
          Last {plural(drift.windowDays, 'day', 'days')}: traffic confirms {plural(drift.confirmed, 'dependency', 'dependencies')}
          {clean ? ', and the map matches it.' : '.'}
        </p>
      </div>

      {drift.undeclared.length > 0 && (
        <div className="drift__group">
          <h3>Calls the map is missing</h3>
          <p className="muted">
            These happen in production but are not on the map, so a blast radius would miss them.
          </p>
          <ul className="drift__list">
            {drift.undeclared.map((call) => (
              <li key={`${call.from}>${call.to}`} className="drift__row">
                <Track from={call.from} to={call.to} namesBySlug={namesBySlug} dashed />
                <span className="drift__meta">{plural(call.calls, 'call', 'calls')}</span>
                {call.inCatalog ? (
                  <button
                    type="button"
                    className="btn btn--small"
                    onClick={() => setPending({ from: call.from, to: call.to })}
                  >
                    Add to map
                  </button>
                ) : (
                  <span className="drift__meta">Service not in the catalog</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {drift.stale.length > 0 && (
        <div className="drift__group">
          <h3>Dependencies with no traffic</h3>
          <p className="muted">On the map, but nothing called them in this window. Check they are still real.</p>
          <ul className="drift__list">
            {drift.stale.map((dep) => (
              <li key={`${dep.from}>${dep.to}`} className="drift__row">
                <Track from={dep.from} to={dep.to} namesBySlug={namesBySlug} dashed={!dep.critical} />
                <span className="drift__meta">
                  {dep.critical ? 'Critical' : 'Non-critical'}, {dep.type}
                </span>
                <Link to={`/services/${dep.from}`} className="btn btn--small">
                  Review
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      <ConnectDialog
        key={pending ? `${pending.from}>${pending.to}` : 'none'}
        pending={pending}
        namesBySlug={namesBySlug}
        onClose={() => setPending(null)}
        onAdded={() => {
          setPending(null);
          onChanged();
        }}
      />
    </section>
  );
}
