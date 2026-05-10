import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import { tenantMiddleware } from '../middleware/tenant.middleware';
import { requireAuthenticated, requireTPOOrCompany } from '../middleware/role.middleware';
import { requireTenantMatch } from '../middleware/permission.middleware';
import { interviewParticipantService } from '../services/interview-participant.service';
import { sendCreated, sendSuccess } from '../utils/response';

const router = Router();
router.use(authMiddleware, tenantMiddleware, requireTenantMatch);

router.get('/interviews/:id/participants', requireAuthenticated, async (req, res, next) => {
    try { sendSuccess(res, await interviewParticipantService.listForInterview(req.tenantId!, String(req.params.id))); } catch (error) { next(error); }
});

router.post('/interviews/:id/participants', requireTPOOrCompany, async (req, res, next) => {
    try { sendCreated(res, await interviewParticipantService.create({ ...req.body, tenantId: req.tenantId!, interviewId: String(req.params.id) })); } catch (error) { next(error); }
});

router.patch('/:id', requireTPOOrCompany, async (req, res, next) => {
    try {
        sendSuccess(res, await interviewParticipantService.update(req.tenantId!, String(req.params.id), req.body));
    } catch (error) { next(error); }
});

router.delete('/:id', requireTPOOrCompany, async (req, res, next) => {
    try {
        sendSuccess(res, await interviewParticipantService.remove(req.tenantId!, String(req.params.id)));
    } catch (error) { next(error); }
});

export default router;
