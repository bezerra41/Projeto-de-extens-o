import { Router } from 'express';
import { SettingsController } from '../controllers/settingsController.js';
import { authMiddleware } from '../middlewares/auth.js';

const router = Router();

router.use(authMiddleware);

router.get('/', SettingsController.getAll);
router.put('/', SettingsController.update);
router.post('/toggle-bot', SettingsController.toggleBot);

// Closed days (days studio will not open, e.g. birthday, holiday, day off)
router.get('/closed-days', SettingsController.getClosedDays);
router.post('/closed-days/toggle', SettingsController.toggleClosedDay);
router.put('/closed-days', SettingsController.updateClosedDay);
router.delete('/closed-days/:date', SettingsController.deleteClosedDay);

export default router;
