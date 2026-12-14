import { getPublicStats } from "../services/stats.js";

/** GET /api/stats — anonymous aggregate numbers for the landing page and README. */
export const getStats = async (_req, res) => {
  try {
    const stats = await getPublicStats();
    res.set("Cache-Control", "public, max-age=60");
    res.json(stats);
  } catch (error) {
    console.error("Error loading stats:", error);
    res.status(503).json({
      code: "STATS_UNAVAILABLE",
      message: "Las estadísticas no están disponibles ahora mismo.",
    });
  }
};
