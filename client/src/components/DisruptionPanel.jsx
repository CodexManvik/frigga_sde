import { useId } from 'react';
import { Link } from 'react-router-dom';
import { TeamChip } from './Glyphs.jsx';
import { HOP_MS } from '../lib/motion.js';

function plural(n, one, many) {
  return `${n} ${n === 1 ? one : many}`;
}

// The right-hand panel on the map: controls, then the affected stops in hop
// order along a vertical red line, each with owner, on-call and runbook.
export default function DisruptionPanel({
  selected, // service object or null
  servicesBySlug,
  blast, // { status: 'idle' | 'loading' | 'ready' | 'error', affected: [], error }
  depth,
  criticalOnly,
  onDepthChange,
  onCriticalOnlyChange,
  onClear,
  onRetry,
}) {
  const uid = useId();

  return (
    <aside className="disruption" aria-labelledby={`${uid}-title`}>
      <div className="disruption__head">
        <h2 id={`${uid}-title`}>Disruption</h2>
        <div className="disruption__controls">
          <div className="field">
            <label htmlFor={`${uid}-depth`}>
              Depth: <strong>{depth}</strong> {depth === 1 ? 'hop' : 'hops'}
            </label>
            <input
              id={`${uid}-depth`}
              type="range"
              min="1"
              max="10"
              step="1"
              value={depth}
              onChange={(e) => onDepthChange(Number(e.target.value))}
              aria-valuetext={`${depth} ${depth === 1 ? 'hop' : 'hops'}`}
            />
          </div>
          <label className="checkbox">
            <input
              type="checkbox"
              checked={criticalOnly}
              onChange={(e) => onCriticalOnlyChange(e.target.checked)}
            />
            Critical dependencies only
          </label>
        </div>
      </div>

      <div className="disruption__body" aria-live="polite" aria-busy={blast.status === 'loading'}>
        {!selected && (
          <div className="disruption__empty">
            <p className="disruption__empty-title">Click a station to see what it takes down.</p>
            <p className="muted">You can also tab to a station and press Enter.</p>
          </div>
        )}

        {selected && (
          <>
            <div className="disruption__summary">
              <p>
                <strong>{selected.name}</strong> disrupted
                {blast.status === 'ready' && <> · {plural(blast.affected.length, 'station', 'stations')} affected</>}
              </p>
              <button type="button" className="btn btn--small" onClick={onClear}>
                Clear <span className="muted">(Esc)</span>
              </button>
            </div>

            {blast.status === 'loading' && (
              <ol className="stops" aria-label="Loading affected stations">
                {[0, 1, 2].map((i) => (
                  <li key={i} className="stop stop--skeleton">
                    <span className="stop__disc skeleton-station" />
                    <span className="stop__body">
                      <span className="skeleton-text" style={{ width: '60%' }} />
                      <span className="skeleton-text" style={{ width: '40%', marginTop: 8 }} />
                    </span>
                  </li>
                ))}
              </ol>
            )}

            {blast.status === 'error' && (
              <div className="disruption__empty">
                <p>{blast.error}</p>
                <button type="button" className="btn btn--small" onClick={onRetry}>
                  Try again
                </button>
              </div>
            )}

            {blast.status === 'ready' && blast.affected.length === 0 && (
              <div className="disruption__empty">
                <p className="disruption__empty-title">
                  Nothing depends on {selected.name}
                  {criticalOnly || depth < 10 ? ' within these settings' : ''}.
                </p>
                <p className="muted">Its failure stays contained.</p>
              </div>
            )}

            {blast.status === 'ready' && blast.affected.length > 0 && (
              <ol className="stops" aria-label={`Stations affected by ${selected.name}, nearest first`}>
                {blast.affected.map((stop) => {
                  const service = servicesBySlug.get(stop.slug) ?? {};
                  return (
                    <li key={stop.slug} className="stop" style={{ '--delay': `${stop.hops * HOP_MS}ms` }}>
                      <span className="stop__disc" aria-hidden="true">
                        {stop.hops}
                      </span>
                      <div className="stop__body">
                        <p className="stop__title">
                          <Link to={`/services/${stop.slug}`}>{stop.name}</Link>
                          <span className="visually-hidden">
                            , {plural(stop.hops, 'stop', 'stops')} away
                          </span>
                        </p>
                        <p className="stop__meta">
                          <span className="mono muted">{stop.slug}</span> · Tier {stop.tier} ·{' '}
                          {plural(stop.hops, 'hop', 'hops')}
                        </p>
                        {service.ownerTeam && <TeamChip team={service.ownerTeam} />}
                        <dl className="stop__facts">
                          <dt>On-call</dt>
                          <dd>{service.onCall || <span className="muted">Not set</span>}</dd>
                          <dt>Runbook</dt>
                          <dd>
                            {service.runbookUrl ? (
                              <a href={service.runbookUrl} target="_blank" rel="noreferrer">
                                Open runbook<span className="visually-hidden"> for {stop.name}</span>
                              </a>
                            ) : (
                              <span className="muted">Not set</span>
                            )}
                          </dd>
                        </dl>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
