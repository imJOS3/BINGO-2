import express from "express";
import { optionalAuth, requireAuth, requireSelf } from "../middleware/authMiddleware.js";
import {
  createBingoCard,
  getBingoCardsByUserAndGame,
  getBingoCardById,
  getGameCards,
  updateBingoCardByUserAndGame,
  updateBingoCardById,
  deleteBingoCardById,
  deleteBingoCardByUserAndGame,
  updateMarkedNumbers,
} from "../controller/bingoControllerCard.js";
import {
  activateGame,
  claimWin,
  createGame,
  finalizeGame,
  getAllGames,
  getGameById,
  restartGame,
  searchGames,
  startGame,
  updateGame,
} from "../controller/bingoGameController.js";
import { getPlayersByGameId, leaveGame, joinGame } from "../controller/bingoUsersGameController.js";
import {
  LoginUser,
  RegisterUser,
  GoogleAuth,
  GuestAuth,
} from "../controller/bingoUserController.js";
import {
  BingoControllerCalledNumber,
  getCalledNumbersByGame,
} from "../controller/bingoControllerCalledNumber.js";

const router = express.Router();

// Auth (público)
router.post("/login", LoginUser);
router.post("/register", RegisterUser);
router.post("/auth/guest", GuestAuth);
router.post("/auth/google", GoogleAuth);

// Lecturas públicas / con auth opcional
router.get("/game", getAllGames);
router.get("/game/search", searchGames);
router.get("/game/:id", optionalAuth, getGameById);
router.get("/game/:id/players", getPlayersByGameId);
router.get("/game/:game_id/cards", requireAuth, getGameCards);
router.get("/cards/:user_id/:game_id", getBingoCardsByUserAndGame);
router.get("/card/:id", getBingoCardById);
router.get("/called-number/:game_id", getCalledNumbersByGame);

// Actions: the acting user always comes from the JWT
router.post("/game", requireAuth, createGame);
router.put("/games/:id", requireAuth, updateGame);
router.post("/games/:id/start", requireAuth, startGame);
router.post("/games/:id/restart", requireAuth, restartGame);
router.post("/games/:id/claim-win", requireAuth, claimWin);
router.patch("/games/:id/finalize", requireAuth, finalizeGame);
router.patch("/games/:id/activate", requireAuth, activateGame);

router.post("/game/:game_id/join", requireAuth, joinGame);
router.post("/game/:game_id/leave", requireAuth, leaveGame);

router.post("/generate-card", requireAuth, createBingoCard);
router.put("/bingo-cards/:id", requireAuth, updateBingoCardById);
router.put("/bingo-cards/:user_id/:game_id", requireSelf("user_id"), updateBingoCardByUserAndGame);
router.patch("/bingo-cards/:user_id/:game_id/marks", requireSelf("user_id"), updateMarkedNumbers);
router.delete("/bingo-card/:id", requireAuth, deleteBingoCardById);
router.delete(
  "/bingo-card/user/:user_id/game/:game_id",
  requireSelf("user_id"),
  deleteBingoCardByUserAndGame
);

router.post("/called-number/:game_id", requireAuth, BingoControllerCalledNumber);

export default router;
