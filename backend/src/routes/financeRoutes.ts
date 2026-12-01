import { Router } from 'express';
import { FinanceController } from '../controllers/financeController.js';
import { authMiddleware } from '../middlewares/auth.js';

const router = Router();

router.use(authMiddleware);

router.get('/summary', FinanceController.getSummary);

export default router;
