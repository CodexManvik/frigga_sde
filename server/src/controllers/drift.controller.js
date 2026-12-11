import * as driftService from '../services/driftService.js';

export async function ingestTraces(req, res) {
  res.status(202).json(await driftService.ingestSpans(req.validated.body.spans));
}

export async function getDrift(req, res) {
  res.json(await driftService.getDrift(req.validated.query));
}
