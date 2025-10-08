import { Server } from 'socket.io';
import { logger } from './logger.js';
export function attachSignaling(server, path) {
    const io = new Server(server, {
        path,
        cors: {
            origin: '*'
        }
    });
    io.on('connection', (socket) => {
        logger.info({ socketId: socket.id }, 'Signaling client connected');
        let roomId = null;
        socket.on('join', ({ callId }) => {
            if (!callId) {
                socket.emit('error', { message: 'callId is required' });
                return;
            }
            roomId = callId;
            socket.join(callId);
            socket.emit('joined', { peerId: socket.id });
            socket.to(callId).emit('peer-joined', { peerId: socket.id });
            logger.info({ socketId: socket.id, callId }, 'Client joined room');
        });
        socket.on('signal', (payload) => {
            if (!roomId) {
                return;
            }
            socket.to(roomId).emit('signal', { from: socket.id, data: payload });
        });
        socket.on('disconnect', () => {
            if (roomId) {
                socket.to(roomId).emit('peer-left', { peerId: socket.id });
            }
            logger.info({ socketId: socket.id }, 'Signaling client disconnected');
        });
    });
    return io;
}
