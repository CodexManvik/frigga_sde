import { Router } from 'express';
import { buildOpenApi } from '../openapi.js';

const router = Router();
const spec = buildOpenApi();

// The API's own description, generated from its validation schemas.
router.get('/openapi.json', (req, res) => res.json(spec));

export default router;
