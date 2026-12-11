import { useEffect, useId, useRef, useState } from 'react';
import { createService, updateService } from '../api.js';

const OPTIONAL_TEXT = ['description', 'onCall', 'repoUrl', 'runbookUrl'];

const FIELDS = [
  'slug',
  'name',
  'description',
  'tier',
  'ownerTeam',
  'onCall',
  'repoUrl',
  'runbookUrl',
  'lifecycle',
  'tags',
];

function toFormState(service) {
  return {
    slug: service?.slug ?? '',
    name: service?.name ?? '',
    description: service?.description ?? '',
    tier: String(service?.tier ?? 2),
    ownerTeam: service?.ownerTeam ?? '',
    onCall: service?.onCall ?? '',
    repoUrl: service?.repoUrl ?? '',
    runbookUrl: service?.runbookUrl ?? '',
    lifecycle: service?.lifecycle ?? 'production',
    tags: (service?.tags ?? []).join(', '),
  };
}

function parseTags(text) {
  return text
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);
}

// The request body. Empty optional fields are left out: the API rejects an
// empty URL, and PATCH cannot clear a field (see client/README.md).
function toBody(form) {
  const body = {
    slug: form.slug.trim(),
    name: form.name.trim(),
    tier: Number(form.tier),
    ownerTeam: form.ownerTeam.trim(),
    lifecycle: form.lifecycle,
  };
  for (const key of OPTIONAL_TEXT) {
    if (form[key].trim()) body[key] = form[key].trim();
  }
  const tags = parseTags(form.tags);
  if (tags.length > 0) body.tags = tags;
  return body;
}

function changedFields(initial, form) {
  const before = toBody(initial);
  const after = toBody(form);
  const changes = {};
  for (const key of Object.keys(after)) {
    if (key === 'slug') continue;
    if (JSON.stringify(after[key]) !== JSON.stringify(before[key])) changes[key] = after[key];
  }
  // A field that was filled in and is now empty is cleared (null) on the server.
  for (const key of Object.keys(before)) {
    if (!(key in after)) changes[key] = null;
  }
  return changes;
}

// Splits API details into per-field messages and leftovers for the summary.
function splitErrors(err) {
  const fieldErrors = {};
  const other = [];
  for (const detail of err.details ?? []) {
    const field = String(detail.path ?? '').split('.')[0];
    if (FIELDS.includes(field)) {
      fieldErrors[field] = fieldErrors[field] ? `${fieldErrors[field]} ${detail.message}` : detail.message;
    } else if (detail.message) {
      other.push(detail.message);
    }
  }
  return { fieldErrors, other };
}

// Create and edit form for a service. Shows the API's field-level errors
// next to each field, from details[].path.
export default function ServiceForm({ service, onSaved, onCancel }) {
  const editing = Boolean(service);
  const initial = useRef(toFormState(service));
  const [form, setForm] = useState(initial.current);
  const [fieldErrors, setFieldErrors] = useState({});
  const [summary, setSummary] = useState(null);
  const [saving, setSaving] = useState(false);
  const formRef = useRef(null);
  const uid = useId();

  useEffect(() => {
    // Move focus to the first field with an error.
    const first = FIELDS.find((f) => fieldErrors[f]);
    if (first) formRef.current?.querySelector(`[name="${first}"]`)?.focus();
  }, [fieldErrors]);

  const set = (key) => (event) => setForm((f) => ({ ...f, [key]: event.target.value }));

  async function handleSubmit(event) {
    event.preventDefault();
    setSummary(null);
    setFieldErrors({});

    let request;
    if (editing) {
      const changes = changedFields(initial.current, form);
      if (Object.keys(changes).length === 0) {
        setSummary({ text: 'Nothing has changed yet. Edit a field, then save.', items: [] });
        return;
      }
      request = () => updateService(service.slug, changes);
    } else {
      request = () => createService(toBody(form));
    }

    setSaving(true);
    try {
      const saved = await request();
      onSaved(saved);
    } catch (err) {
      const { fieldErrors: perField, other } = splitErrors(err);
      setFieldErrors(perField);
      const hasFieldErrors = Object.keys(perField).length > 0;
      setSummary({
        text: hasFieldErrors ? 'Some fields need attention. Check the messages below each field.' : err.message,
        items: other,
      });
    } finally {
      setSaving(false);
    }
  }

  const fieldProps = (name) => ({
    id: `${uid}-${name}`,
    name,
    value: form[name],
    onChange: set(name),
    'aria-invalid': fieldErrors[name] ? 'true' : undefined,
    'aria-describedby': fieldErrors[name] ? `${uid}-${name}-error` : undefined,
  });

  const errorFor = (name) =>
    fieldErrors[name] ? (
      <p className="field__error" id={`${uid}-${name}-error`}>
        {fieldErrors[name]}
      </p>
    ) : null;

  return (
    <form ref={formRef} className="service-form" onSubmit={handleSubmit} noValidate>
      {summary && (
        <div className="form-summary" role="alert">
          <p>{summary.text}</p>
          {summary.items.length > 0 && (
            <ul>
              {summary.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="form-grid">
        <div className="field">
          <label htmlFor={`${uid}-name`}>Name</label>
          <input {...fieldProps('name')} autoComplete="off" />
          {errorFor('name')}
        </div>

        <div className="field">
          <label htmlFor={`${uid}-slug`}>Slug</label>
          <input
            {...fieldProps('slug')}
            className="mono"
            readOnly={editing}
            autoComplete="off"
            spellCheck="false"
          />
          <p className="field__hint">
            {editing ? 'The slug cannot change.' : 'Lowercase letters, digits and hyphens, e.g. payments-api.'}
          </p>
          {errorFor('slug')}
        </div>

        <div className="field">
          <label htmlFor={`${uid}-tier`}>Tier</label>
          <select {...fieldProps('tier')}>
            <option value="1">Tier 1 (most critical)</option>
            <option value="2">Tier 2</option>
            <option value="3">Tier 3</option>
          </select>
          {errorFor('tier')}
        </div>

        <div className="field">
          <label htmlFor={`${uid}-lifecycle`}>Lifecycle</label>
          <select {...fieldProps('lifecycle')}>
            <option value="experimental">Experimental</option>
            <option value="production">Production</option>
            <option value="deprecated">Deprecated</option>
          </select>
          {errorFor('lifecycle')}
        </div>

        <div className="field">
          <label htmlFor={`${uid}-ownerTeam`}>Owner team</label>
          <input {...fieldProps('ownerTeam')} autoComplete="off" />
          {errorFor('ownerTeam')}
        </div>

        <div className="field">
          <label htmlFor={`${uid}-onCall`}>On-call</label>
          <input {...fieldProps('onCall')} autoComplete="off" />
          <p className="field__hint">An email or a handle.</p>
          {errorFor('onCall')}
        </div>

        <div className="field">
          <label htmlFor={`${uid}-repoUrl`}>Repository URL</label>
          <input {...fieldProps('repoUrl')} type="url" className="mono" spellCheck="false" />
          {errorFor('repoUrl')}
        </div>

        <div className="field">
          <label htmlFor={`${uid}-runbookUrl`}>Runbook URL</label>
          <input {...fieldProps('runbookUrl')} type="url" className="mono" spellCheck="false" />
          {errorFor('runbookUrl')}
        </div>

        <div className="field form-grid__wide">
          <label htmlFor={`${uid}-description`}>Description</label>
          <textarea {...fieldProps('description')} />
          {errorFor('description')}
        </div>

        <div className="field form-grid__wide">
          <label htmlFor={`${uid}-tags`}>Tags</label>
          <input {...fieldProps('tags')} autoComplete="off" />
          <p className="field__hint">Comma separated, up to 10.</p>
          {errorFor('tags')}
        </div>
      </div>

      <div className="form-actions">
        <button type="button" className="btn" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn--primary" disabled={saving}>
          {saving ? 'Saving…' : editing ? 'Save changes' : 'Add service'}
        </button>
      </div>
    </form>
  );
}
