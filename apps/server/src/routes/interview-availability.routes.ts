import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import { tenantMiddleware } from '../middleware/tenant.middleware';
import { requireAuthenticated } from '../middleware/role.middleware';
import { requireTenantMatch } from '../middleware/permission.middleware';
import { validate } from '../middleware/validate.middleware';
import { availabilitySchema } from '../validators/interview-pipeline.schema';
import { interviewAvailabilityService } from '../services/interview-availability.service';
import { sendCreated, sendSuccess } from '../utils/response';

const router = Router();
router.use(authMiddleware, tenantMiddleware, requireTenantMatch);

router.get('/', requireAuthenticated, async (req, res, next) => {
    try {
        sendSuccess(res, await interviewAvailabilityService.list(req.tenantId!, {
            companyId: req.query.companyId as string | undefined,
            userId: req.query.userId as string | undefined,
            date: req.query.date as string | undefined,
            status: req.query.status as string | undefined,
        }));
    } catch (error) { next(error); }
});

router.post('/', requireAuthenticated, validate(availabilitySchema), async (req, res, next) => {
    try { sendCreated(res, await interviewAvailabilityService.create(req.tenantId!, req.user!.$id, req.body)); } catch (error) { next(error); }
});

router.delete('/:id', requireAuthenticated, async (req, res, next) => {
    try { sendSuccess(res, await interviewAvailabilityService.disable(req.tenantId!, String(req.params.id), req.user!.$id)); } catch (error) { next(error); }
});

export default router;
