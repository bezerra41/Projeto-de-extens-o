import { Router } from 'express';
import { ServiceController } from '../controllers/serviceController.js';
import { authMiddleware } from '../middlewares/auth.js';

const router = Router();

// Public can list active services (used for bot or online menu)
router.get('/', ServiceController.list);
router.get('/categories', ServiceController.getCategories);
router.get('/:id', ServiceController.getById);

// Protected routes for editing services
router.use(authMiddleware);

router.post('/', ServiceController.create);
router.put('/:id', ServiceController.update);
router.delete('/:id', ServiceController.delete);

export default router;
