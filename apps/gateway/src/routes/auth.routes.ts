import { FastifyPluginAsync } from 'fastify';
import bcrypt from 'bcryptjs';
import { RegisterUserSchema, LoginUserSchema, ApiResponse } from '@gareen/shared';

export const authRoutes: FastifyPluginAsync = async (fastify) => {
  // Register new dashboard account
  fastify.post('/register', async (request, reply) => {
    const parseResult = RegisterUserSchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid input data',
          details: parseResult.error.format(),
        },
      } satisfies ApiResponse);
    }

    const { email, password, name } = parseResult.data;

    const existing = await fastify.prisma.user.findUnique({
      where: { email },
    });

    if (existing) {
      return reply.status(409).send({
        success: false,
        error: {
          code: 'USER_EXISTS',
          message: 'A user with this email address already exists',
        },
      } satisfies ApiResponse);
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await fastify.prisma.user.create({
      data: {
        email,
        passwordHash,
        name,
        role: 'USER',
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        createdAt: true,
      },
    });

    const token = fastify.jwt.sign({
      id: user.id,
      actorId: user.id,
      email: user.email,
      role: 'OWNER',
    });

    return reply.status(201).send({
      success: true,
      message: 'User registered successfully',
      data: { user, token },
    } satisfies ApiResponse);
  });

  // Login dashboard user
  fastify.post('/login', async (request, reply) => {
    const parseResult = LoginUserSchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid input data',
          details: parseResult.error.format(),
        },
      } satisfies ApiResponse);
    }

    const { email, password } = parseResult.data;

    const user = await fastify.prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      return reply.status(401).send({
        success: false,
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Invalid email or password',
        },
      } satisfies ApiResponse);
    }

    const passwordValid = await bcrypt.compare(password, user.passwordHash);
    if (!passwordValid) {
      return reply.status(401).send({
        success: false,
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Invalid email or password',
        },
      } satisfies ApiResponse);
    }

    const membership = await fastify.prisma.teamMembership.findFirst({
      where: { memberId: user.id, isActive: true },
      orderBy: { createdAt: 'asc' },
    });

    const token = fastify.jwt.sign({
      id: membership?.accountOwnerId || user.id,
      actorId: user.id,
      email: user.email,
      role: membership?.role || 'OWNER',
    });

    return reply.send({
      success: true,
      data: {
        token,
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: membership?.role || 'OWNER',
          accountId: membership?.accountOwnerId || user.id,
        },
      },
    } satisfies ApiResponse);
  });

  // Get current user profile
  fastify.get(
    '/me',
    { preHandler: [fastify.authenticateDashboard] },
    async (request, reply) => {
      const user = await fastify.prisma.user.findUnique({
        where: { id: request.user.actorId || request.user.id },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          createdAt: true,
        },
      });

      if (!user) {
        return reply.status(404).send({
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: 'User account not found',
          },
        } satisfies ApiResponse);
      }

      return reply.send({
        success: true,
        data: { ...user, accountId: request.user.id, teamRole: request.user.role },
      } satisfies ApiResponse);
    }
  );
};
