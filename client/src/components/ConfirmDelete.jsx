import { useEffect, useState } from 'react';
import { deleteService } from '../api.js';
import Dialog from './Dialog.jsx';
import { useToast } from './Toasts.jsx';

// Confirmation for deleting a service. If other services depend on it the
// API answers 409 with the dependents in details; they are listed as stops
// and "Delete anyway" retries with ?force=true.
export default function ConfirmDelete({ open, service, onClose, onDeleted }) {
  const toast = useToast();
  const [dependents, setDependents] = useState(null); // null until a 409
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) setDependents(null);
  }, [open]);

  async function run(force) {
    setBusy(true);
    try {
      await deleteService(service.slug, { force });
      onDeleted();
    } catch (err) {
      if (err.code === 'CONFLICT' && !force) {
        setDependents(err.details.map((d) => d.slug).filter(Boolean));
      } else {
        toast.error(err);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title={`Delete ${service.name}?`} width={520}>
      {dependents === null ? (
        <>
          <p>
            This removes <strong>{service.name}</strong> (<span className="mono">{service.slug}</span>) from the
            catalog. It cannot be undone.
          </p>
          <div className="form-actions">
            <button type="button" className="btn" onClick={onClose}>
              Cancel
            </button>
            <button type="button" className="btn btn--danger" onClick={() => run(false)} disabled={busy}>
              {busy ? 'Deleting…' : 'Delete'}
            </button>
          </div>
        </>
      ) : (
        <>
          <p>
            <strong>
              {dependents.length} {dependents.length === 1 ? 'service depends' : 'services depend'} on{' '}
              {service.name}.
            </strong>{' '}
            Deleting it anyway also removes every dependency to and from it.
          </p>
          <ol className="stops stops--plain" aria-label={`Services that depend on ${service.name}`}>
            {dependents.map((slug) => (
              <li key={slug} className="stop">
                <span className="stop__disc stop__disc--neutral" aria-hidden="true" />
                <span className="stop__body">
                  <span className="mono">{slug}</span>
                </span>
              </li>
            ))}
          </ol>
          <div className="form-actions">
            <button type="button" className="btn" onClick={onClose}>
              Keep {service.name}
            </button>
            <button type="button" className="btn btn--danger" onClick={() => run(true)} disabled={busy}>
              {busy ? 'Deleting…' : 'Delete anyway'}
            </button>
          </div>
        </>
      )}
    </Dialog>
  );
}
