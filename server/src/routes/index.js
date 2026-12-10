import { Router } from 'express';
import healthRoutes from './health.routes.js';

// Every /api router is mounted here.
const router = Router();

router.use(healthRoutes);

export default router;
