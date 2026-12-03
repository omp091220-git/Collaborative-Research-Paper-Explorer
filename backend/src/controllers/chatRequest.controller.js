import {
  getConnectionStatusService,
  sendChatRequestService,
  listChatRequestsService,
  acceptChatRequestService,
  declineChatRequestService,
} from '../services/chatRequest.service.js';

export const getConnectionStatus = async (req, res, next) => {
  try {
    const result = await getConnectionStatusService(req.user.id, req.params.userId);
    return res.status(200).json({ success: true, ...result });
  } catch (error) {
    return next(error);
  }
};

export const listChatRequests = async (req, res, next) => {
  try {
    const result = await listChatRequestsService(req.user.id);
    return res.status(200).json({ success: true, ...result });
  } catch (error) {
    return next(error);
  }
};

export const sendChatRequest = async (req, res, next) => {
  try {
    const { recipientId, message } = req.body || {};
    const result = await sendChatRequestService(req.user.id, recipientId, message);
    const statusCode = result.alreadyConnected || result.alreadyPending ? 200 : 201;
    return res.status(statusCode).json({ success: true, ...result });
  } catch (error) {
    return next(error);
  }
};

export const acceptChatRequest = async (req, res, next) => {
  try {
    const result = await acceptChatRequestService(req.user.id, req.params.requestId);
    return res.status(200).json({
      success: true,
      message: 'Chat request accepted.',
      ...result,
    });
  } catch (error) {
    return next(error);
  }
};

export const declineChatRequest = async (req, res, next) => {
  try {
    const result = await declineChatRequestService(req.user.id, req.params.requestId);
    return res.status(200).json({
      success: true,
      message: 'Chat request declined.',
      ...result,
    });
  } catch (error) {
    return next(error);
  }
};
