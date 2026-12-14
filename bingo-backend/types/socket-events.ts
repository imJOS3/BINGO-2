import type { ClientGame } from "./models.js";

export interface PublicUser {
  id: number;
  nickname: string;
}

export interface ChatMessage {
  id: string;
  socketId: string;
  message: string;
  nickname: string;
  userId: number;
  isHost: boolean;
  gameId: number | string | null;
  createdAt: string;
}

export type PresenceStatus = "online" | "away" | "disconnected";

export interface PresencePlayer {
  userId: number;
  nickname: string;
  status: PresenceStatus;
}

export interface PresenceChange extends PresencePlayer {
  reason: "join" | "back" | "away" | "disconnect";
}

export interface RaffleParticipant {
  userId: number;
  nickname: string;
  marks: number;
  eliminated: boolean;
  tickets: number;
}

/** Events the server emits. Every payload is public: never include join_key or secrets. */
export interface ServerToClientEvents {
  numberCalled: (p: {
    gameId: number;
    number: number;
    letter: string;
    calledCount: number;
    calledAt: Date | string;
  }) => void;
  gameCreated: (p: { gameId: number; game: ClientGame }) => void;
  gameUpdated: (p: { gameId: number; game: ClientGame }) => void;
  gameStarted: (p: { gameId: number; game: ClientGame; promoted: number[] }) => void;
  gameRestarted: (p: {
    gameId: number;
    game: ClientGame;
    resetNumbers: boolean;
    promoted: number[];
  }) => void;
  gameWon: (p: {
    gameId: number;
    winner: { id: number; nickname: string };
    game: ClientGame;
    promoted?: number[];
  }) => void;
  gameClosed: (p: { gameId: number; game: ClientGame; reason: string }) => void;
  roundRaffle: (p: {
    gameId: number;
    reason: "timeUp";
    participants: RaffleParticipant[];
    totalTickets: number;
    winner: { id: number; nickname: string; tickets: number } | null;
    game: ClientGame;
    promoted: number[];
  }) => void;
  playerEliminated: (p: { gameId: number; userId: number; nickname: string }) => void;
  playerJoined: (p: {
    gameId: number;
    userId: number;
    nickname: string;
    userCount: number;
    spectator: boolean;
    game: ClientGame;
  }) => void;
  playerLeft: (p: {
    gameId: number;
    userId: number;
    nickname: string;
    userCount: number;
    game: ClientGame;
    reason: string;
    closed: boolean;
  }) => void;
  spectatorsPromoted: (p: { gameId: number; userIds: number[] }) => void;
  playerPresence: (p: {
    gameId: number | string;
    players: PresencePlayer[];
    change: PresenceChange | null;
  }) => void;
  chatMessage: (message: ChatMessage) => void;
  chatHistory: (history: ChatMessage[]) => void;
}

export interface ClientToServerEvents {
  joinGameChat: (gameId: number | string) => void;
  presenceJoin: (p: { gameId: number | string }) => void;
  presenceAway: () => void;
  presenceBack: () => void;
  chatMessage: (p: string | { gameId?: number | string; message: string }) => void;
}

export interface SocketData {
  user: PublicUser | null;
}
