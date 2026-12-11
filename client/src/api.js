// The one place the client talks to the API. Every call goes through
// request(): on a non-2xx response it throws an ApiError carrying the API's
// error.code, error.message and error.details, so components never parse
// error JSON themselves.

export class ApiError extends Error {
  constructor(code, message, details = [], status = 0) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.details = Array.isArray(details) ? details : [];
    this.status = status;
  }
}

const UNREACHABLE =
  "Can't reach the ServiceMap API. Is the server running on port 3000 (npm --prefix server start)?";

async function request(method, path, body, { signal } = {}) {
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      signal,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError('NETWORK', UNREACHABLE);
  }

  if (response.status === 204) return null;

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    // Not JSON: typically the dev proxy's 502 when the server is down.
  }

  if (!response.ok) {
    const error = payload?.error;
    if (error?.code) {
      throw new ApiError(error.code, error.message, error.details, response.status);
    }
    throw new ApiError('NETWORK', UNREACHABLE, [], response.status);
  }
  if (payload === null) throw new ApiError('NETWORK', UNREACHABLE, [], response.status);
  return payload;
}

function query(params) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : '';
}

const enc = encodeURIComponent;

export const getGraph = (opts) => request('GET', '/graph', undefined, opts);

export const listServices = (filters = {}, opts) =>
  request('GET', `/services${query(filters)}`, undefined, opts);

export const getService = (slug, opts) => request('GET', `/services/${enc(slug)}`, undefined, opts);

export const createService = (body) => request('POST', '/services', body);

export const updateService = (slug, changes) =>
  request('PATCH', `/services/${enc(slug)}`, changes);

export const deleteService = (slug, { force = false } = {}) =>
  request('DELETE', `/services/${enc(slug)}${force ? '?force=true' : ''}`);

export const addDependency = (body) => request('POST', '/dependencies', body);

export const removeDependency = (id) => request('DELETE', `/dependencies/${enc(id)}`);

export const getBlastRadius = (slug, { depth, criticalOnly }, opts) =>
  request(
    'GET',
    `/services/${enc(slug)}/blast-radius${query({ depth, criticalOnly: criticalOnly ? 'true' : undefined })}`,
    undefined,
    opts,
  );

export const getScorecard = (slug, opts) =>
  request('GET', `/services/${enc(slug)}/scorecard`, undefined, opts);

export const getScorecards = (opts) => request('GET', '/scorecards', undefined, opts);

export const getDrift = (opts) => request('GET', '/drift', undefined, opts);
