import { Router } from 'express';
import { interviewController } from '../controllers/interview.controller';
import { authMiddleware } from '../middleware/auth.middleware';
import { tenantMiddleware } from '../middleware/tenant.middleware';
import { requireAuthenticated, requireTPOOrCompany } from '../middleware/role.middleware';
import { requireTenantMatch } from '../middleware/permission.middleware';
import { validate } from '../middleware/validate.middleware';
import { auditLog } from '../middleware/audit.middleware';
import { createInterviewSchema, updateInterviewSchema, executeCodeSchema, extendInterviewSchema, sessionEventsSchema, heartbeatSchema } from '../validators/interview.schema';

const router = Router();

router.use(authMiddleware, tenantMiddleware, requireTenantMatch);

// ── Static-prefix routes first (before /:id to avoid conflicts) ─────────────

// Execute a code snippet via the internal backend executor
// Restricted to TPO/company — students use Judge0 (external runner).
// WARNING: Do NOT enable ENABLE_SERVER_CODE_EXECUTION on the main API host
// without a proper sandbox/container boundary.
router.post(
    '/execute-code',
    requireTPOOrCompany,
    validate(executeCodeSchema),
    interviewController.executeCode
);

// Get room details for joining a video interview (legacy polling-based room)
router.get('/room/:roomId', requireAuthenticated, interviewController.getRoomDetails);

router.post('/backfill', requireTPOOrCompany, interviewController.backfill);

// ── Collection-level routes ──────────────────────────────────────────────────

// Schedule a new interview (TPO, TPO_ASSISTANT, or Company)
router.post(
    '/',
    requireTPOOrCompany,
    validate(createInterviewSchema),
    auditLog('INTERVIEW_SCHEDULE', 'interview'),
    interviewController.create
);

// List interviews (filters: driveId, status, upcoming)
router.get('/', requireAuthenticated, interviewController.list);

// ── Resource-level routes ────────────────────────────────────────────────────

// Get a specific interview
router.get('/:id', requireAuthenticated, interviewController.getById);

// Update interview details (reschedule, add feedback, etc.)
router.patch(
    '/:id',
    requireTPOOrCompany,
    validate(updateInterviewSchema),
    auditLog('INTERVIEW_UPDATE', 'interview'),
    interviewController.update
);

router.get('/:id/participants', requireAuthenticated, interviewController.listParticipants);

router.post(
    '/:id/participants',
    requireTPOOrCompany,
    auditLog('INTERVIEW_PARTICIPANT_ADD', 'interview'),
    interviewController.addParticipant
);

// Cancel an interview
router.delete(
    '/:id',
    requireTPOOrCompany,
    auditLog('INTERVIEW_CANCEL', 'interview'),
    interviewController.cancel
);

// ── Video session lifecycle ───────────────────────────────────────────────────

// Start the video session
// Allowed: TPO, TPO_ASSISTANT, company
router.post(
    '/:id/start',
    requireTPOOrCompany,
    auditLog('INTERVIEW_VIDEO_START', 'interview'),
    interviewController.startVideoSession
);

// Join an active video session (role-appropriate token)
// Allowed: any authenticated user in the tenant (role checked in service)
router.post(
    '/:id/join',
    requireAuthenticated,
    interviewController.joinVideoSession
);

// End the video session
// Allowed: TPO, TPO_ASSISTANT, company
router.post(
    '/:id/end',
    requireTPOOrCompany,
    auditLog('INTERVIEW_VIDEO_END', 'interview'),
    interviewController.endVideoSession
);

router.post(
    '/:id/extend',
    requireTPOOrCompany,
    validate(extendInterviewSchema),
    auditLog('INTERVIEW_VIDEO_EXTEND', 'interview'),
    interviewController.extendVideoSession
);

router.post(
    '/:id/session-events',
    requireAuthenticated,
    validate(sessionEventsSchema),
    interviewController.appendSessionEvents
);

router.post(
    '/:id/heartbeat',
    requireAuthenticated,
    validate(heartbeatSchema),
    interviewController.heartbeat
);

router.post(
    '/:id/token/refresh',
    requireAuthenticated,
    interviewController.refreshToken
);

export default router;
