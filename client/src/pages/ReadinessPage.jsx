import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getDrift, getScorecards } from '../api.js';
import DriftPanel from '../components/DriftPanel.jsx';
import { toSentence } from '../lib/errors.js';
import { TierGlyph } from '../components/Glyphs.jsx';
import ReadinessBar from '../components/ReadinessBar.jsx';
import { useToast } from '../components/Toasts.jsx';

function SkeletonRows() {
  return (
    <ul className="readiness-list" aria-hidden="true">
      {Array.from({ length: 6 }, (_, i) => (
        <li key={i} className="readiness-row">
          <span className="skeleton-text" style={{ width: 160 }} />
          <span className="skeleton-text" style={{ width: 190 }} />
          <span className="skeleton-text" style={{ width: '60%' }} />
        </li>
      ))}
    </ul>
  );
}

// Every scorecard, worst first (the API sorts them), for the weekly review.
export default function ReadinessPage() {
  const toast = useToast();
  const [state, setState] = useState({ status: 'loading', rows: [] });

  const load = useCallback(
    () =>
      Promise.all([getScorecards(), getDrift().catch(() => null)])
        .then(([cards, drift]) =>
          setState({ status: 'ready', rows: cards.map((card) => ({ card, results: card.results })), drift }),
        )
        .catch((err) => {
          setState({ status: 'error', rows: [], error: toSentence(err) });
          toast.error(err);
        }),
    [toast],
  );

  useEffect(() => {
    load();
  }, [load]);

  const tier1 = state.rows.filter((r) => r.card.tier === 1);
  const tier1Failing = tier1.filter((r) => r.card.failed.length > 0);

  return (
    <div className="page">
      <div className="page__header">
        <div>
          <h1>Readiness</h1>
          <p className="page__intro">Every service scored against the six readiness rules, worst first.</p>
        </div>
      </div>

      {state.status === 'ready' && state.rows.length > 0 && (
        <div className="readiness-summary card">
          <span className="readiness-summary__figure" aria-hidden="true">
            {tier1Failing.length}
          </span>
          <p>
            <strong>
              {tier1Failing.length} of {tier1.length} tier-1 {tier1.length === 1 ? 'service fails' : 'services fail'} at
              least one rule.
            </strong>{' '}
            {tier1Failing.length > 0
              ? 'These are the stations an incident would hit hardest: start with them.'
              : 'Every tier-1 service passes all of its rules.'}
          </p>
        </div>
      )}

      {state.status === 'ready' && state.rows.length > 0 && (
        <DriftPanel
          drift={state.drift}
          namesBySlug={new Map(state.rows.map(({ card }) => [card.slug, card.name]))}
          onChanged={load}
        />
      )}

      {state.status === 'loading' && state.rows.length === 0 && <SkeletonRows />}

      {state.status === 'error' && (
        <div className="empty-state">
          <h2>Scorecards could not load</h2>
          <p>{state.error}</p>
          <button type="button" className="btn" onClick={() => {
              setState((s) => ({ ...s, status: 'loading' }));
              load();
            }}>
            Try again
          </button>
        </div>
      )}

      {state.status === 'ready' && state.rows.length === 0 && (
        <div className="empty-state">
          <h2>Nothing to review yet</h2>
          <p>
            Scorecards appear once services exist. Add one, or load the demo data with{' '}
            <code className="mono">npm --prefix server run seed</code>.
          </p>
        </div>
      )}

      {state.rows.length > 0 && (
        <ul className="readiness-list" aria-label="Scorecards, worst first">
          {state.rows.map(({ card, results }) => (
            <li key={card.slug} className="readiness-row">
              <div className="readiness-row__name">
                <Link to={`/services/${card.slug}`} className="table__name">
                  {card.name}
                </Link>
                <TierGlyph tier={card.tier} />
              </div>
              <div className="readiness-row__score">
                <ReadinessBar results={results} />
                <span>
                  {card.passed} of {card.applicable} pass
                </span>
              </div>
              <div className="readiness-row__failed">
                {card.failed.length === 0 ? (
                  <p className="muted">All applicable rules pass.</p>
                ) : (
                  <ul>
                    {card.failed.map((rule) => (
                      <li key={rule.id}>
                        <span className="visually-hidden">Fails: </span>
                        {rule.description}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
