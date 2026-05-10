import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import { tenantMiddleware } from '../middleware/tenant.middleware';
import { requireAuthenticated, requireTPOOrCompany } from '../middleware/role.middleware';
import { requireTenantMatch } from '../middleware/permission.middleware';
import { validate } from '../middleware/validate.middleware';
import { cancelRoundSchema, completeRoundSchema, feedbackDraftSchema, rescheduleRoundSchema, scheduleRoundSchema, updateRoundSchema } from '../validators/interview-pipeline.schema';
import { interviewRoundService } from '../services/interview-round.service';
import { interviewSchedulingService } from '../services/interview-scheduling.service';
import { interviewFeedbackService } from '../services/interview-feedback.service';
import { sendCreated, sendSuccess } from '../utils/response';

const router = Router();
router.use(authMiddleware, tenantMiddleware, requireTenantMatch);

router.patch('/:roundId', requireTPOOrCompany, validate(updateRoundSchema), async (req, res, next) => {
    try { sendSuccess(res, await interviewRoundService.update(req.tenantId!, String(req.params.roundId), req.body)); } catch (error) { next(error); }
});

router.post('/:roundId/schedule', requireTPOOrCompany, validate(scheduleRoundSchema), async (req, res, next) => {
    try { sendCreated(res, await interviewSchedulingService.scheduleRound(req.tenantId!, String(req.params.roundId), req.user!.$id, req.body)); } catch (error) { next(error); }
});

router.post('/:roundId/reschedule', requireTPOOrCompany, validate(rescheduleRoundSchema), async (req, res, next) => {
    try { sendSuccess(res, await interviewSchedulingService.reschedule(req.tenantId!, String(req.params.roundId), req.user!.$id, req.body)); } catch (error) { next(error); }
});

router.post('/:roundId/cancel', requireTPOOrCompany, validate(cancelRoundSchema), async (req, res, next) => {
    try { sendSuccess(res, await interviewSchedulingService.cancelRoundSession(req.tenantId!, String(req.params.roundId), req.user!.$id, req.body)); } catch (error) { next(error); }
});

router.post('/:roundId/complete', requireTPOOrCompany, validate(completeRoundSchema), async (req, res, next) => {
    try { sendSuccess(res, await interviewRoundService.complete(req.tenantId!, String(req.params.roundId), req.user!.$id, req.body.outcome, req.body.notes, req.body.force)); } catch (error) { next(error); }
});

router.post('/:roundId/advance', requireTPOOrCompany, async (req, res, next) => {
    try { sendCreated(res, await interviewRoundService.create(req.tenantId!, (await interviewRoundService.getById(req.tenantId!, String(req.params.roundId))).pipelineId, req.body)); } catch (error) { next(error); }
});

router.post('/:roundId/no-show', requireTPOOrCompany, async (req, res, next) => {
    try { sendSuccess(res, await interviewRoundService.complete(req.tenantId!, String(req.params.roundId), req.user!.$id, 'no_show', req.body?.notes || '', true)); } catch (error) { next(error); }
});

router.get('/:roundId/feedback', requireAuthenticated, async (req, res, next) => {
    try { sendSuccess(res, await interviewFeedbackService.listForRound(req.tenantId!, String(req.params.roundId))); } catch (error) { next(error); }
});

router.post('/:roundId/feedback', requireAuthenticated, validate(feedbackDraftSchema), async (req, res, next) => {
    try { sendSuccess(res, await interviewFeedbackService.upsertDraft(req.tenantId!, String(req.params.roundId), req.user!.$id, req.user!.name || req.user!.email || 'Evaluator', req.body)); } catch (error) { next(error); }
});

export default router;
