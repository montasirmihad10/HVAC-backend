import type { Server as HttpServer } from 'http';
import { Server, type Socket } from 'socket.io';

import config from '../config';
import { logger } from '../../logger/logger';
import { verifyToken } from './jwt';

export interface ChatMessageData {
  id?: string;
  threadId: string;
  sender: 'user' | 'peer' | 'system';
  senderName?: string;
  text: string;
  at?: string;
}

let io: Server | null = null;

const tokenFrom = (socket: Socket): string | null => {
  const fromAuth = socket.handshake.auth?.token;
  if (typeof fromAuth === 'string' && fromAuth) return fromAuth.replace(/^Bearer\s+/i, '');
  const header = socket.handshake.headers.authorization;
  return header?.startsWith('Bearer ') ? header.slice(7) : null;
};

const isThreadId = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 128;

/**
 * Socket.io for live chat. A client may send its JWT (`io(url, { auth: { token } })`);
 * it then also joins `user:<id>` and receives live `notification` events.
 * Set SOCKET_REQUIRE_AUTH=true once every client sends a token.
 */
export function initSocket(server: HttpServer): Server {
  io = new Server(server, {
    cors: { origin: config.cors.allowAll ? '*' : true, methods: ['GET', 'POST'] },
  });

  io.use((socket, next) => {
    const token = tokenFrom(socket);
    const user = token ? verifyToken(token) : null;
    if (user) socket.data.user = user;
    if (!user && config.socket.requireAuth) return next(new Error('Unauthorized'));
    next();
  });

  io.on('connection', (socket) => {
    const user = socket.data.user;
    if (user?.userId) socket.join(`user:${user.userId}`);
    logger.debug(`[socket] connected ${socket.id}${user ? ` (${user.userId})` : ''}`);

    socket.on('join_thread', ({ threadId } = {}) => {
      if (isThreadId(threadId)) socket.join(`thread:${threadId}`);
    });

    socket.on('leave_thread', ({ threadId } = {}) => {
      if (isThreadId(threadId)) socket.leave(`thread:${threadId}`);
    });

    socket.on('send_message', (payload: ChatMessageData) => {
      if (!isThreadId(payload?.threadId) || typeof payload.text !== 'string') return;
      const text = payload.text.trim().slice(0, 4000);
      if (!text) return;
      const msg: ChatMessageData = {
        id: payload.id || `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        threadId: payload.threadId,
        sender: payload.sender || 'peer',
        senderName: payload.senderName,
        text,
        at: payload.at || new Date().toISOString(),
      };
      io?.to(`thread:${payload.threadId}`).emit('receive_message', msg);
    });

    socket.on('typing_status', ({ threadId, isTyping, user: who } = {}) => {
      if (isThreadId(threadId))
        socket.to(`thread:${threadId}`).emit('typing_status', { threadId, isTyping, user: who });
    });

    socket.on('disconnect', () => logger.debug(`[socket] disconnected ${socket.id}`));
  });

  return io;
}

/** Emit to one user's sockets (no-op before init or when they're offline). */
export const emitToUser = (userId: string, event: string, payload: unknown) => {
  io?.to(`user:${userId}`).emit(event, payload);
};
