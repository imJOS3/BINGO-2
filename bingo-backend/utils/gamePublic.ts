import type { ClientGame, GameInstance } from "../types/models.js";
import { HttpError } from "./httpError.js";

const sameId = (a: unknown, b: unknown) => Number(a) === Number(b);

export const asPublic = (value: unknown): boolean =>
  !(value === false || value === "false" || value === 0 || value === "0");

export const normalizeJoinKey = (value: unknown): string => String(value ?? "").trim();

export const resolveJoinKey = (value: unknown): string => {
  const key = normalizeJoinKey(value);
  if (key.length < 4 || key.length > 20) {
    throw new HttpError("La clave debe tener entre 4 y 20 caracteres", 400);
  }
  return key;
};

export const keysMatch = (stored: unknown, provided: unknown): boolean =>
  normalizeJoinKey(stored) !== "" && normalizeJoinKey(stored) === normalizeJoinKey(provided);

type GameLike = GameInstance | Record<string, any>;

export function toClientGame(
  game: GameLike,
  options?: { includeKey?: boolean; viewerId?: unknown }
): ClientGame;
export function toClientGame<T extends null | undefined>(game: T, options?: object): T;
export function toClientGame(
  game: GameLike | null | undefined,
  options?: { includeKey?: boolean; viewerId?: unknown }
): ClientGame | null | undefined;
export function toClientGame(
  game: GameLike | null | undefined,
  { includeKey = false, viewerId = null }: { includeKey?: boolean; viewerId?: unknown } = {}
): ClientGame | null | undefined {
  if (!game) return game;
  const json: Record<string, any> =
    typeof game.get === "function" ? game.get({ plain: true }) : { ...game };
  const isHost = viewerId != null && sameId(json.creator_id, viewerId);
  json.has_join_key = Boolean(json.join_key);
  if (!includeKey && !isHost) {
    delete json.join_key;
  }
  return json as ClientGame;
}
