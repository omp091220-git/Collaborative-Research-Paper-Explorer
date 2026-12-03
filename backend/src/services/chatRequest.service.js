import {
  findDirectConversationBetweenUsers,
  getUserById,
} from '../repositories/directMessage.repository.js';
import {
  findRequestBetweenUsers,
  findChatRequestById,
  createOrReopenChatRequest,
  markChatRequestAccepted,
  markChatRequestDeclined,
  listUserChatRequests,
} from '../repositories/chatRequest.repository.js';
import { initiateOrGetDirectConversation } from './directMessage.service.js';
import { createNotification } from './notification.service.js';
import { isValidUUID } from '../utils/directMessageValidation.js';

function createHttpError(message, statusCode) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

export async function getConnectionStatusService(currentUserId, targetUserId) {
  if (!isValidUUID(targetUserId)) {
    throw createHttpError('Invalid user ID.', 400);
  }
  if (currentUserId === targetUserId) {
    return { status: 'SELF', requestId: null, conversationId: null };
  }

  const existingConv = await findDirectConversationBetweenUsers(currentUserId, targetUserId);
  if (existingConv) {
    return {
      status: 'ACCEPTED',
      requestId: null,
      conversationId: existingConv.id,
    };
  }

  const reqRecord = await findRequestBetweenUsers(currentUserId, targetUserId);
  if (!reqRecord) {
    return { status: 'NONE', requestId: null, conversationId: null };
  }

  if (reqRecord.status === 'ACCEPTED') {
    return {
      status: 'ACCEPTED',
      requestId: reqRecord.id,
      conversationId: reqRecord.conversation_id || null,
    };
  }

  if (reqRecord.status === 'PENDING') {
    return {
      status: reqRecord.sender_id === currentUserId ? 'PENDING_SENT' : 'PENDING_RECEIVED',
      requestId: reqRecord.id,
      conversationId: null,
    };
  }

  return {
    status: 'DECLINED',
    requestId: reqRecord.id,
    conversationId: null,
  };
}

export async function sendChatRequestService(currentUserId, recipientId, message = null) {
  if (!recipientId || !isValidUUID(recipientId)) {
    throw createHttpError('Invalid recipient user ID.', 400);
  }
  if (currentUserId === recipientId) {
    throw createHttpError('You cannot send a chat request to yourself.', 400);
  }

  const [sender, recipient] = await Promise.all([
    getUserById(currentUserId),
    getUserById(recipientId),
  ]);
  if (!sender || !recipient) {
    throw createHttpError('User not found.', 404);
  }

  const existingConv = await findDirectConversationBetweenUsers(currentUserId, recipientId);
  if (existingConv) {
    return {
      alreadyConnected: true,
      status: 'ACCEPTED',
      conversationId: existingConv.id,
      request: null,
    };
  }

  const existingReq = await findRequestBetweenUsers(currentUserId, recipientId);
  if (existingReq && existingReq.status === 'PENDING') {
    if (existingReq.sender_id === currentUserId) {
      return {
        alreadyPending: true,
        status: 'PENDING_SENT',
        request: existingReq,
      };
    }
    // The other user already sent a pending request to currentUserId -> auto-accept!
    const accepted = await acceptChatRequestService(currentUserId, existingReq.id);
    return {
      autoAccepted: true,
      status: 'ACCEPTED',
      conversationId: accepted.conversation.id,
      request: accepted.request,
    };
  }

  const cleanMessage =
    typeof message === 'string' && message.trim()
      ? message.trim().slice(0, 500)
      : null;

  const created = await createOrReopenChatRequest({
    senderId: currentUserId,
    recipientId,
    message: cleanMessage,
  });

  try {
    await createNotification({
      recipientId,
      actorId: currentUserId,
      type: 'CHAT_REQUEST',
      title: 'New chat request',
      message: `${sender.full_name} sent you a chat request.`,
      sourceType: 'chat_request',
      sourceId: created.id,
      metadata: {
        request_id: created.id,
        sender_id: currentUserId,
        sender_name: sender.full_name,
        sender_role: sender.role,
      },
    });
  } catch (err) {
    console.error('Chat request notification failed:', err?.message);
  }

  return {
    status: 'PENDING_SENT',
    request: created,
  };
}

export async function listChatRequestsService(currentUserId) {
  return listUserChatRequests(currentUserId);
}

export async function acceptChatRequestService(currentUserId, requestId) {
  if (!isValidUUID(requestId)) {
    throw createHttpError('Invalid chat request ID.', 400);
  }

  const reqRecord = await findChatRequestById(requestId);
  if (!reqRecord) {
    throw createHttpError('Chat request not found.', 404);
  }

  if (reqRecord.recipient_id !== currentUserId) {
    throw createHttpError('Only the recipient can accept this chat request.', 403);
  }

  if (reqRecord.status === 'ACCEPTED' && reqRecord.conversation_id) {
    return {
      request: reqRecord,
      conversation: { id: reqRecord.conversation_id },
    };
  }

  if (reqRecord.status !== 'PENDING') {
    throw createHttpError('This chat request is no longer pending.', 409);
  }

  const { conversation } = await initiateOrGetDirectConversation(
    reqRecord.sender_id,
    reqRecord.recipient_id
  );

  const updated = await markChatRequestAccepted(requestId, conversation.id);

  try {
    await createNotification({
      recipientId: reqRecord.sender_id,
      actorId: currentUserId,
      type: 'CHAT_REQUEST_ACCEPTED',
      title: 'Chat request accepted',
      message: `${reqRecord.recipient_name} accepted your chat request. You can now chat!`,
      sourceType: 'chat_request',
      sourceId: requestId,
      metadata: {
        request_id: requestId,
        conversation_id: conversation.id,
        recipient_id: currentUserId,
        recipient_name: reqRecord.recipient_name,
      },
    });
  } catch (err) {
    console.error('Chat accept notification failed:', err?.message);
  }

  return {
    request: updated,
    conversation,
  };
}

export async function declineChatRequestService(currentUserId, requestId) {
  if (!isValidUUID(requestId)) {
    throw createHttpError('Invalid chat request ID.', 400);
  }

  const reqRecord = await findChatRequestById(requestId);
  if (!reqRecord) {
    throw createHttpError('Chat request not found.', 404);
  }

  if (reqRecord.recipient_id !== currentUserId) {
    throw createHttpError('Only the recipient can decline this chat request.', 403);
  }

  if (reqRecord.status !== 'PENDING') {
    throw createHttpError('This chat request is no longer pending.', 409);
  }

  const updated = await markChatRequestDeclined(requestId);
  return { request: updated };
}
