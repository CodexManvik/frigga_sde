import { useEffect, useState } from 'react';
import Dialog from './Dialog.jsx';
import { CycleLoop } from './StripMap.jsx';
import { addDependency } from '../api.js';
import { useToast } from './Toasts.jsx';

// Opens after a track is dragged from one station to another on the map.
// pending: { from, to } slugs, or null. The new track is saved only here,
// so the server's cycle check runs before anything is drawn.
export default function ConnectDialog({ pending, namesBySlug, onClose, onAdded }) {
  const toast = useToast();
  const [type, setType] = useState('sync');
  const [critical, setCritical] = useState(true);
  const [saving, setSaving] = useState(false);
  const [cycle, setCycle] = useState(null);

  useEffect(() => {
    setType('sync');
    setCritical(true);
    setCycle(null);
  }, [pending]);

  const fromName = pending ? namesBySlug.get(pending.from) ?? pending.from : '';
  const toName = pending ? namesBySlug.get(pending.to) ?? pending.to : '';

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setCycle(null);
    try {
      await addDependency({ from: pending.from, to: pending.to, type, critical });
      toast.success(`${fromName} now depends on ${toName}.`);
      onAdded();
    } catch (err) {
      if (err.code === 'CYCLE_DETECTED' && Array.isArray(err.details?.[0]?.cycle)) {
        setCycle(err.details[0].cycle);
      } else {
        toast.error(err);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={Boolean(pending)} onClose={onClose} title="Add a dependency" width={480}>
      {pending && (
        <form className="connect-form" onSubmit={handleSubmit}>
          <p>
            <strong>{fromName}</strong> depends on <strong>{toName}</strong>. If {toName} fails, the disruption
            reaches {fromName}.
          </p>
          <div className="field">
            <label htmlFor="connect-type">Type</label>
            <select id="connect-type" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="sync">Sync</option>
              <option value="async">Async</option>
              <option value="datastore">Datastore</option>
            </select>
          </div>
          <label className="checkbox">
            <input type="checkbox" checked={critical} onChange={(e) => setCritical(e.target.checked)} />
            Critical (if it fails, {fromName} fails)
          </label>

          {cycle && (
            <div className="cycle-error" role="alert">
              <p>
                <strong>That dependency would create a loop.</strong> Remove one dependency in this loop first.
              </p>
              <CycleLoop cycle={cycle} namesBySlug={namesBySlug} />
            </div>
          )}

          <div className="form-actions">
            <button type="button" className="btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn--primary" disabled={saving || Boolean(cycle)}>
              {saving ? 'Adding…' : 'Add dependency'}
            </button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
