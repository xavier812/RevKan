import React, { createContext, useContext, useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuth } from './AuthContext';

interface SocketContextType {
  socket: Socket | null;
  joinBoard: (boardId: string) => void;
  leaveBoard: (boardId: string) => void;
  emitBoardChange: (boardId: string, type: string, payload?: any) => void;
}

const SocketContext = createContext<SocketContextType | undefined>(undefined);

export const SocketProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [socket, setSocket] = useState<Socket | null>(null);

  useEffect(() => {
    // Establish connection only if user is logged in
    if (!user) {
      if (socket) {
        socket.disconnect();
        setSocket(null);
      }
      return;
    }

    // Connect to server (proxied or direct)
    const socketUrl = window.location.origin; // Express serves this or proxies it
    const newSocket = io(socketUrl, {
      transports: ['websocket'],
    });

    setSocket(newSocket);

    newSocket.on('connect', () => {
      console.log('Socket.io connected on frontend');
    });

    return () => {
      newSocket.disconnect();
    };
  }, [user]);

  const joinBoard = (boardId: string) => {
    if (socket) {
      socket.emit('join-board', boardId);
    }
  };

  const leaveBoard = (boardId: string) => {
    if (socket) {
      socket.emit('leave-board', boardId);
    }
  };

  const emitBoardChange = (boardId: string, type: string, payload: any = {}) => {
    if (socket) {
      socket.emit('board-change', { boardId, type, ...payload });
    }
  };

  return (
    <SocketContext.Provider value={{ socket, joinBoard, leaveBoard, emitBoardChange }}>
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => {
  const context = useContext(SocketContext);
  if (context === undefined) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
};
