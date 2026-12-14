import type { Server } from "socket.io";
import type {
  ClientToServerEvents,
  ServerToClientEvents,
  SocketData,
} from "./types/socket-events.js";

export type AppServer = Server<ClientToServerEvents, ServerToClientEvents, object, SocketData>;

let ioInstance: AppServer | null = null;

export const setIO = (io: AppServer | null) => {
  ioInstance = io;
};

export const getIO = () => ioInstance;
