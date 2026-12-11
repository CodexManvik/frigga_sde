// Turns any thrown value into one readable sentence for a toast.
// ApiError messages from the server are already sentences; validation
// errors get their field messages appended when no form shows them.
export function toSentence(err) {
  if (!err) return 'Something went wrong.';
  const message = err.message || 'Something went wrong.';
  const details = Array.isArray(err.details) ? err.details : [];
  if (err.code === 'VALIDATION_ERROR' && details.length > 0) {
    const parts = details.map((d) => (d.path ? `${d.path}: ${d.message}` : d.message));
    return `${ensureStop(message)} ${parts.join('; ')}.`;
  }
  return ensureStop(message);
}

function ensureStop(text) {
  return /[.!?]$/.test(text) ? text : `${text}.`;
}
