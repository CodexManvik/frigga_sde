import * as readinessService from '../services/readinessService.js';

export async function getScorecard(req, res) {
  res.json(await readinessService.getScorecard(req.validated.params.slug));
}

export async function getAllScorecards(req, res) {
  res.json(await readinessService.getAllScorecards());
}
