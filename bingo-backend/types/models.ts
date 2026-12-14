import type { CreationOptional, Model } from "sequelize";

export type GameStatus = "active" | "in_progress" | "completed";
export type AuthProvider = "local" | "google" | "facebook" | "guest";
export type BingoLetter = "B" | "I" | "N" | "G" | "O";

/** 5x5 card: each letter is a column of 5 numbers; N[2] is the FREE center. */
export type CardNumbers = Record<BingoLetter, Array<number | "FREE">>;
/** Client marks, keyed `"B-12"`; `__free` flags the center. */
export type Marks = Record<string, boolean>;
/** Custom win pattern: `[row][col]`, columns B-I-N-G-O. */
export type WinPattern = boolean[][];

export interface UserInstance extends Model {
  id: CreationOptional<number>;
  email: string;
  password: string | null;
  nickname: string;
  provider: CreationOptional<AuthProvider>;
  provider_id: string | null;
}

export interface GameModeInstance extends Model {
  id: CreationOptional<number>;
  name: string;
  description: string | null;
}

export interface GameInstance extends Model {
  id: CreationOptional<number>;
  game_name: string;
  room_code: string | null;
  game_status: CreationOptional<GameStatus>;
  user_count: CreationOptional<number>;
  creator_id: number;
  game_mode_id: number | null;
  game_time: CreationOptional<number>;
  is_public: CreationOptional<boolean>;
  join_key: string | null;
  win_pattern: WinPattern | null;
  created_at: CreationOptional<Date>;
  started_at: Date | null;
  ended_at: Date | null;
  winner_id: number | null;
  winner_nickname: string | null;
}

export interface BingoCardInstance extends Model {
  id: CreationOptional<number>;
  user_id: number;
  game_id: number;
  numbers: CardNumbers;
  marked_numbers: CreationOptional<Marks | null>;
  created_at: CreationOptional<Date>;
  updated_at: CreationOptional<Date | null>;
}

export interface UserGameInstance extends Model {
  id: CreationOptional<number>;
  user_id: number;
  game_id: number;
  is_spectator: CreationOptional<boolean>;
  eliminated_at: Date | null;
  bingo_card_id: number | null;
  /** Present when queried with `include: User`. */
  User?: Pick<UserInstance, "id" | "nickname">;
}

export interface CalledNumberInstance extends Model {
  id: CreationOptional<number>;
  game_id: number;
  number_called: number;
  called_at: CreationOptional<Date | null>;
}

/** Game as sent to clients: never includes `join_key` unless the viewer is the host. */
export type ClientGame = Omit<Partial<GameInstance>, "join_key"> & {
  join_key?: string | null;
  has_join_key: boolean;
  [key: string]: unknown;
};
