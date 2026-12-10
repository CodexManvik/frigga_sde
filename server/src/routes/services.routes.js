import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import {
  createServiceSchema,
  patchServiceSchema,
  listQuerySchema,
  slugParamsSchema,
} from '../validation/service.schemas.js';
import {
  listServices,
  getService,
  createService,
  updateService,
  deleteService,
} from '../controllers/services.controller.js';

// Express 5 forwards rejected promises from async handlers to the error middleware.
const router = Router();

router.get('/services', validate({ query: listQuerySchema }), listServices);
router.post('/services', validate({ body: createServiceSchema }), createService);
router.get('/services/:slug', validate({ params: slugParamsSchema }), getService);
router.patch(
  '/services/:slug',
  validate({ params: slugParamsSchema, body: patchServiceSchema }),
  updateService,
);
router.delete('/services/:slug', validate({ params: slugParamsSchema }), deleteService);

export default router;
