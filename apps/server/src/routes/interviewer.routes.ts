import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import { tenantMiddleware } from '../middleware/tenant.middleware';
import { requireAuthenticated } from '../middleware/role.middleware';
import { requireTenantMatch } from '../middleware/permission.middleware';
import { validate } from '../middleware/validate.middleware';
import { liveScoreDraftSchema } from '../validators/interview-pipeline.schema';
import { interviewFeedbackService } from '../services/interview-feedback.service';
import { interviewParticipantService } from '../services/interview-participant.service';
import { sendSuccess } from '../utils/response';

const router = Router();
router.use(authMiddleware, tenantMiddleware, requireTenantMatch);

router.get('/interviews', requireAuthenticated, async (req, res, next) => {
    try { sendSuccess(res, await interviewFeedbackService.listDueForEvaluator(req.tenantId!, req.user!.$id)); } catch (error) { next(error); }
});

router.get('/interviews/:id/prep', requireAuthenticated, async (req, res, next) => {
    try { sendSuccess(res, { interviewId: String(req.params.id), participants: await interviewParticipantService.listForInterview(req.tenantId!, String(req.params.id)) }); } catch (error) { next(error); }
});

router.get('/feedback-due', requireAuthenticated, async (req, res, next) => {
    try { sendSuccess(res, await interviewFeedbackService.listDueForEvaluator(req.tenantId!, req.user!.$id)); } catch (error) { next(error); }
});

router.post('/interviews/:id/live-score', requireAuthenticated, validate(liveScoreDraftSchema), async (req, res, next) => {
    try { sendSuccess(res, await interviewFeedbackService.saveLiveDraft(req.tenantId!, req.body.roundId || String(req.params.id), req.user!.$id, req.user!.name || req.user!.email || 'Evaluator', req.body)); } catch (error) { next(error); }
});

export default router;
