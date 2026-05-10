import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import { tenantMiddleware } from '../middleware/tenant.middleware';
import { requireAuthenticated, requireTPOOrCompany } from '../middleware/role.middleware';
import { requireTenantMatch } from '../middleware/permission.middleware';
import { validate } from '../middleware/validate.middleware';
import { createPipelineSchema, pipelineDecisionSchema, cancelPipelineSchema, createRoundSchema } from '../validators/interview-pipeline.schema';
import { interviewPipelineService } from '../services/interview-pipeline.service';
import { interviewRoundService } from '../services/interview-round.service';
import { sendCreated, sendPaginated, sendSuccess } from '../utils/response';
import { parsePagination } from '../utils/pagination';

const router = Router();
router.use(authMiddleware, tenantMiddleware, requireTenantMatch);

router.post('/', requireTPOOrCompany, validate(createPipelineSchema), async (req, res, next) => {
    try {
        sendCreated(res, await interviewPipelineService.createForApplication({
            tenantId: req.tenantId!,
            applicationId: req.body.applicationId,
            actorUserId: req.user!.$id,
            source: 'manual',
            ownerUserId: req.body.ownerUserId,
        }));
    } catch (error) { next(error); }
});

router.get('/', requireAuthenticated, async (req, res, next) => {
    try {
        const { page, limit } = parsePagination(req);
        const filters = {
            page,
            limit,
            driveId: req.query.driveId as string | undefined,
            companyId: req.user?.role === 'company' ? req.user.companyId ?? undefined : req.query.companyId as string | undefined,
            studentId: req.user?.role === 'student' ? req.user.$id : req.query.studentId as string | undefined,
            status: req.query.status as string | undefined,
        };
        const result = await interviewPipelineService.list(req.tenantId!, filters);
        sendPaginated(res, result.pipelines, result.total, page, limit);
    } catch (error) { next(error); }
});

router.get('/:id', requireAuthenticated, async (req, res, next) => {
    try { sendSuccess(res, await interviewPipelineService.detail(req.tenantId!, String(req.params.id))); } catch (error) { next(error); }
});

router.post('/:id/activate', requireTPOOrCompany, async (req, res, next) => {
    try { sendSuccess(res, await interviewPipelineService.activate(req.tenantId!, String(req.params.id), req.user!.$id)); } catch (error) { next(error); }
});

router.post('/:id/decision', requireTPOOrCompany, validate(pipelineDecisionSchema), async (req, res, next) => {
    try { sendSuccess(res, await interviewPipelineService.decision(req.tenantId!, String(req.params.id), req.user!.$id, req.body.decision, req.body.force)); } catch (error) { next(error); }
});

router.post('/:id/cancel', requireTPOOrCompany, validate(cancelPipelineSchema), async (req, res, next) => {
    try { sendSuccess(res, await interviewPipelineService.cancel(req.tenantId!, String(req.params.id), req.user!.$id, req.body.reason)); } catch (error) { next(error); }
});

router.get('/:id/timeline', requireAuthenticated, async (req, res, next) => {
    try { sendSuccess(res, await interviewPipelineService.detail(req.tenantId!, String(req.params.id))); } catch (error) { next(error); }
});

router.post('/:id/rounds', requireTPOOrCompany, validate(createRoundSchema), async (req, res, next) => {
    try { sendCreated(res, await interviewRoundService.create(req.tenantId!, String(req.params.id), req.body)); } catch (error) { next(error); }
});

export default router;
