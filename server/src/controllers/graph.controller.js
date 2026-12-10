import * as dependencyService from '../services/dependencyService.js';

export async function getGraph(req, res) {
  res.json(await dependencyService.getGraph());
}

export async function getBlastRadius(req, res) {
  const affected = await dependencyService.getBlastRadius(
    req.validated.params.slug,
    req.validated.query,
  );
  res.json(affected);
}
