import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import { tenantMiddleware } from '../middleware/tenant.middleware';
import { requireTenantMatch } from '../middleware/permission.middleware';
import { requireAuthenticated, requireTPOOrAssistant } from '../middleware/role.middleware';
import { validate } from '../middleware/validate.middleware';
import { createStreamSchema, updateStreamSchema } from '../validators/stream.schema';
import { streamController } from '../controllers/stream.controller';

const router = Router();

router.use(authMiddleware, tenantMiddleware, requireTenantMatch);

router.post('/', requireTPOOrAssistant, validate(createStreamSchema), streamController.create);
router.get('/', requireAuthenticated, streamController.list);
router.get('/:id', requireAuthenticated, streamController.getById);
router.patch('/:id', requireTPOOrAssistant, validate(updateStreamSchema), streamController.update);
router.delete('/:id', requireTPOOrAssistant, streamController.delete);
router.post('/:id/start', requireTPOOrAssistant, streamController.start);
router.post('/:id/end', requireTPOOrAssistant, streamController.end);
router.post('/:id/join', requireAuthenticated, streamController.join);

export default router;
