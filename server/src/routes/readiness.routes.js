import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { slugParamsSchema } from '../validation/service.schemas.js';
import { getScorecard, getAllScorecards } from '../controllers/readiness.controller.js';

const router = Router();

router.get('/services/:slug/scorecard', validate({ params: slugParamsSchema }), getScorecard);
router.get('/scorecards', getAllScorecards);

export default router;
