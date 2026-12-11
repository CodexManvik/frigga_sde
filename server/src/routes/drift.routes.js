import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { ingestTracesSchema, driftQuerySchema } from '../validation/drift.schemas.js';
import { ingestTraces, getDrift } from '../controllers/drift.controller.js';

const router = Router();

router.post('/traces', validate({ body: ingestTracesSchema }), ingestTraces);
router.get('/drift', validate({ query: driftQuerySchema }), getDrift);

export default router;
