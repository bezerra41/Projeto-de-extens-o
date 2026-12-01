import { Router } from 'express';
import authRoutes from './authRoutes.js';
import appointmentRoutes from './appointmentRoutes.js';
import clientRoutes from './clientRoutes.js';
import serviceRoutes from './serviceRoutes.js';
import settingsRoutes from './settingsRoutes.js';
import whatsappRoutes from './whatsappRoutes.js';
import financeRoutes from './financeRoutes.js';

const router = Router();

router.use('/auth', authRoutes);
router.use('/appointments', appointmentRoutes);
router.use('/clients', clientRoutes);
router.use('/services', serviceRoutes);
router.use('/settings', settingsRoutes);
router.use('/whatsapp', whatsappRoutes);
router.use('/finance', financeRoutes);

export default router;
