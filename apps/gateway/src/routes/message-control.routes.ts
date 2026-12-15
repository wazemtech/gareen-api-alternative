import { FastifyPluginAsync } from 'fastify';
import {
  GetPairingCodeSchema,
  SendReactionSchema,
  DeleteMessageSchema,
  EditMessageSchema,
  ReadChatSchema,
  archiveChatSchema,
  pinChatSchema,
  muteChatSchema,
  clearChatSchema,
  deleteChatSchema,
  ApiResponse,
} from '@gareen/shared';
import { executeMessageControlRpc, executeChatModifyRpc } from '../services/message-control-rpc.js';

export const messageControlRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', fastify.authenticateAny);

  // Helper: Verify instance ownership and connectivity
  const resolveInstance = async (
    instanceIdParam?: string,
    bodyInstanceId?: string,
    userId?: string,
    requireConnected = true
  ) => {
    let targetInstanceId = instanceIdParam || bodyInstanceId;

    if (!targetInstanceId) {
      const defaultInst = await fastify.prisma.instance.findFirst({
        where: { userId, ...(requireConnected ? { status: 'CONNECTED' } : {}) },
      });
      if (!defaultInst) {
        throw {
          statusCode: 400,
          code: 'NO_ACTIVE_INSTANCE',
          message: 'No active instance found. Please provide an instanceId.',
        };
      }
      targetInstanceId = defaultInst.id;
    }

    const instance = await fastify.prisma.instance.findFirst({
      where: { id: targetInstanceId, userId },
    });

    if (!instance) {
      throw {
        statusCode: 404,
        code: 'INSTANCE_NOT_FOUND',
        message: 'Instance not found or unauthorized',
      };
    }

    if (requireConnected && instance.status !== 'CONNECTED') {
      throw {
        statusCode: 400,
        code: 'INSTANCE_NOT_CONNECTED',
        message: `Instance status is currently "${instance.status}". It must be CONNECTED to execute message actions.`,
      };
    }

    return instance;
  };

  /**
   * 1. 8-DIGIT PAIRING CODE
   * POST /:id/pairing-code
   * POST /getPairingCode
   */
  const handlePairingCode = async (req: any, reply: any) => {
    const parseResult = GetPairingCodeSchema.safeParse(req.body);
    if (!parseResult.success) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: parseResult.error.errors[0]?.message || 'Invalid parameters',
        },
      } satisfies ApiResponse);
    }

    const { phoneNumber, instanceId: bodyInstId } = parseResult.data;
    const instance = await resolveInstance(req.params.id, bodyInstId, req.user?.id, false);

    const rpcRes = await executeMessageControlRpc(fastify.redis, {
      instanceId: instance.id,
      action: 'PAIRING_CODE',
      phoneNumber,
    });

    if (!rpcRes.success) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'PAIRING_CODE_FAILED',
          message: rpcRes.error || 'Failed to request pairing code',
        },
      } satisfies ApiResponse);
    }

    return reply.send({
      success: true,
      data: rpcRes.data,
    } satisfies ApiResponse);
  };

  fastify.post('/:id/pairing-code', handlePairingCode);
  fastify.post('/getPairingCode', handlePairingCode);

  /**
   * 2. EMOJI REACTIONS
   * POST /:id/send-reaction
   * POST /sendReaction
   */
  const handleSendReaction = async (req: any, reply: any) => {
    const parseResult = SendReactionSchema.safeParse(req.body);
    if (!parseResult.success) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: parseResult.error.errors[0]?.message || 'Invalid parameters',
        },
      } satisfies ApiResponse);
    }

    const { chatId, idMessage, reaction, instanceId: bodyInstId } = parseResult.data;
    const instance = await resolveInstance(req.params.id, bodyInstId, req.user?.id, true);

    const rpcRes = await executeMessageControlRpc(fastify.redis, {
      instanceId: instance.id,
      action: 'SEND_REACTION',
      chatId,
      idMessage,
      reaction,
    });

    if (!rpcRes.success) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'REACTION_FAILED',
          message: rpcRes.error || 'Failed to send reaction',
        },
      } satisfies ApiResponse);
    }

    return reply.send({
      success: true,
      data: rpcRes.data,
    } satisfies ApiResponse);
  };

  fastify.post('/:id/send-reaction', handleSendReaction);
  fastify.post('/sendReaction', handleSendReaction);

  /**
   * 3. MESSAGE REVOKE / DELETE FOR EVERYONE
   * POST /:id/delete-message
   * POST /deleteMessage
   */
  const handleDeleteMessage = async (req: any, reply: any) => {
    const parseResult = DeleteMessageSchema.safeParse(req.body);
    if (!parseResult.success) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: parseResult.error.errors[0]?.message || 'Invalid parameters',
        },
      } satisfies ApiResponse);
    }

    const { chatId, idMessage, instanceId: bodyInstId } = parseResult.data;
    const instance = await resolveInstance(req.params.id, bodyInstId, req.user?.id, true);

    const rpcRes = await executeMessageControlRpc(fastify.redis, {
      instanceId: instance.id,
      action: 'DELETE_MESSAGE',
      chatId,
      idMessage,
    });

    if (!rpcRes.success) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'DELETE_FAILED',
          message: rpcRes.error || 'Failed to delete message for everyone',
        },
      } satisfies ApiResponse);
    }

    return reply.send({
      success: true,
      data: rpcRes.data,
    } satisfies ApiResponse);
  };

  fastify.post('/:id/delete-message', handleDeleteMessage);
  fastify.post('/deleteMessage', handleDeleteMessage);

  /**
   * 4. MESSAGE EDIT
   * POST /:id/edit-message
   * POST /editMessage
   */
  const handleEditMessage = async (req: any, reply: any) => {
    const parseResult = EditMessageSchema.safeParse(req.body);
    if (!parseResult.success) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: parseResult.error.errors[0]?.message || 'Invalid parameters',
        },
      } satisfies ApiResponse);
    }

    const { chatId, idMessage, message, instanceId: bodyInstId } = parseResult.data;
    const instance = await resolveInstance(req.params.id, bodyInstId, req.user?.id, true);

    const rpcRes = await executeMessageControlRpc(fastify.redis, {
      instanceId: instance.id,
      action: 'EDIT_MESSAGE',
      chatId,
      idMessage,
      message,
    });

    if (!rpcRes.success) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'EDIT_FAILED',
          message: rpcRes.error || 'Failed to edit message',
        },
      } satisfies ApiResponse);
    }

    return reply.send({
      success: true,
      data: rpcRes.data,
    } satisfies ApiResponse);
  };

  fastify.post('/:id/edit-message', handleEditMessage);
  fastify.post('/editMessage', handleEditMessage);

  /**
   * 5. READ RECEIPTS / BLUE TICKS
   * POST /:id/read-chat
   * POST /readChat
   */
  const handleReadChat = async (req: any, reply: any) => {
    const parseResult = ReadChatSchema.safeParse(req.body);
    if (!parseResult.success) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: parseResult.error.errors[0]?.message || 'Invalid parameters',
        },
      } satisfies ApiResponse);
    }

    const { chatId, idMessage, instanceId: bodyInstId } = parseResult.data;
    const instance = await resolveInstance(req.params.id, bodyInstId, req.user?.id, true);

    const rpcRes = await executeMessageControlRpc(fastify.redis, {
      instanceId: instance.id,
      action: 'READ_CHAT',
      chatId,
      idMessage,
    });

    if (!rpcRes.success) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'READ_CHAT_FAILED',
          message: rpcRes.error || 'Failed to mark chat as read',
        },
      } satisfies ApiResponse);
    }

    return reply.send({
      success: true,
      data: rpcRes.data,
    } satisfies ApiResponse);
  };

  fastify.post('/:id/read-chat', handleReadChat);
  fastify.post('/readChat', handleReadChat);

  /**
   * 6. ARCHIVE CHAT
   * POST /:id/chats/archive
   * POST /chats/archive
   * POST /archiveChat
   */
  const handleArchiveChat = async (req: any, reply: any) => {
    const parseResult = archiveChatSchema.safeParse(req.body);
    if (!parseResult.success) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: parseResult.error.errors[0]?.message || 'Invalid parameters',
          details: parseResult.error.format(),
        },
      } satisfies ApiResponse);
    }

    const { chatId, archive, instanceId: bodyInstId } = parseResult.data;
    const instance = await resolveInstance(req.params.id, bodyInstId, req.user?.id, true);

    try {
      const result = await executeChatModifyRpc(fastify, instance.id, 'ARCHIVE_CHAT', {
        chatId,
        archive: archive !== undefined ? archive : true,
      });
      return reply.send({ success: true, ...result });
    } catch (err: any) {
      return reply.status(500).send({
        success: false,
        error: { code: 'CHAT_MODIFY_ERROR', message: err.message || 'Failed to archive chat' },
      } satisfies ApiResponse);
    }
  };

  fastify.post('/:id/chats/archive', handleArchiveChat);
  fastify.post('/chats/archive', handleArchiveChat);
  fastify.post('/archiveChat', handleArchiveChat);

  /**
   * 7. PIN CHAT
   * POST /:id/chats/pin
   * POST /chats/pin
   * POST /pinChat
   */
  const handlePinChat = async (req: any, reply: any) => {
    const parseResult = pinChatSchema.safeParse(req.body);
    if (!parseResult.success) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: parseResult.error.errors[0]?.message || 'Invalid parameters',
          details: parseResult.error.format(),
        },
      } satisfies ApiResponse);
    }

    const { chatId, pin, instanceId: bodyInstId } = parseResult.data;
    const instance = await resolveInstance(req.params.id, bodyInstId, req.user?.id, true);

    try {
      const result = await executeChatModifyRpc(fastify, instance.id, 'PIN_CHAT', {
        chatId,
        pin: pin !== undefined ? pin : true,
      });
      return reply.send({ success: true, ...result });
    } catch (err: any) {
      return reply.status(500).send({
        success: false,
        error: { code: 'CHAT_MODIFY_ERROR', message: err.message || 'Failed to pin chat' },
      } satisfies ApiResponse);
    }
  };

  fastify.post('/:id/chats/pin', handlePinChat);
  fastify.post('/chats/pin', handlePinChat);
  fastify.post('/pinChat', handlePinChat);

  /**
   * 8. MUTE CHAT
   * POST /:id/chats/mute
   * POST /chats/mute
   * POST /muteChat
   */
  const handleMuteChat = async (req: any, reply: any) => {
    const parseResult = muteChatSchema.safeParse(req.body);
    if (!parseResult.success) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: parseResult.error.errors[0]?.message || 'Invalid parameters',
          details: parseResult.error.format(),
        },
      } satisfies ApiResponse);
    }

    const { chatId, time, instanceId: bodyInstId } = parseResult.data;
    const instance = await resolveInstance(req.params.id, bodyInstId, req.user?.id, true);

    try {
      const result = await executeChatModifyRpc(fastify, instance.id, 'MUTE_CHAT', {
        chatId,
        time,
      });
      return reply.send({ success: true, ...result });
    } catch (err: any) {
      return reply.status(500).send({
        success: false,
        error: { code: 'CHAT_MODIFY_ERROR', message: err.message || 'Failed to mute chat' },
      } satisfies ApiResponse);
    }
  };

  fastify.post('/:id/chats/mute', handleMuteChat);
  fastify.post('/chats/mute', handleMuteChat);
  fastify.post('/muteChat', handleMuteChat);

  /**
   * 9. CLEAR CHAT
   * POST /:id/chats/clear
   * POST /chats/clear
   * POST /clearChat
   */
  const handleClearChat = async (req: any, reply: any) => {
    const parseResult = clearChatSchema.safeParse(req.body);
    if (!parseResult.success) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: parseResult.error.errors[0]?.message || 'Invalid parameters',
          details: parseResult.error.format(),
        },
      } satisfies ApiResponse);
    }

    const { chatId, instanceId: bodyInstId } = parseResult.data;
    const instance = await resolveInstance(req.params.id, bodyInstId, req.user?.id, true);

    try {
      const result = await executeChatModifyRpc(fastify, instance.id, 'CLEAR_CHAT', {
        chatId,
      });
      return reply.send({ success: true, ...result });
    } catch (err: any) {
      return reply.status(500).send({
        success: false,
        error: { code: 'CHAT_MODIFY_ERROR', message: err.message || 'Failed to clear chat' },
      } satisfies ApiResponse);
    }
  };

  fastify.post('/:id/chats/clear', handleClearChat);
  fastify.post('/chats/clear', handleClearChat);
  fastify.post('/clearChat', handleClearChat);

  /**
   * 10. DELETE CHAT
   * POST /:id/chats/delete
   * POST /chats/delete
   * POST /deleteChat
   */
  const handleDeleteChat = async (req: any, reply: any) => {
    const parseResult = deleteChatSchema.safeParse(req.body);
    if (!parseResult.success) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: parseResult.error.errors[0]?.message || 'Invalid parameters',
          details: parseResult.error.format(),
        },
      } satisfies ApiResponse);
    }

    const { chatId, instanceId: bodyInstId } = parseResult.data;
    const instance = await resolveInstance(req.params.id, bodyInstId, req.user?.id, true);

    try {
      const result = await executeChatModifyRpc(fastify, instance.id, 'DELETE_CHAT', {
        chatId,
      });
      return reply.send({ success: true, ...result });
    } catch (err: any) {
      return reply.status(500).send({
        success: false,
        error: { code: 'CHAT_MODIFY_ERROR', message: err.message || 'Failed to delete chat' },
      } satisfies ApiResponse);
    }
  };

  fastify.post('/:id/chats/delete', handleDeleteChat);
  fastify.post('/chats/delete', handleDeleteChat);
  fastify.post('/deleteChat', handleDeleteChat);

  /**
   * 11. UNARCHIVE CHAT (alias — archive: false)
   */
  fastify.post('/unarchiveChat', async (req: any, reply: any) => {
    const { chatId, instanceId: bodyInstId } = (req.body || {}) as any;
    if (!chatId) return reply.status(400).send({ success: false, error: { code: 'VALIDATION_ERROR', message: 'chatId is required' } });
    const instance = await resolveInstance(req.params?.id, bodyInstId, req.user?.id, true);
    try {
      const result = await executeChatModifyRpc(fastify, instance.id, 'ARCHIVE_CHAT', { chatId, archive: false });
      return reply.send({ success: true, ...result });
    } catch (err: any) {
      return reply.status(500).send({ success: false, error: { code: 'CHAT_MODIFY_ERROR', message: err.message } });
    }
  });

  /**
   * 12. UNPIN CHAT (alias — pin: false)
   */
  fastify.post('/unpinChat', async (req: any, reply: any) => {
    const { chatId, instanceId: bodyInstId } = (req.body || {}) as any;
    if (!chatId) return reply.status(400).send({ success: false, error: { code: 'VALIDATION_ERROR', message: 'chatId is required' } });
    const instance = await resolveInstance(req.params?.id, bodyInstId, req.user?.id, true);
    try {
      const result = await executeChatModifyRpc(fastify, instance.id, 'PIN_CHAT', { chatId, pin: false });
      return reply.send({ success: true, ...result });
    } catch (err: any) {
      return reply.status(500).send({ success: false, error: { code: 'CHAT_MODIFY_ERROR', message: err.message } });
    }
  });

  /**
   * 13. UNMUTE CHAT (alias — time: 0 to unmute)
   */
  fastify.post('/unmuteChat', async (req: any, reply: any) => {
    const { chatId, instanceId: bodyInstId } = (req.body || {}) as any;
    if (!chatId) return reply.status(400).send({ success: false, error: { code: 'VALIDATION_ERROR', message: 'chatId is required' } });
    const instance = await resolveInstance(req.params?.id, bodyInstId, req.user?.id, true);
    try {
      const result = await executeChatModifyRpc(fastify, instance.id, 'MUTE_CHAT', { chatId, time: 0 });
      return reply.send({ success: true, ...result });
    } catch (err: any) {
      return reply.status(500).send({ success: false, error: { code: 'CHAT_MODIFY_ERROR', message: err.message } });
    }
  });
};

