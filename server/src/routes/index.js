import { Router } from 'express';
import healthRoutes from './health.routes.js';
import servicesRoutes from './services.routes.js';
import dependenciesRoutes from './dependencies.routes.js';

// Every /api router is mounted here.
const router = Router();

router.use(healthRoutes);
router.use(servicesRoutes);
router.use(dependenciesRoutes);

export default router;
