import db from "./db.js";
import { cleanupDuplicates } from "./cleanupDuplicates.js";
import { seedGameModes } from "./seedGameModes.js";
import { markDatabaseReady } from "./status.js";
import { generateRoomCode } from "../utils/roomCode.js";
import { scheduleStartupSweep } from "../services/presence.js";
import { resumeActiveCallers } from "../services/ballCaller.js";
import { resumeTimeUps } from "../services/roundTimer.js";
import { closeAbandonedGames } from "../services/playerRoster.js";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const authenticateWithRetry = async (attempts = 5) => {
  let lastError;
  for (let i = 1; i <= attempts; i++) {
    try {
      await db.authenticate();
      console.log("Conexión a la base de datos establecida con éxito.");
      return;
    } catch (error) {
      lastError = error;
      console.warn(`Intento ${i}/${attempts} de conexión falló: ${error.message}`);
      if (i < attempts) await sleep(2000 * i);
    }
  }
  throw lastError;
};

const ensureGameColumns = async () => {
  try {
    await db.query("ALTER TABLE games ADD COLUMN is_public TINYINT(1) NOT NULL DEFAULT 1");
    console.log("Columna games.is_public añadida");
  } catch (columnError) {
    const msg = columnError.message || "";
    if (!msg.includes("Duplicate") && columnError.original?.code !== "ER_DUP_FIELDNAME") {
      console.warn("Aviso columna is_public:", columnError.message);
    }
  }

  try {
    await db.query("ALTER TABLE games ADD COLUMN win_pattern JSON NULL");
    console.log("Columna games.win_pattern añadida");
  } catch (columnError) {
    const msg = columnError.message || "";
    if (!msg.includes("Duplicate") && columnError.original?.code !== "ER_DUP_FIELDNAME") {
      console.warn("Aviso columna win_pattern:", columnError.message);
    }
  }

  try {
    await db.query("ALTER TABLE games ADD COLUMN room_code VARCHAR(6) NULL");
    console.log("Columna games.room_code añadida");
  } catch (columnError) {
    const msg = columnError.message || "";
    if (!msg.includes("Duplicate") && columnError.original?.code !== "ER_DUP_FIELDNAME") {
      console.warn("Aviso columna room_code:", columnError.message);
    }
  }

  try {
    const [missing] = /** @type {[Array<{ id: number }>, unknown]} */ (
      await db.query("SELECT id FROM games WHERE room_code IS NULL OR room_code = ''")
    );
    for (const row of missing) {
      for (let attempt = 0; attempt < 16; attempt++) {
        const code = generateRoomCode();
        try {
          await db.query("UPDATE games SET room_code = ? WHERE id = ?", {
            replacements: [code, row.id],
          });
          break;
        } catch (updateError) {
          if (!/Duplicate/i.test(updateError.message || "")) throw updateError;
        }
      }
    }
  } catch (backfillError) {
    console.warn("Aviso códigos de mesa:", backfillError.message);
  }

  try {
    await db.query("CREATE UNIQUE INDEX games_room_code_unique ON games (room_code)");
  } catch (indexError) {
    const msg = indexError.message || "";
    if (!msg.includes("Duplicate") && indexError.original?.code !== "ER_DUP_KEYNAME") {
      console.warn("Aviso índice room_code:", indexError.message);
    }
  }

  try {
    await db.query("ALTER TABLE games ADD COLUMN join_key VARCHAR(20) NULL");
    console.log("Columna games.join_key añadida");
  } catch (columnError) {
    const msg = columnError.message || "";
    if (!msg.includes("Duplicate") && columnError.original?.code !== "ER_DUP_FIELDNAME") {
      console.warn("Aviso columna join_key:", columnError.message);
    }
  }
};

const ensureUserGameColumns = async () => {
  try {
    await db.query("ALTER TABLE user_games ADD COLUMN is_spectator TINYINT(1) NOT NULL DEFAULT 0");
    console.log("Columna user_games.is_spectator añadida");
  } catch (columnError) {
    const msg = columnError.message || "";
    if (!msg.includes("Duplicate") && columnError.original?.code !== "ER_DUP_FIELDNAME") {
      console.warn("Aviso columna is_spectator:", columnError.message);
    }
  }

  try {
    await db.query("ALTER TABLE user_games ADD COLUMN eliminated_at DATETIME NULL");
    console.log("Columna user_games.eliminated_at añadida");
  } catch (columnError) {
    const msg = columnError.message || "";
    if (!msg.includes("Duplicate") && columnError.original?.code !== "ER_DUP_FIELDNAME") {
      console.warn("Aviso columna eliminated_at:", columnError.message);
    }
  }
};

export const initDatabase = async () => {
  await authenticateWithRetry();

  try {
    await cleanupDuplicates(db);
  } catch (cleanupError) {
    console.warn("Aviso limpieza duplicados:", cleanupError.message);
  }

  // alter:true es lento y a veces falla con FKs/índices ya existentes.
  // Actívalo solo con DB_SYNC_ALTER=true cuando cambies modelos.
  if (process.env.DB_SYNC_ALTER === "true") {
    try {
      await db.sync({ alter: true });
    } catch (syncError) {
      console.warn("sync alter avisó:", syncError.message);
      await db.sync();
    }
  } else {
    await db.sync();
  }

  await ensureGameColumns();
  await ensureUserGameColumns();
  await seedGameModes();
  await resumeActiveCallers();
  await resumeTimeUps();
  await closeAbandonedGames();
  await scheduleStartupSweep();
  markDatabaseReady();
};

export const retryDatabaseInBackground = async () => {
  let delay = 8000;
  while (true) {
    await sleep(delay);
    try {
      await initDatabase();
      return;
    } catch (error) {
      console.error(
        `MySQL sigue inaccesible (${error.message}). Reintento en ${Math.round(delay / 1000)}s...`
      );
      delay = Math.min(Math.round(delay * 1.4), 30000);
    }
  }
};
