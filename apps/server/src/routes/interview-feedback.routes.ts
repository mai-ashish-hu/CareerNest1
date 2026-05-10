import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import { tenantMiddleware } from '../middleware/tenant.middleware';
import { requireAuthenticated, requireTPOOrCompany } from '../middleware/role.middleware';
import { requireTenantMatch } from '../middleware/permission.middleware';
import { interviewFeedbackService } from '../services/interview-feedback.service';
import { sendSuccess } from '../utils/response';

const router = Router();
router.use(authMiddleware, tenantMiddleware, requireTenantMatch);

router.get('/due', requireAuthenticated, async (req, res, next) => {
    try { sendSuccess(res, await interviewFeedbackService.listDueForEvaluator(req.tenantId!, req.user!.$id)); } catch (error) { next(error); }
});

router.post('/:id/submit', requireAuthenticated, async (req, res, next) => {
    try { sendSuccess(res, await interviewFeedbackService.submit(req.tenantId!, String(req.params.id), req.user!.$id)); } catch (error) { next(error); }
});

router.post('/:id/reopen', requireTPOOrCompany, async (req, res, next) => {
    try { sendSuccess(res, await interviewFeedbackService.reopen(req.tenantId!, String(req.params.id), req.user!.$id)); } catch (error) { next(error); }
});

export default router;
