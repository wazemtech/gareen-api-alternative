import { FastifyPluginAsync } from 'fastify';
import {
  CreateGroupSchema,
  GetGroupDataSchema,
  GroupParticipantUpdateSchema,
  ApiResponse,
} from '@gareen/shared';
import { executeGroupRpc } from '../services/group-rpc.js';

export const groupsRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', fastify.authenticateAny);

  // Helper: Verify instance ownership and connectivity
  const resolveInstance = async (instanceIdParam?: string, bodyInstanceId?: string, userId?: string) => {
    let targetInstanceId = instanceIdParam || bodyInstanceId;

    if (!targetInstanceId) {
      // Find the first connected instance belonging to this user
      const defaultInst = await fastify.prisma.instance.findFirst({
        where: { userId, status: 'CONNECTED' },
      });
      if (!defaultInst) {
        throw {
          statusCode: 400,
          code: 'NO_ACTIVE_INSTANCE',
          message: 'No active connected instance found. Please provide an instanceId.',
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

    if (instance.status !== 'CONNECTED') {
      throw {
        statusCode: 400,
        code: 'INSTANCE_NOT_CONNECTED',
        message: `Instance status is currently "${instance.status}". It must be CONNECTED to manage groups.`,
      };
    }

    return instance;
  };

  /**
   * 1. CREATE GROUP
   * POST /:id/create-group
   * POST /createGroup
   */
  const handleCreateGroup = async (req: any, reply: any) => {
    const parseResult = CreateGroupSchema.safeParse(req.body);
    if (!parseResult.success) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: parseResult.error.errors[0]?.message || 'Invalid parameters',
          details: parseResult.error.errors,
        },
      } satisfies ApiResponse);
    }

    const { groupName, chatIds, instanceId: bodyInstId } = parseResult.data;
    const instance = await resolveInstance(req.params.id, bodyInstId, req.user?.id);

    const rpcRes = await executeGroupRpc(fastify.redis, {
      instanceId: instance.id,
      action: 'GROUP_CREATE',
      groupName,
      participants: chatIds,
    });

    if (!rpcRes.success) {
      return reply.status(500).send({
        success: false,
        error: {
          code: 'GROUP_CREATION_FAILED',
          message: rpcRes.error || 'Failed to create WhatsApp group',
        },
      } satisfies ApiResponse);
    }

    return reply.send({
      success: true,
      data: rpcRes.data,
    } satisfies ApiResponse);
  };

  fastify.post('/:id/create-group', handleCreateGroup);
  fastify.post('/createGroup', handleCreateGroup);

  /**
   * 2. GET GROUP DATA (Metadata)
   * GET/POST /:id/group-data
   * GET/POST /getGroupData
   */
  const handleGetGroupData = async (req: any, reply: any) => {
    const rawGroupId = req.body?.groupId || req.query?.groupId || req.params.groupId;
    const rawInstanceId = req.body?.instanceId || req.query?.instanceId || req.params.id;

    if (!rawGroupId) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'groupId is required',
        },
      } satisfies ApiResponse);
    }

    const instance = await resolveInstance(req.params.id, rawInstanceId, req.user?.id);

    const rpcRes = await executeGroupRpc(fastify.redis, {
      instanceId: instance.id,
      action: 'GROUP_METADATA',
      groupId: String(rawGroupId),
    });

    if (!rpcRes.success) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'GET_GROUP_DATA_FAILED',
          message: rpcRes.error || 'Failed to retrieve group metadata',
        },
      } satisfies ApiResponse);
    }

    return reply.send({
      success: true,
      data: rpcRes.data,
    } satisfies ApiResponse);
  };

  fastify.get('/:id/group-data', handleGetGroupData);
  fastify.post('/:id/group-data', handleGetGroupData);
  fastify.get('/getGroupData', handleGetGroupData);
  fastify.post('/getGroupData', handleGetGroupData);

  /**
   * 3. ADD GROUP PARTICIPANT
   * POST /:id/add-participant
   * POST /addGroupParticipant
   */
  const handleAddParticipant = async (req: any, reply: any) => {
    const parseResult = GroupParticipantUpdateSchema.safeParse(req.body);
    if (!parseResult.success) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: parseResult.error.errors[0]?.message || 'Invalid parameters',
          details: parseResult.error.errors,
        },
      } satisfies ApiResponse);
    }

    const { groupId, participantChatId, participantChatIds, chatIds, instanceId: bodyInstId } =
      parseResult.data;

    const participants = participantChatIds || chatIds || (participantChatId ? [participantChatId] : []);
    if (!participants.length) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'participantChatId or chatIds array is required',
        },
      } satisfies ApiResponse);
    }

    const instance = await resolveInstance(req.params.id, bodyInstId, req.user?.id);

    const rpcRes = await executeGroupRpc(fastify.redis, {
      instanceId: instance.id,
      action: 'GROUP_PARTICIPANTS',
      groupId,
      participants,
      updateAction: 'add',
    });

    if (!rpcRes.success) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'ADD_PARTICIPANT_FAILED',
          message: rpcRes.error || 'Failed to add participant to group',
        },
      } satisfies ApiResponse);
    }

    return reply.send({
      success: true,
      data: rpcRes.data,
    } satisfies ApiResponse);
  };

  fastify.post('/:id/add-participant', handleAddParticipant);
  fastify.post('/addGroupParticipant', handleAddParticipant);

  /**
   * 4. REMOVE GROUP PARTICIPANT
   * POST /:id/remove-participant
   * POST /removeGroupParticipant
   */
  const handleRemoveParticipant = async (req: any, reply: any) => {
    const parseResult = GroupParticipantUpdateSchema.safeParse(req.body);
    if (!parseResult.success) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: parseResult.error.errors[0]?.message || 'Invalid parameters',
          details: parseResult.error.errors,
        },
      } satisfies ApiResponse);
    }

    const { groupId, participantChatId, participantChatIds, chatIds, instanceId: bodyInstId } =
      parseResult.data;

    const participants = participantChatIds || chatIds || (participantChatId ? [participantChatId] : []);
    if (!participants.length) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'participantChatId or chatIds array is required',
        },
      } satisfies ApiResponse);
    }

    const instance = await resolveInstance(req.params.id, bodyInstId, req.user?.id);

    const rpcRes = await executeGroupRpc(fastify.redis, {
      instanceId: instance.id,
      action: 'GROUP_PARTICIPANTS',
      groupId,
      participants,
      updateAction: 'remove',
    });

    if (!rpcRes.success) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'REMOVE_PARTICIPANT_FAILED',
          message: rpcRes.error || 'Failed to remove participant from group',
        },
      } satisfies ApiResponse);
    }

    return reply.send({
      success: true,
      data: rpcRes.data,
    } satisfies ApiResponse);
  };

  fastify.post('/:id/remove-participant', handleRemoveParticipant);
  fastify.post('/removeGroupParticipant', handleRemoveParticipant);

  /**
   * 5. SET GROUP ADMIN (Promote)
   * POST /:id/set-admin
   * POST /setGroupAdmin
   */
  const handleSetAdmin = async (req: any, reply: any) => {
    const parseResult = GroupParticipantUpdateSchema.safeParse(req.body);
    if (!parseResult.success) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: parseResult.error.errors[0]?.message || 'Invalid parameters',
        },
      } satisfies ApiResponse);
    }

    const { groupId, participantChatId, participantChatIds, chatIds, instanceId: bodyInstId } =
      parseResult.data;

    const participants = participantChatIds || chatIds || (participantChatId ? [participantChatId] : []);
    if (!participants.length) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'participantChatId or chatIds array is required',
        },
      } satisfies ApiResponse);
    }

    const instance = await resolveInstance(req.params.id, bodyInstId, req.user?.id);

    const rpcRes = await executeGroupRpc(fastify.redis, {
      instanceId: instance.id,
      action: 'GROUP_PARTICIPANTS',
      groupId,
      participants,
      updateAction: 'promote',
    });

    if (!rpcRes.success) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'SET_ADMIN_FAILED',
          message: rpcRes.error || 'Failed to promote participant to group admin',
        },
      } satisfies ApiResponse);
    }

    return reply.send({
      success: true,
      data: rpcRes.data,
    } satisfies ApiResponse);
  };

  fastify.post('/:id/set-admin', handleSetAdmin);
  fastify.post('/setGroupAdmin', handleSetAdmin);

  /**
   * 6. REMOVE GROUP ADMIN (Demote)
   * POST /:id/remove-admin
   * POST /removeGroupAdmin
   */
  const handleRemoveAdmin = async (req: any, reply: any) => {
    const parseResult = GroupParticipantUpdateSchema.safeParse(req.body);
    if (!parseResult.success) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: parseResult.error.errors[0]?.message || 'Invalid parameters',
        },
      } satisfies ApiResponse);
    }

    const { groupId, participantChatId, participantChatIds, chatIds, instanceId: bodyInstId } =
      parseResult.data;

    const participants = participantChatIds || chatIds || (participantChatId ? [participantChatId] : []);
    if (!participants.length) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'participantChatId or chatIds array is required',
        },
      } satisfies ApiResponse);
    }

    const instance = await resolveInstance(req.params.id, bodyInstId, req.user?.id);

    const rpcRes = await executeGroupRpc(fastify.redis, {
      instanceId: instance.id,
      action: 'GROUP_PARTICIPANTS',
      groupId,
      participants,
      updateAction: 'demote',
    });

    if (!rpcRes.success) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'REMOVE_ADMIN_FAILED',
          message: rpcRes.error || 'Failed to demote group admin',
        },
      } satisfies ApiResponse);
    }

    return reply.send({
      success: true,
      data: rpcRes.data,
    } satisfies ApiResponse);
  };

  fastify.post('/:id/remove-admin', handleRemoveAdmin);
  fastify.post('/removeGroupAdmin', handleRemoveAdmin);

  /**
   * 7. GET GROUP INVITE LINK
   * GET/POST /:id/invite-link
   * GET/POST /getGroupInviteLink
   */
  const handleGetInviteLink = async (req: any, reply: any) => {
    const rawGroupId = req.body?.groupId || req.query?.groupId;
    const rawInstanceId = req.body?.instanceId || req.query?.instanceId || req.params.id;

    if (!rawGroupId) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'groupId is required',
        },
      } satisfies ApiResponse);
    }

    const instance = await resolveInstance(req.params.id, rawInstanceId, req.user?.id);

    const rpcRes = await executeGroupRpc(fastify.redis, {
      instanceId: instance.id,
      action: 'GROUP_INVITE_CODE',
      groupId: String(rawGroupId),
    });

    if (!rpcRes.success) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'GET_INVITE_LINK_FAILED',
          message: rpcRes.error || 'Failed to get group invite link',
        },
      } satisfies ApiResponse);
    }

    return reply.send({
      success: true,
      data: rpcRes.data,
    } satisfies ApiResponse);
  };

  fastify.get('/:id/invite-link', handleGetInviteLink);
  fastify.post('/:id/invite-link', handleGetInviteLink);
  fastify.get('/getGroupInviteLink', handleGetInviteLink);
  fastify.post('/getGroupInviteLink', handleGetInviteLink);

  /**
   * 8. LEAVE GROUP
   * POST /:id/leave-group
   * POST /leaveGroup
   */
  const handleLeaveGroup = async (req: any, reply: any) => {
    const rawGroupId = req.body?.groupId || req.query?.groupId;
    const rawInstanceId = req.body?.instanceId || req.query?.instanceId || req.params.id;

    if (!rawGroupId) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'groupId is required',
        },
      } satisfies ApiResponse);
    }

    const instance = await resolveInstance(req.params.id, rawInstanceId, req.user?.id);

    const rpcRes = await executeGroupRpc(fastify.redis, {
      instanceId: instance.id,
      action: 'GROUP_LEAVE',
      groupId: String(rawGroupId),
    });

    if (!rpcRes.success) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'LEAVE_GROUP_FAILED',
          message: rpcRes.error || 'Failed to leave group',
        },
      } satisfies ApiResponse);
    }

    return reply.send({
      success: true,
      data: rpcRes.data,
    } satisfies ApiResponse);
  };

  fastify.post('/:id/leave-group', handleLeaveGroup);
  fastify.post('/leaveGroup', handleLeaveGroup);
};
