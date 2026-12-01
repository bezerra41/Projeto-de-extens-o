import { Router } from 'express';
import { WhatsAppController } from '../controllers/whatsappController.js';
import { CronService } from '../services/cronService.js';
import { authMiddleware } from '../middlewares/auth.js';

const router = Router();

// Protected admin endpoints
router.use(authMiddleware);

router.get('/status', WhatsAppController.getStatus);
router.post('/connect', WhatsAppController.connect);
router.post('/disconnect', WhatsAppController.disconnect);
router.post('/logout', WhatsAppController.logout);
router.get('/paused', WhatsAppController.listPausedContacts);
router.post('/unpause/:phone', WhatsAppController.unpauseContact);

// Simulator endpoint for testing bot in CRM without physical phone
router.post('/simulate', WhatsAppController.simulateMessage);

// Manual trigger for reminders
router.post('/trigger-reminders', async (req, res) => {
  const r24 = await CronService.send24hReminders();
  const r15 = await CronService.send15DayMaintenanceReminders();
  return res.json({
    message: 'Lembretes executados manualmente',
    reminders24hSent: r24.sentCount,
    maintenanceRemindersSent: r15.sentCount,
  });
});

export default router;
