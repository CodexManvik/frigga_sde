import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import {
  createDependencySchema,
  dependencyIdParamsSchema,
} from '../validation/dependency.schemas.js';
import { addDependency, removeDependency } from '../controllers/dependencies.controller.js';
import { getGraph } from '../controllers/graph.controller.js';

const router = Router();

router.post('/dependencies', validate({ body: createDependencySchema }), addDependency);
router.delete(
  '/dependencies/:id',
  validate({ params: dependencyIdParamsSchema }),
  removeDependency,
);
router.get('/graph', getGraph);

export default router;
