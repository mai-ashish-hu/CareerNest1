import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import { tenantMiddleware } from '../middleware/tenant.middleware';
import { requireAuthenticated, requireTPOOrCompany } from '../middleware/role.middleware';
import { requireTenantMatch } from '../middleware/permission.middleware';
import { validate } from '../middleware/validate.middleware';
import { createGroupSchema } from '../validators/interview-pipeline.schema';
import { interviewGroupService } from '../services/interview-group.service';
import { sendCreated, sendSuccess } from '../utils/response';

const router = Router();
router.use(authMiddleware, tenantMiddleware, requireTenantMatch);

router.post('/', requireTPOOrCompany, validate(createGroupSchema), async (req, res, next) => {
    try { sendCreated(res, await interviewGroupService.create(req.tenantId!, req.user!.$id, req.body)); } catch (error) { next(error); }
});

router.get('/', requireAuthenticated, async (req, res, next) => {
    try {
        sendSuccess(res, await interviewGroupService.list(req.tenantId!, {
            driveId: req.query.driveId as string | undefined,
            companyId: req.user?.role === 'company' ? req.user.companyId ?? undefined : req.query.companyId as string | undefined,
            status: req.query.status as string | undefined,
        }));
    } catch (error) { next(error); }
});

router.get('/:id', requireAuthenticated, async (req, res, next) => {
    try { sendSuccess(res, await interviewGroupService.detail(req.tenantId!, String(req.params.id))); } catch (error) { next(error); }
});

router.post('/:id/members', requireTPOOrCompany, async (req, res, next) => {
    try { sendSuccess(res, { groupId: String(req.params.id), accepted: req.body.applicationIds?.length || 0 }); } catch (error) { next(error); }
});

router.delete('/:id/members/:memberId', requireTPOOrCompany, async (req, res, next) => {
    try { sendSuccess(res, { groupId: String(req.params.id), memberId: String(req.params.memberId), status: 'removed' }); } catch (error) { next(error); }
});

router.post('/:id/complete', requireTPOOrCompany, async (req, res, next) => {
    try { sendSuccess(res, await interviewGroupService.complete(req.tenantId!, String(req.params.id))); } catch (error) { next(error); }
});

export default router;
