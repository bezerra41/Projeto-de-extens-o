import { Router } from 'express';
import { AppointmentController } from '../controllers/appointmentController.js';
import { SettingsController } from '../controllers/settingsController.js';
import { authMiddleware } from '../middlewares/auth.js';

const router = Router();

// Public availability check (also used by WhatsApp bot or embed)
router.get('/availability', AppointmentController.getAvailability);

// Protected routes
router.use(authMiddleware);

router.get('/', AppointmentController.list);
router.get('/blocks', AppointmentController.listBlocks);
router.post('/blocks', AppointmentController.createBlock);
router.delete('/blocks/:id', AppointmentController.deleteBlock);
router.get('/lunch-status', AppointmentController.getLunchStatus);
router.post('/toggle-lunch', AppointmentController.toggleLunchBlock);

// Closed days aliases under /appointments
router.get('/closed-days', SettingsController.getClosedDays);
router.post('/closed-days/toggle', SettingsController.toggleClosedDay);
router.post('/closed-days', SettingsController.toggleClosedDay);
router.delete('/closed-days/:date', SettingsController.deleteClosedDay);

router.get('/:id', AppointmentController.getById);
router.post('/', AppointmentController.create);
router.put('/:id', AppointmentController.update);
router.delete('/:id', AppointmentController.delete);

export default router;
