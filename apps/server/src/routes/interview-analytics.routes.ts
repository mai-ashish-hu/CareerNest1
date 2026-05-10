import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import { tenantMiddleware } from '../middleware/tenant.middleware';
import { requireTPOOrCompany } from '../middleware/role.middleware';
import { requireTenantMatch } from '../middleware/permission.middleware';
import { interviewAnalyticsService } from '../services/interview-analytics.service';
import { sendSuccess } from '../utils/response';

const router = Router();
router.use(authMiddleware, tenantMiddleware, requireTenantMatch);

router.get('/funnel', requireTPOOrCompany, async (req, res, next) => {
    try { sendSuccess(res, await interviewAnalyticsService.funnel(req.tenantId!, { companyId: req.query.companyId as string | undefined, driveId: req.query.driveId as string | undefined })); } catch (error) { next(error); }
});

router.get('/rounds', requireTPOOrCompany, async (req, res, next) => {
    try { sendSuccess(res, await interviewAnalyticsService.listSnapshots(req.tenantId!, { snapshotType: 'round_summary', driveId: req.query.driveId as string | undefined })); } catch (error) { next(error); }
});

router.get('/interviewers', requireTPOOrCompany, async (req, res, next) => {
    try { sendSuccess(res, await interviewAnalyticsService.listSnapshots(req.tenantId!, { snapshotType: 'interviewer_summary', driveId: req.query.driveId as string | undefined })); } catch (error) { next(error); }
});

router.get('/time-to-hire', requireTPOOrCompany, async (req, res, next) => {
    try { sendSuccess(res, await interviewAnalyticsService.listSnapshots(req.tenantId!, { snapshotType: 'daily', driveId: req.query.driveId as string | undefined })); } catch (error) { next(error); }
});

export default router;
