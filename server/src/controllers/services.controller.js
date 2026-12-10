import * as serviceService from '../services/serviceService.js';

// Controllers only read req.validated, call the service layer and send the result.

export async function listServices(req, res) {
  const services = await serviceService.listServices(req.validated.query);
  res.json(services);
}

export async function getService(req, res) {
  const service = await serviceService.getServiceBySlug(req.validated.params.slug);
  res.json(service);
}

export async function createService(req, res) {
  const service = await serviceService.createService(req.validated.body);
  res.status(201).json(service);
}

export async function updateService(req, res) {
  const service = await serviceService.updateService(
    req.validated.params.slug,
    req.validated.body,
  );
  res.json(service);
}

export async function deleteService(req, res) {
  await serviceService.removeService(req.validated.params.slug, {
    force: req.validated.query.force,
  });
  res.status(204).end();
}
