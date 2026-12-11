import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { addDependency, getScorecard, getService, listServices, removeDependency } from '../api.js';
import { toSentence } from '../lib/errors.js';
import { Lifecycle, TeamChip, TierGlyph } from '../components/Glyphs.jsx';
import { CycleLoop, StripMap } from '../components/StripMap.jsx';
import ReadinessBar from '../components/ReadinessBar.jsx';
import ServiceForm from '../components/ServiceForm.jsx';
import ConfirmDelete from '../components/ConfirmDelete.jsx';
import { useToast } from '../components/Toasts.jsx';

function DetailSkeleton() {
  return (
    <div className="page" aria-busy="true" aria-label="Loading service">
      <span className="skeleton-text" style={{ width: 240, height: 24 }} />
      <div className="card detail-section" style={{ height: 160 }}>
        <span className="skeleton-text" style={{ width: '40%' }} />
      </div>
      <div className="card detail-section" style={{ height: 120 }}>
        <span className="skeleton-text" style={{ width: '30%' }} />
      </div>
    </div>
  );
}

function UrlValue({ url }) {
  if (!url) return <span className="muted">Not set</span>;
  return (
    <a href={url} target="_blank" rel="noreferrer" className="mono">
      {url}
    </a>
  );
}

export default function ServiceDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [state, setState] = useState({ status: 'loading' });
  const [allServices, setAllServices] = useState([]);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [cycle, setCycle] = useState(null);
  const [newDep, setNewDep] = useState({ to: '', type: 'sync', critical: true });
  const [adding, setAdding] = useState(false);

  const load = useCallback(
    () =>
      Promise.all([getService(slug), getScorecard(slug)])
        .then(([service, scorecard]) => setState({ status: 'ready', service, scorecard }))
        .catch((err) => {
          if (err.code === 'NOT_FOUND') {
            setState({ status: 'missing' });
          } else {
            setState({ status: 'error', error: toSentence(err) });
            toast.error(err);
          }
        }),
    [slug, toast],
  );

  // The route remounts this page for each slug (see App.jsx), so all local
  // state starts fresh and the effect only has to load.
  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    listServices()
      .then(setAllServices)
      .catch(() => {
        /* the add-dependency picker stays empty; load() reports API errors */
      });
  }, [slug]);

  const bySlug = useMemo(() => new Map(allServices.map((s) => [s.slug, s])), [allServices]);
  const namesBySlug = useMemo(() => new Map(allServices.map((s) => [s.slug, s.name])), [allServices]);

  if (state.status === 'loading') return <DetailSkeleton />;

  if (state.status === 'missing') {
    return (
      <div className="page">
        <div className="empty-state">
          <h1>No service called “{slug}”</h1>
          <p>It may have been deleted or renamed.</p>
          <Link to="/services">Back to services</Link>
        </div>
      </div>
    );
  }

  if (state.status === 'error') {
    return (
      <div className="page">
        <div className="empty-state">
          <h1>This service could not load</h1>
          <p>{state.error}</p>
          <button type="button" className="btn" onClick={() => {
              setState({ status: 'loading' });
              load();
            }}>
            Try again
          </button>
        </div>
      </div>
    );
  }

  const { service, scorecard } = state;
  // Strip-map stops carry the owner team so their rings use the team colour.
  const withTeam = (link) => ({ ...link, ownerTeam: bySlug.get(link.slug)?.ownerTeam });
  const dependents = service.dependedOnBy.map(withTeam);
  const dependencies = service.dependsOn.map(withTeam);

  const alreadyDependsOn = new Set(service.dependsOn.map((d) => d.slug));
  const options = allServices.filter((s) => s.slug !== service.slug && !alreadyDependsOn.has(s.slug));

  const results = scorecard?.results ?? [];
  const applicable = results.filter((r) => r.status !== 'na');
  const notApplicable = results.filter((r) => r.status === 'na');

  async function handleRemove(link, side) {
    const from = side === 'left' ? link.slug : service.slug;
    const to = side === 'left' ? service.slug : link.slug;
    try {
      await removeDependency(link.id);
      toast.success(`${from} no longer depends on ${to}.`);
      load();
    } catch (err) {
      toast.error(err);
    }
  }

  async function handleAdd(event) {
    event.preventDefault();
    if (!newDep.to) {
      toast.error('Choose the service this one depends on.');
      return;
    }
    setAdding(true);
    setCycle(null);
    try {
      await addDependency({ from: service.slug, ...newDep });
      toast.success(`${service.slug} now depends on ${newDep.to}.`);
      setNewDep({ to: '', type: 'sync', critical: true });
      load();
    } catch (err) {
      if (err.code === 'CYCLE_DETECTED' && Array.isArray(err.details[0]?.cycle)) {
        setCycle(err.details[0].cycle);
      } else {
        toast.error(err);
      }
    } finally {
      setAdding(false);
    }
  }

  return (
    <div className="page detail">
      <p className="breadcrumb">
        <Link to="/services">Services</Link> <span aria-hidden="true">/</span>{' '}
        <span className="mono">{service.slug}</span>
      </p>

      <div className="page__header">
        <div>
          <h1>{service.name}</h1>
          <div className="detail__badges">
            <TierGlyph tier={service.tier} />
            <TeamChip team={service.ownerTeam} />
            <Lifecycle value={service.lifecycle} />
          </div>
        </div>
        <div className="detail__actions">
          <Link to="/" className="btn">
            Show on map
          </Link>
          <button type="button" className="btn btn--danger" onClick={() => setDeleting(true)}>
            Delete
          </button>
        </div>
      </div>

      {service.description && <p className="detail__description">{service.description}</p>}

      <section className="card detail-section" aria-labelledby="line-title">
        <h2 id="line-title">On the line</h2>
        <StripMap
          service={service}
          dependents={dependents}
          dependencies={dependencies}
          onRemove={handleRemove}
        />

        <form className="add-dep" onSubmit={handleAdd}>
          <h3>Add a dependency</h3>
          <div className="add-dep__row">
            <div className="field">
              <label htmlFor="dep-to">{service.name} depends on</label>
              <select
                id="dep-to"
                value={newDep.to}
                onChange={(e) => setNewDep((d) => ({ ...d, to: e.target.value }))}
              >
                <option value="">Choose a service</option>
                {options.map((s) => (
                  <option key={s.slug} value={s.slug}>
                    {s.name} ({s.slug})
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="dep-type">Type</label>
              <select
                id="dep-type"
                value={newDep.type}
                onChange={(e) => setNewDep((d) => ({ ...d, type: e.target.value }))}
              >
                <option value="sync">Sync</option>
                <option value="async">Async</option>
                <option value="datastore">Datastore</option>
              </select>
            </div>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={newDep.critical}
                onChange={(e) => setNewDep((d) => ({ ...d, critical: e.target.checked }))}
              />
              Critical (if it fails, {service.name} fails)
            </label>
            <button type="submit" className="btn btn--primary" disabled={adding}>
              {adding ? 'Adding…' : 'Add dependency'}
            </button>
          </div>
        </form>

        {cycle && (
          <div className="cycle-error" role="alert">
            <p>
              <strong>That dependency would create a loop.</strong> Remove one dependency in this loop.
            </p>
            <CycleLoop cycle={cycle} namesBySlug={namesBySlug} />
            <button type="button" className="btn btn--small" onClick={() => setCycle(null)}>
              Dismiss
            </button>
          </div>
        )}
      </section>

      <section className="card detail-section" aria-labelledby="details-title">
        <div className="section-header">
          <h2 id="details-title">Details</h2>
          {!editing && (
            <button type="button" className="btn btn--small" onClick={() => setEditing(true)}>
              Edit
            </button>
          )}
        </div>
        {editing ? (
          <ServiceForm
            service={service}
            onCancel={() => setEditing(false)}
            onSaved={() => {
              setEditing(false);
              toast.success(`${service.name} was updated.`);
              load();
            }}
          />
        ) : (
          <dl className="facts">
            <dt>Owner team</dt>
            <dd>
              <TeamChip team={service.ownerTeam} />
            </dd>
            <dt>On-call</dt>
            <dd>{service.onCall || <span className="muted">Not set</span>}</dd>
            <dt>Repository</dt>
            <dd>
              <UrlValue url={service.repoUrl} />
            </dd>
            <dt>Runbook</dt>
            <dd>
              <UrlValue url={service.runbookUrl} />
            </dd>
            <dt>Tags</dt>
            <dd>{service.tags?.length ? service.tags.join(', ') : <span className="muted">None</span>}</dd>
          </dl>
        )}
      </section>

      <section className="card detail-section" aria-labelledby="score-title">
        <div className="section-header">
          <h2 id="score-title">Readiness</h2>
          <span className="score-cell">
            <ReadinessBar results={results} />
            <strong>
              {scorecard.passed} of {scorecard.applicable} rules pass
            </strong>
          </span>
        </div>
        <ul className="checklist">
          {applicable.map((rule) => (
            <li key={rule.id} className={`checklist__item checklist__item--${rule.status}`}>
              <span className="checklist__mark" aria-hidden="true">
                {rule.status === 'pass' ? '✓' : '✕'}
              </span>
              <span>
                <strong>{rule.status === 'pass' ? 'Passes' : 'Fails'}:</strong> {rule.description}
              </span>
            </li>
          ))}
        </ul>
        {notApplicable.length > 0 && (
          <p className="muted checklist__na">
            Does not apply to this service: {notApplicable.map((r) => r.description.toLowerCase()).join('; ')}.
          </p>
        )}
      </section>

      <ConfirmDelete
        open={deleting}
        service={service}
        onClose={() => setDeleting(false)}
        onDeleted={() => {
          setDeleting(false);
          toast.success(`${service.name} was deleted.`);
          navigate('/services');
        }}
      />
    </div>
  );
}
