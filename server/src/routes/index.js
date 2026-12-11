import { Router } from 'express';
import healthRoutes from './health.routes.js';
import servicesRoutes from './services.routes.js';
import dependenciesRoutes from './dependencies.routes.js';
import readinessRoutes from './readiness.routes.js';
import docsRoutes from './docs.routes.js';
import driftRoutes from './drift.routes.js';

// Every /api router is mounted here.
const router = Router();

router.use(healthRoutes);
router.use(servicesRoutes);
router.use(dependenciesRoutes);
router.use(readinessRoutes);
router.use(driftRoutes);
router.use(docsRoutes);

export default router;
