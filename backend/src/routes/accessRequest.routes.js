/**
 * accessRequest.routes.js
 * Endpoints for managing paper access requests.
 */

import express from 'express';
import { authenticateToken } from '../middleware/authenticate.js';
import {
  createRequest,
  getMyRequests,
  getReceivedRequests,
  getRequestById,
  approveRequest,
  rejectRequest,
  cancelRequest,
  getPaperAuditLogs,
} from '../controllers/accessRequest.controller.js';

const router = express.Router();

router.use(authenticateToken);

// POST /api/access-requests - Submit access request
router.post('/', createRequest);

// GET /api/access-requests/my - List requests submitted by user
router.get('/my', getMyRequests);

// GET /api/access-requests/received - List requests received by owner
router.get('/received', getReceivedRequests);

// GET /api/access-requests/paper/:paperId/audit - Paper audit log history
router.get('/paper/:paperId/audit', getPaperAuditLogs);

// GET /api/access-requests/:id - Get request by ID
router.get('/:id', getRequestById);

// POST /api/access-requests/:id/approve - Approve request
router.post('/:id/approve', approveRequest);

// POST /api/access-requests/:id/reject - Reject request
router.post('/:id/reject', rejectRequest);

// Cancellation endpoints: DELETE /:id, POST /:id/cancel, PATCH /:id, PATCH /:id/cancel (requester only)
router.post('/:id/cancel', cancelRequest);
router.delete('/:id', cancelRequest);
router.patch('/:id/cancel', cancelRequest);
router.patch('/:id', cancelRequest);

export default router;
