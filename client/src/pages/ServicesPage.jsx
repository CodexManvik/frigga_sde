import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { getScorecards, listServices } from '../api.js';
import { toSentence } from '../lib/errors.js';
import { Lifecycle, TeamChip, TierGlyph } from '../components/Glyphs.jsx';
import ReadinessBar from '../components/ReadinessBar.jsx';
import Dialog from '../components/Dialog.jsx';
import ServiceForm from '../components/ServiceForm.jsx';
import { useToast } from '../components/Toasts.jsx';

const COLUMNS = [
  { key: 'name', label: 'Name' },
  { key: 'ownerTeam', label: 'Team' },
  { key: 'tier', label: 'Tier' },
  { key: 'lifecycle', label: 'Lifecycle' },
  { key: 'score', label: 'Readiness' },
];

function compare(a, b, key) {
  const x = a[key];
  const y = b[key];
  if (typeof x === 'number' && typeof y === 'number') return x - y;
  return String(x ?? '').localeCompare(String(y ?? ''), undefined, { sensitivity: 'base' });
}

function SkeletonRows() {
  return Array.from({ length: 6 }, (_, i) => (
    <tr key={i} aria-hidden="true">
      {COLUMNS.map((c) => (
        <td key={c.key}>
          <span className="skeleton-text" style={{ width: c.key === 'name' ? '70%' : '50%' }} />
        </td>
      ))}
    </tr>
  ));
}

export default function ServicesPage() {
  const toast = useToast();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tier = params.get('tier') ?? '';
  const ownerTeam = params.get('ownerTeam') ?? '';
  const q = params.get('q') ?? '';

  const [text, setText] = useState(q);
  // Keep the search box in step with the URL (e.g. the top-bar search):
  // adjust state while rendering instead of in an effect.
  const [prevQ, setPrevQ] = useState(q);
  if (q !== prevQ) {
    setPrevQ(q);
    setText(q);
  }
  const [reloadToken, setReloadToken] = useState(0);
  const requestKey = `${tier}|${ownerTeam}|${q}|${reloadToken}`;
  // The last answer, tagged with the request it answers. While a newer
  // request is in flight the list shows as loading (keeping the old rows).
  const [answer, setAnswer] = useState({ key: null, status: 'loading', list: [] });
  const services = answer.key === requestKey ? answer : { ...answer, status: 'loading' };
  const [scorecards, setScorecards] = useState(new Map());
  const [teams, setTeams] = useState([]);
  const [totalCount, setTotalCount] = useState(null);
  const [sort, setSort] = useState({ key: 'name', dir: 'asc' });
  const [adding, setAdding] = useState(false);


  const setFilter = useCallback(
    (key, value) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (value) next.set(key, value);
          else next.delete(key);
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  // Debounce typing into ?q.
  useEffect(() => {
    if (text.trim() === q) return undefined;
    const timer = setTimeout(() => setFilter('q', text.trim()), 250);
    return () => clearTimeout(timer);
  }, [text, q, setFilter]);

  // Scores and the team list do not depend on the filters: load once.
  useEffect(() => {
    getScorecards()
      .then((cards) => setScorecards(new Map(cards.map((c) => [c.slug, c]))))
      .catch((err) => toast.error(err));
    listServices()
      .then((all) => {
        setTotalCount(all.length);
        setTeams([...new Set(all.map((s) => s.ownerTeam))].sort());
      })
      .catch(() => {
        /* the filtered request below reports the error */
      });
  }, [toast]);

  const loadServices = useCallback(
    (signal) => {
      return listServices({ tier, ownerTeam, q }, { signal })
        .then((list) => setAnswer({ key: requestKey, status: 'ready', list }))
        .catch((err) => {
          if (err.name === 'AbortError') return;
          setAnswer({ key: requestKey, status: 'error', list: [], error: toSentence(err) });
          toast.error(err);
        });
    },
    [tier, ownerTeam, q, requestKey, toast],
  );

  useEffect(() => {
    const controller = new AbortController();
    loadServices(controller.signal);
    return () => controller.abort();
  }, [loadServices]);

  const rows = useMemo(() => {
    const withScores = services.list.map((service) => {
      const card = scorecards.get(service.slug);
      return { ...service, card, score: card ? card.score : -1 };
    });
    const sorted = [...withScores].sort((a, b) => compare(a, b, sort.key) || compare(a, b, 'name'));
    return sort.dir === 'asc' ? sorted : sorted.reverse();
  }, [services.list, scorecards, sort]);

  const filtered = Boolean(tier || ownerTeam || q);

  function toggleSort(key) {
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }));
  }

  function clearFilters() {
    setText('');
    setParams({}, { replace: true });
  }

  return (
    <div className="page">
      <div className="page__header">
        <div>
          <h1>Services</h1>
          <p className="page__intro">Every station on the network, with its owner and readiness.</p>
        </div>
        <button type="button" className="btn btn--primary" onClick={() => setAdding(true)}>
          <span aria-hidden="true">+</span> New service
        </button>
      </div>

      <form className="filter-bar" role="search" onSubmit={(e) => e.preventDefault()}>
        <div className="field">
          <label htmlFor="filter-q">Search</label>
          <input
            id="filter-q"
            type="search"
            className="input"
            placeholder="Name, slug or description"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="filter-tier">Tier</label>
          <select id="filter-tier" value={tier} onChange={(e) => setFilter('tier', e.target.value)}>
            <option value="">All tiers</option>
            <option value="1">Tier 1</option>
            <option value="2">Tier 2</option>
            <option value="3">Tier 3</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="filter-team">Team</label>
          <select id="filter-team" value={ownerTeam} onChange={(e) => setFilter('ownerTeam', e.target.value)}>
            <option value="">All teams</option>
            {teams.map((team) => (
              <option key={team} value={team}>
                {team}
              </option>
            ))}
          </select>
        </div>
        {filtered && (
          <button type="button" className="btn" onClick={clearFilters}>
            Clear filters
          </button>
        )}
      </form>

      {services.status === 'error' && (
        <div className="empty-state">
          <h2>Services could not load</h2>
          <p>{services.error}</p>
          <button type="button" className="btn" onClick={() => setReloadToken((t) => t + 1)}>
            Try again
          </button>
        </div>
      )}

      {services.status !== 'error' && (
        <div className="table-wrap">
          <table className="table">
            <caption className="visually-hidden">
              Services{filtered ? ' matching the filters' : ''}, sorted by {sort.key} ({sort.dir}ending)
            </caption>
            <thead>
              <tr>
                {COLUMNS.map((col) => (
                  <th
                    key={col.key}
                    scope="col"
                    aria-sort={sort.key === col.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                  >
                    <button type="button" className="th-sort" onClick={() => toggleSort(col.key)}>
                      {col.label}
                      <span aria-hidden="true" className="th-sort__mark">
                        {sort.key === col.key ? (sort.dir === 'asc' ? '▲' : '▼') : '↕'}
                      </span>
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody aria-busy={services.status === 'loading'}>
              {services.status === 'loading' && services.list.length === 0 && <SkeletonRows />}
              {rows.map((service) => (
                <tr key={service.slug}>
                  <td>
                    <Link to={`/services/${service.slug}`} className="table__name">
                      {service.name}
                    </Link>
                    <span className="mono muted table__slug">{service.slug}</span>
                  </td>
                  <td>
                    <TeamChip team={service.ownerTeam} />
                  </td>
                  <td>
                    <TierGlyph tier={service.tier} />
                  </td>
                  <td>
                    <Lifecycle value={service.lifecycle} />
                  </td>
                  <td>
                    {service.card ? (
                      <span className="score-cell">
                        <ReadinessBar results={service.card.results} compact />
                        <span>
                          {service.card.passed} of {service.card.applicable} pass
                        </span>
                      </span>
                    ) : (
                      <span className="muted">Not scored</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {services.status === 'ready' && rows.length === 0 && (
            <div className="empty-state">
              {filtered && totalCount !== 0 ? (
                <>
                  <h2>No services match these filters</h2>
                  <p>Try another search, or clear the filters to see every service.</p>
                  <button type="button" className="btn" onClick={clearFilters}>
                    Clear filters
                  </button>
                </>
              ) : (
                <>
                  <h2>No services yet</h2>
                  <p>
                    Add one with “New service”, or load the demo data with{' '}
                    <code className="mono">npm --prefix server run seed</code>.
                  </p>
                </>
              )}
            </div>
          )}
        </div>
      )}

      <Dialog open={adding} onClose={() => setAdding(false)} title="New service" width={720}>
        <ServiceForm
          onCancel={() => setAdding(false)}
          onSaved={(service) => {
            setAdding(false);
            toast.success(`${service.name} was added.`);
            navigate(`/services/${service.slug}`);
          }}
        />
      </Dialog>
    </div>
  );
}
