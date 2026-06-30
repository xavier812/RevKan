import { Server, Socket } from 'socket.io';

export function initBoardSocket(io: Server) {
  io.on('connection', (socket: Socket) => {
    console.log(`Socket connected: ${socket.id}`);

    // Join a specific board room
    socket.on('join-board', (boardId: string) => {
      socket.join(`board:${boardId}`);
      console.log(`Socket ${socket.id} joined board room: board:${boardId}`);
    });

    // Leave a specific board room
    socket.on('leave-board', (boardId: string) => {
      socket.leave(`board:${boardId}`);
      console.log(`Socket ${socket.id} left board room: board:${boardId}`);
    });

    // Broadcast a change to other users viewing the same board
    // data: { boardId: string, type: string, data: any }
    socket.on('board-change', (data: { boardId: string; type: string; [key: string]: any }) => {
      if (!data.boardId) return;
      
      console.log(`Board change event received for board ${data.boardId}: type=${data.type}`);
      
      // Broadcast to all other clients in the room
      socket.to(`board:${data.boardId}`).emit('board-update', data);
    });

    socket.on('disconnect', () => {
      console.log(`Socket disconnected: ${socket.id}`);
    });
  });
}
