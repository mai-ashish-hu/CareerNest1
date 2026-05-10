import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import { tenantMiddleware } from '../middleware/tenant.middleware';
import { requireTPOOrCompany } from '../middleware/role.middleware';
import { requireTenantMatch } from '../middleware/permission.middleware';
import { validate } from '../middleware/validate.middleware';
import { generateSlotsSchema } from '../validators/interview-pipeline.schema';
import { interviewSchedulingEngineService } from '../services/interview-scheduling-engine.service';
import { sendCreated, sendSuccess } from '../utils/response';

const router = Router();
router.use(authMiddleware, tenantMiddleware, requireTenantMatch);

router.post('/slots', requireTPOOrCompany, validate(generateSlotsSchema), async (req, res, next) => {
    try { sendSuccess(res, await interviewSchedulingEngineService.generateSlots(req.tenantId!, req.body)); } catch (error) { next(error); }
});

router.post('/assign', requireTPOOrCompany, validate(generateSlotsSchema), async (req, res, next) => {
    try { sendCreated(res, await interviewSchedulingEngineService.createAssignmentBatch(req.tenantId!, req.user!.$id, req.body)); } catch (error) { next(error); }
});

router.get('/batches/:id', requireTPOOrCompany, async (req, res, next) => {
    try { sendSuccess(res, { $id: String(req.params.id), status: 'pending' }); } catch (error) { next(error); }
});

export default router;
