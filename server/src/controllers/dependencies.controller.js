import * as dependencyService from '../services/dependencyService.js';

export async function addDependency(req, res) {
  const dependency = await dependencyService.addDependency(req.validated.body);
  res.status(201).json(dependency);
}

export async function removeDependency(req, res) {
  await dependencyService.removeDependency(req.validated.params.id);
  res.status(204).end();
}
