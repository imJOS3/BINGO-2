import { Op } from "sequelize";
import Game from "../model/games.js";
import User from "../model/Users.js";

/** Public, anonymous usage numbers. No personal data ever goes in here. */
export interface PublicStats {
  /** Tables ever created. */
  tablesCreated: number;
  /** Tables where at least one round was started. */
  tablesPlayed: number;
  /** Player accounts (guests included). */
  players: number;
  /** Tables whose latest round ended with a winner (bingo or consolation raffle). */
  tablesWithWinner: number;
  generatedAt: string;
}

export const STATS_TTL_MS = 60_000;

let cached: { value: PublicStats; expiresAt: number } | null = null;

const countStats = async (): Promise<PublicStats> => {
  const [tablesCreated, tablesPlayed, players, tablesWithWinner] = await Promise.all([
    Game.count(),
    Game.count({ where: { started_at: { [Op.ne]: null } } }),
    User.count(),
    Game.count({ where: { winner_id: { [Op.ne]: null } } }),
  ]);
  return {
    tablesCreated,
    tablesPlayed,
    players,
    tablesWithWinner,
    generatedAt: new Date().toISOString(),
  };
};

/** Aggregated counts, cached in memory so a public endpoint cannot hammer MySQL. */
export const getPublicStats = async (now: number = Date.now()): Promise<PublicStats> => {
  if (cached && cached.expiresAt > now) return cached.value;
  const value = await countStats();
  cached = { value, expiresAt: now + STATS_TTL_MS };
  return value;
};

/** Test helper: forget the cached snapshot. */
export const resetStatsCache = (): void => {
  cached = null;
};
